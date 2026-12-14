import { beforeAll, beforeEach, expect, it } from "vitest";
import { parseRegistration } from "@/lib/registration";
import { db } from "@/server/db";
import { createRegistration, rejectMembership, updateStudy, verifyMembership } from "@/server/members";
import { cleanUp, countDue, membersDue, setRule } from "@/server/retention";
import { adult, minor } from "../fixtures";

let admin: string;
const YEAR = new Date().getFullYear();
const ago = (days: number) => new Date(Date.now() - days * 864e5);

const member = async (raw: object, session: string | null, verify = true) => {
  const r = parseRegistration({ ...raw }, "2026-12-14");
  if (!r.ok) throw new Error(JSON.stringify(r.errors));
  const reference = await createRegistration(r, new Uint8Array([1]));
  const { id } = await db.membership.findUniqueOrThrow({ where: { reference } });
  if (verify) await verifyMembership(id, admin);
  if (session) await db.membership.update({ where: { id }, data: { session } });
  return id;
};
const exists = async (id: string) => (await db.membership.count({ where: { id } })) === 1;
const start = () => db.retentionRule.updateMany({ data: { startsAt: ago(1) } });

beforeAll(async () => {
  admin = (await db.adminUser.create({ data: { username: "trustee", fullName: "Test Trustee", role: "BOT", passwordHash: "x" } })).id;
});
beforeEach(async () => {
  await db.retentionRule.deleteMany();
  await db.message.deleteMany();
  await db.duesPayment.deleteMany();
  await db.person.deleteMany();
});

it("deletes nothing until a period is chosen and the waiting days are over", async () => {
  const old = await member(minor, "2010/2011");
  expect(await cleanUp()).toEqual({ MEMBER: 0, UNVERIFIED: 0, MESSAGE: 0 });
  expect(await setRule("MEMBER", 12, admin)).toBe(true);
  expect(await cleanUp()).toMatchObject({ MEMBER: 0 });
  expect(await exists(old)).toBe(true);

  await start();
  expect(await setRule("MEMBER", 12, admin)).toBe(false); // saving the same period does not restart the wait
  expect(await setRule("MEMBER", 24, admin)).toBe(true); // a new period does
  expect(await cleanUp()).toMatchObject({ MEMBER: 0 });
  await start();
  expect(await cleanUp()).toMatchObject({ MEMBER: 1 });
  expect(await exists(old)).toBe(false);
});

it("counts from the last session or the graduation year, whichever is later", async () => {
  const past = `${YEAR - 4}/${YEAR - 3}`;
  const pupil = await member(minor, past);
  const student = await member({ ...adult, graduationYear: String(YEAR + 1) }, past);
  const graduate = await member({ ...adult, graduationYear: String(YEAR - 3) }, `${YEAR - 6}/${YEAR - 5}`);
  const active = await member(minor, null);
  expect(await countDue("MEMBER", 24)).toBe(2);
  expect((await membersDue(24, new Date())).map((m) => [m.id, m.goes.toISOString()]).sort()).toEqual(
    [pupil, graduate].map((id) => [id, `${YEAR - 1}-08-31T23:00:00.000Z`]).sort(),
  );
  await setRule("MEMBER", 24, admin);
  await start();
  await updateStudy(pupil, { level: "PRIMARY", school: "x", className: "Primary 1", islamiyya: undefined }); // back again
  expect(await cleanUp()).toMatchObject({ MEMBER: 1 });
  expect([await exists(pupil), await exists(student), await exists(graduate), await exists(active)]).toEqual([true, true, false, true]);
});

it("removes everything about the person, and keeps the payment without the name", async () => {
  const id = await member(adult, "2010/2011");
  await db.membership.update({ where: { id }, data: { details: { course: "x" } } });
  await db.duesPayment.create({ data: { membershipId: id, session: "2010/2011", amountNaira: 500, receiptNo: "OLD-1", paidOn: new Date("2011-01-01"), recordedById: admin } });
  await db.delivery.create({ data: { membershipId: id, channel: "SMS", address: "+2348000000000", body: "x" } });
  await setRule("MEMBER", 120, admin);
  await start();
  expect(await cleanUp()).toMatchObject({ MEMBER: 1 });
  expect([await db.person.count(), await db.personPhoto.count(), await db.delivery.count({ where: { membershipId: id } })]).toEqual([0, 0, 0]);
  expect(await db.duesPayment.findUniqueOrThrow({ where: { receiptNo: "OLD-1" } })).toMatchObject({ membershipId: null, amountNaira: 500 });
  expect(await db.auditEvent.count({ where: { action: "retention.delete", adminId: null, detail: "Members who have finished: deleted 1 kept longer than 10 years" } })).toBe(1);
});

it("deletes old registrations that were not verified, and leaves members and recent ones", async () => {
  const waiting = await member(minor, null, false);
  const turnedDown = await member(minor, null, false);
  const justTurnedDown = await member(minor, null, false);
  const verified = await member(minor, null);
  await rejectMembership(turnedDown, admin, "x");
  await rejectMembership(justTurnedDown, admin, "x");
  await db.membership.updateMany({ data: { submittedAt: ago(400) } });
  await db.membership.update({ where: { id: turnedDown }, data: { reviewedAt: ago(200) } });
  await setRule("UNVERIFIED", 6, admin);
  await start();
  expect((await Promise.all([cleanUp(), cleanUp()])).map((r) => r.UNVERIFIED).sort()).toEqual([0, 2]);
  expect([await exists(waiting), await exists(turnedDown), await exists(justTurnedDown), await exists(verified)]).toEqual([false, false, true, true]);
});

it("deletes old messages only once they are handled", async () => {
  const m = { kind: "CONTACT" as const, name: "a", contact: "b", body: "c" };
  await db.message.createMany({ data: [{ ...m, handled: true, createdAt: ago(400) }, { ...m, body: "open", createdAt: ago(400) }, { ...m, body: "new", handled: true }] });
  await setRule("MESSAGE", 12, admin);
  await start();
  expect(await cleanUp()).toMatchObject({ MESSAGE: 1 });
  expect((await db.message.findMany()).map((x) => x.body).sort()).toEqual(["new", "open"]);
  await setRule("MESSAGE", null, admin);
  expect(await db.retentionRule.count()).toBe(0);
});

it("has no way to set a dangerously short period", async () => {
  const rule = { startsAt: new Date(), setById: admin };
  await expect(db.retentionRule.create({ data: { ...rule, kind: "MEMBER", months: 6 } })).rejects.toThrow(/retention_months/);
  await expect(db.retentionRule.create({ data: { ...rule, kind: "MESSAGE", months: 0 } })).rejects.toThrow(/retention_months/);
});

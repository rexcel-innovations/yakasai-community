import { once } from "node:events";
import { createServer as createTcp, type AddressInfo, type Server } from "node:net";
import { afterAll, beforeAll, beforeEach, expect, it } from "vitest";
import { parseRegistration } from "@/lib/registration";
import { db } from "@/server/db";
import { audienceFilter } from "@/server/member-filter";
import { createRegistration, verifyMembership } from "@/server/members";
import { cancelWaiting, drain, notify, queueBroadcast, recipients, retryFailed } from "@/server/outbox";
import { ready } from "@/server/providers";
import { fakeTermii } from "../fake-termii.mjs";
import { adult, minor } from "../fixtures";

type Sms = { path: string; to: string; from: string; sms: string; channel: string; api_key: string; phone_number?: string; data?: Record<string, string> };
type Reply = { status?: number; message?: string; hangUp?: boolean };
let reply: (b: Sms) => Reply;
const termii = fakeTermii((b: Sms) => reply(b));
const got = termii.got as Sms[];
const mails: string[] = [];
let smtp: Server;
let officer: string;

/** Just enough of a mail server: refuses refused@, and keeps the rest. */
const mailServer = () =>
  createTcp((s) => {
    let inData = false;
    let text = "";
    s.write("220 test\r\n");
    s.on("error", () => {});
    s.on("data", (d) => {
      text += d;
      for (;;) {
        const end = inData ? text.indexOf("\r\n.\r\n") : text.indexOf("\r\n");
        if (end < 0) return;
        const part = text.slice(0, end);
        text = text.slice(end + (inData ? 5 : 2));
        if (inData) {
          mails.push(part);
          inData = false;
          s.write("250 ok\r\n");
        } else if (/^DATA/i.test(part)) {
          inData = true;
          s.write("354 go\r\n");
        } else if (/^QUIT/i.test(part)) s.end("221 bye\r\n");
        else s.write(/refused@/.test(part) ? "550 no such user\r\n" : "250 ok\r\n");
      }
    });
  });

const port = (s: { address(): unknown }) => (s.address() as AddressInfo).port;

const member = async (raw: object, verify = true, lang: "en" | "ha" = "en") => {
  const r = parseRegistration({ ...raw }, "2026-12-14");
  if (!r.ok) throw new Error(JSON.stringify(r.errors));
  const reference = await createRegistration(r, null, lang);
  const { id } = await db.membership.findUniqueOrThrow({ where: { reference } });
  if (verify) await verifyMembership(id, officer);
  return id;
};
const broadcast = async (school: string, channel: "SMS" | "EMAIL" | "WHATSAPP" = "SMS", id = crypto.randomUUID() as string) => {
  const { where, label } = audienceFilter({ school });
  const queued = await queueBroadcast({ id, channel, audience: label, subject: channel === "EMAIL" ? "Taro" : null, body: "YAKSA: taro\nranar ƙarshe", adminId: officer }, (await recipients(where))[channel]);
  return { id, queued };
};
const statuses = async (broadcastId: string) => (await db.delivery.findMany({ where: { broadcastId }, orderBy: { address: "asc" } })).map((d) => d.status);

beforeAll(async () => {
  termii.server.listen(0, "127.0.0.1");
  await once(termii.server, "listening");
  smtp = mailServer().listen(0, "127.0.0.1");
  await once(smtp, "listening");
  Object.assign(process.env, {
    TERMII_URL: `http://127.0.0.1:${port(termii.server)}/`, TERMII_API_KEY: "test-key", TERMII_SENDER: "YAKSA", TERMII_ROUTE: "", TERMII_WHATSAPP_DEVICE: "dev", TERMII_WHATSAPP_TEMPLATE: "tpl",
    SMTP_URL: `smtp://127.0.0.1:${port(smtp)}`, MAIL_FROM: "yaksa@example.org",
  });
  officer = (await db.adminUser.create({ data: { username: "sender", fullName: "Test Sender", role: "SECRETARY", passwordHash: "x" } })).id;
});
beforeEach(async () => {
  reply = () => ({});
  got.length = 0;
  mails.length = 0;
  await db.delivery.deleteMany();
});
afterAll(() => {
  termii.server.close();
  smtp.close();
});

it("reaches pupils through the guardian, once per phone, and leaves out those who opted out or are not verified", async () => {
  const school = "Reach School";
  await member({ ...minor, school, guardianPhone: "08030000001", phone: "08039999999" });
  await member({ ...minor, school, fullName: "Second Child", guardianPhone: "+234 803 000 0001" });
  await member({ ...adult, school, phone: "08030000002" });
  await member({ ...adult, school, phone: "08030000003" }, false);
  const off = await member({ ...adult, school, phone: "08030000004" });
  await db.membership.update({ where: { id: off }, data: { messagesOff: true } });
  const r = await recipients(audienceFilter({ school }).where);
  expect(r.members).toBe(3);
  expect([...r.SMS.keys()]).toEqual(["+2348030000001", "+2348030000002"]);
  expect(r.EMAIL.size).toBe(0);
});

it("sends each message once, even when Send is pressed twice and two senders run together", async () => {
  const school = "Once School";
  for (let i = 0; i < 12; i++) await member({ ...adult, school, phone: `080400000${10 + i}` });
  const { id, queued } = await broadcast(school);
  expect(queued).toBe(true);
  expect((await broadcast(school, "SMS", id)).queued).toBe(false);
  await Promise.all([drain(), drain(), drain()]);
  expect(got).toHaveLength(12);
  expect(new Set(got.map((g) => g.to)).size).toBe(12);
  expect(got[0]).toMatchObject({ path: "/api/sms/send", from: "YAKSA", channel: "generic", type: "plain", api_key: "test-key", sms: "YAKSA: taro\nranar karshe" });
  expect(got[0].to).toMatch(/^234804\d{7}$/);
  expect(new Set(await statuses(id))).toEqual(new Set(["SENT"]));
});

it("waits when the account has a problem, then carries on without repeating anyone", async () => {
  const school = "Pause School";
  for (let i = 0; i < 8; i++) await member({ ...adult, school, phone: `080500000${10 + i}` });
  const { id } = await broadcast(school);
  reply = () => (got.length >= 3 ? { status: 400, message: "Insufficient balance" } : {});
  await drain();
  expect((await statuses(id)).sort()).toEqual([...Array(5).fill("QUEUED"), ...Array(3).fill("SENT")]);
  expect(await db.delivery.count({ where: { broadcastId: id, error: "Insufficient balance" } })).toBeGreaterThan(0);
  reply = () => ({});
  await drain();
  expect(got).toHaveLength(8);
  expect(new Set(got.map((g) => g.to)).size).toBe(8);
});

it("marks one bad number and sends the rest, and only that one is tried again", async () => {
  const school = "Bad Number School";
  for (const phone of ["08060000001", "08060000002", "08060000003"]) await member({ ...adult, school, phone });
  const { id } = await broadcast(school);
  reply = (b) => (b.to === "2348060000002" ? { status: 400, message: "Invalid phone number" } : {});
  await drain();
  expect(await statuses(id)).toEqual(["SENT", "FAILED", "SENT"]);
  reply = () => ({});
  await retryFailed(id);
  await drain();
  expect(await statuses(id)).toEqual(["SENT", "SENT", "SENT"]);
  expect(got).toHaveLength(3);
});

it("never sends again what may already have arrived", async () => {
  const school = "Unsure School";
  for (const phone of ["08070000001", "08070000002"]) await member({ ...adult, school, phone });
  const { id } = await broadcast(school);
  reply = (b) => (b.to === "2348070000001" ? { hangUp: true } : {});
  await drain();
  expect(await statuses(id)).toEqual(["UNKNOWN", "SENT"]);
  // A server that stopped halfway leaves this behind.
  await db.$executeRaw`UPDATE "Delivery" SET "status" = 'SENDING', "updatedAt" = now() - interval '1 hour' WHERE "broadcastId" = ${id}::uuid AND "address" = '+2348070000002'`;
  reply = () => ({});
  got.length = 0;
  await retryFailed(id);
  await drain();
  expect(await statuses(id)).toEqual(["UNKNOWN", "UNKNOWN"]);
  expect(got).toHaveLength(0);
});

it("drops messages left waiting for a day, and those an officer cancels", async () => {
  const school = "Late School";
  for (const phone of ["08080000001", "08080000002"]) await member({ ...adult, school, phone });
  const { id } = await broadcast(school);
  await db.delivery.updateMany({ where: { broadcastId: id, address: "+2348080000001" }, data: { queuedAt: new Date(Date.now() - 2 * 864e5) } });
  const other = await broadcast(school);
  await cancelWaiting(other.id);
  await drain();
  expect(await statuses(id)).toEqual(["FAILED", "SENT"]);
  expect(await statuses(other.id)).toEqual(["FAILED", "FAILED"]);
  expect(got).toHaveLength(1);
});

it("sends WhatsApp through the approved template", async () => {
  const school = "WhatsApp School";
  await member({ ...adult, school, phone: "08090000001" });
  await broadcast(school, "WHATSAPP");
  await drain();
  expect(got).toMatchObject([{ path: "/api/send/template", phone_number: "2348090000001", device_id: "dev", template_id: "tpl", data: { "1": "YAKSA: taro ranar ƙarshe" } }]);
});

it("sends email, and one refused address does not stop the others", async () => {
  const school = "Email School";
  for (const email of ["a@example.org", "refused@example.org", "z@example.org"]) await member({ ...adult, school, email });
  const { id } = await broadcast(school, "EMAIL");
  await drain();
  expect(await statuses(id)).toEqual(["SENT", "FAILED", "SENT"]);
  expect(mails).toHaveLength(2);
  expect(mails.join()).toMatch(/Subject: Taro/);
  expect(mails.join()).toMatch(/From: yaksa@example\.org/);
});

it("tells the guardian about the registration in one SMS, in their language, and never sends the code", async () => {
  const id = await member({ ...minor, guardianPhone: "08100000001" }, false, "ha");
  await notify("received", { id });
  const { memberNo } = (await verifyMembership(id, officer))!;
  await notify("verified", { id });
  await drain();
  expect(got.map((g) => g.to)).toEqual(["2348100000001", "2348100000001"]);
  expect(got.some((g) => g.sms.includes("YAKSA ta karbi rajistar"))).toBe(true);
  expect(got.some((g) => g.sms.includes(memberNo))).toBe(true);
  for (const g of got) expect(g.sms.length).toBeLessThanOrEqual(160);
  for (const g of got) expect(g.sms).not.toMatch(/'/);
});

it("limits notices to one number, sends none abroad before verification, and none when switched off", async () => {
  const id = await member({ ...adult, phone: "08100000002" }, false);
  for (let i = 0; i < 9; i++) await notify("received", { id });
  expect(await db.delivery.count({ where: { membershipId: id } })).toBe(6);
  const abroad = await member({ ...adult, phone: "+44 7911 123456" }, false);
  await notify("received", { id: abroad });
  expect(await db.delivery.count({ where: { membershipId: abroad } })).toBe(0);

  const { TERMII_URL, SMTP_URL } = process.env;
  process.env.TERMII_URL = "http://termii.example.org"; // the key must never travel over plain http
  process.env.SMTP_URL = "";
  expect([ready("SMS"), ready("WHATSAPP"), ready("EMAIL")]).toEqual([false, false, false]);
  const quiet = await member({ ...adult, phone: "08100000003" }, false);
  await notify("received", { id: quiet });
  expect(await db.delivery.count({ where: { membershipId: quiet } })).toBe(0);
  Object.assign(process.env, { TERMII_URL, SMTP_URL });
});

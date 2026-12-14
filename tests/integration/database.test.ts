import { beforeAll, expect, it } from "vitest";
import { parseRegistration } from "@/lib/registration";
import { audit } from "@/server/audit";
import { countView, visitorStats } from "@/server/stats";
import { getLeaders, getPhotos } from "@/server/content";
import { db } from "@/server/db";
import { changeCandidate, getElections, stageProblem } from "@/server/elections";
import { joinEvent, leaveEvent } from "@/server/events";
import { importBatch, readCsv } from "@/server/giga";
import { matchRequest } from "@/server/mentors";
import { memberFilter } from "@/server/member-filter";
import { activateMember, createRegistration, findByReference, reissueActivation, rejectMembership, verifyMembership } from "@/server/members";
import { adult, minor } from "../fixtures";

let officer: string;
const submit = async (raw: object) => {
  const r = parseRegistration({ ...raw }, "2026-12-14");
  if (!r.ok) throw new Error(JSON.stringify(r.errors));
  const reference = await createRegistration(r, null);
  return { reference, id: (await db.membership.findUniqueOrThrow({ where: { reference } })).id };
};

beforeAll(async () => {
  officer = (await db.adminUser.create({ data: { username: "officer", fullName: "Test Officer", role: "SECRETARY", passwordHash: "x" } })).id;
});

it("finds a registration only with the right date of birth", async () => {
  const { reference } = await submit(minor);
  expect(reference).toMatch(/^YK-[2-9A-Z]{4}-[2-9A-Z]{4}$/);
  expect(await findByReference(reference.toLowerCase().replaceAll("-", " "), "2012-05-01")).toMatchObject({ status: "PENDING" });
  expect(await findByReference(reference, "2012-05-02")).toBeNull();
});

it("issues one ID when two officers verify at the same moment", async () => {
  const { id } = await submit(minor);
  const results = await Promise.all([verifyMembership(id, officer), verifyMembership(id, officer)]);
  expect(results.filter(Boolean)).toHaveLength(1);
  expect(results.find(Boolean)!.memberNo).toMatch(/^YAKSA-\d\d-\d{5}$/);
  expect(await rejectMembership(id, officer, "late")).toBe(false);
});

it("accepts an activation code once, and a reissued code replaces the old one", async () => {
  const { id } = await submit(adult);
  const first = (await verifyMembership(id, officer))!;
  const second = (await reissueActivation(id, officer))!;
  expect(await activateMember(first.memberNo, first.code, "long-enough-password")).toBeNull();
  expect(await activateMember(first.memberNo, second.toLowerCase(), "long-enough-password")).toBe(id);
  expect(await activateMember(first.memberNo, second, "another-password")).toBeNull();
});

it("filters members by class and school", async () => {
  const { where } = memberFilter({ className: "SS3", school: "shekara", status: "nonsense" });
  const rows = await db.membership.findMany({ where });
  expect(rows.length).toBeGreaterThan(0);
  expect(rows.every((r) => r.className === "SS3")).toBe(true);
});

it("refuses a minor without guardian consent, even if the code is wrong", async () => {
  await expect(
    db.person.create({ data: { fullName: "X Y", gender: "MALE", dateOfBirth: new Date("2012-01-01"), bornInYakasai: true, ward: "A", subArea: "Kurna", street: "s", dataConsentAt: new Date() } }),
  ).rejects.toThrow(/person_minor_needs_guardian/);
});

const verified = async () => {
  const { id } = await submit(adult);
  await verifyMembership(id, officer);
  return id;
};

it("gives the last place at an event to one person, and frees it when they cancel", async () => {
  const post = await db.post.create({ data: { kind: "EVENT", titleEn: "a", titleHa: "b", bodyEn: "c", bodyHa: "d", happensAt: new Date(Date.now() + 864e5), registration: true, capacity: 1, status: "PUBLISHED" } });
  const [a, b] = [await verified(), await verified()];
  expect((await Promise.all([joinEvent(post.id, a), joinEvent(post.id, b)])).sort()).toEqual(["full", "joined"]);
  await Promise.all([leaveEvent(post.id, a), leaveEvent(post.id, b)]);
  expect(await joinEvent(post.id, b)).toBe("joined");
});

it("never gives a mentor more students than they asked for", async () => {
  const mentor = await db.mentor.create({ data: { fullName: "M", gender: "MALE", phone: "+2348030000000", field: "LAW", occupation: "x", capacity: 1, consentAt: new Date(), status: "APPROVED" } });
  const ask = async () => (await db.mentorRequest.create({ data: { membershipId: await verified(), field: "LAW", goal: "g" } })).id;
  const [a, b] = [await ask(), await ask()];
  expect((await Promise.all([matchRequest(a, mentor.id, officer), matchRequest(b, mentor.id, officer)])).filter(Boolean)).toHaveLength(1);
});

it("imports a Y-GIGA sheet once, and skips people already in the register", async () => {
  const csv = '﻿Full Name,Date of Birth,Phone,Phone\nAisha Gwaji,5/1/2012,8031234567,x\nSani Gwaji,6/1/2013,8031234567,\n"Aisha  Gwaji",5/1/2012,,\n,1/1/2012,,\nBala,40/40/2012,,\n';
  const load = async () => {
    const { headers, rows } = readCsv(csv);
    expect(headers).toEqual(["Full Name", "Date of Birth", "Phone", "Phone (2)"]);
    return (await db.gigaBatch.create({ data: { category: "PRIMARY_PUPIL", fileName: "a.csv", headers, rows, createdById: officer } })).id;
  };
  const columns = { name: 0, dob: 1, phone: 2 };
  const id = await load();
  const results = await Promise.all([importBatch(id, officer, columns, "DMY"), importBatch(id, officer, columns, "DMY")]);
  expect(results.filter(Boolean)).toEqual(["3 added, 1 already in the register, 1 skipped without a name, 1 with a birth date that could not be read"]);
  expect(await importBatch(await load(), officer, columns, "DMY")).toMatch(/^0 added, 4 already/);
  expect(await db.gigaRecord.findFirstOrThrow({ where: { name: "Sani Gwaji" } })).toMatchObject({ phone: "+2348031234567", dateOfBirth: new Date("2013-01-06") });
});

it("refuses to publish a photo without consent", async () => {
  const data = { captionEn: "a", captionHa: "b", width: 1, height: 1, large: new Uint8Array([1]), small: new Uint8Array([1]) };
  await expect(db.galleryPhoto.create({ data: { ...data, status: "PUBLISHED" } })).rejects.toThrow(/consent/);
  await expect(db.galleryPhoto.create({ data: { ...data, status: "PUBLISHED", consent: true } })).resolves.toBeTruthy();
});

it("keeps unlisted photos out of the gallery, and drops a deleted photo from the pages using it", async () => {
  const image = { width: 1, height: 1, large: new Uint8Array([1]), small: new Uint8Array([1]), captionHa: "b", status: "PUBLISHED" as const, consent: true };
  const listed = await db.galleryPhoto.create({ data: { ...image, captionEn: "listed" } });
  const portrait = await db.galleryPhoto.create({ data: { ...image, captionEn: "portrait", unlisted: true } });
  const ids = (await getPhotos()).map((p) => p.id);
  expect(ids).toContain(listed.id);
  expect(ids).not.toContain(portrait.id);
  const holder = await db.leadershipRole.create({ data: { organisation: "Y_GIGA", holder: "X", officeEn: "a", officeHa: "b", consentDate: new Date(), status: "PUBLISHED", photoId: portrait.id } });
  expect((await getLeaders("Y_GIGA", false))[0].photo).toMatchObject({ id: portrait.id, status: "PUBLISHED" });
  await db.galleryPhoto.delete({ where: { id: portrait.id } });
  expect(await db.leadershipRole.findUniqueOrThrow({ where: { id: holder.id } })).toMatchObject({ photoId: null, status: "PUBLISHED" });
});

it("refuses to publish a person without recorded consent", async () => {
  const data = { group: "BUSINESS" as const, name: "Someone", roleEn: "a", roleHa: "b", status: "PUBLISHED" as const };
  await expect(db.profile.create({ data })).rejects.toThrow(/profile_consent_before_publish/);
  await expect(db.leadershipRole.create({ data: { organisation: "YAKSA", holder: "X", officeEn: "a", officeHa: "b", status: "PUBLISHED" } })).rejects.toThrow(/leadership_consent_before_publish/);
  await expect(db.profile.create({ data: { ...data, consentDate: new Date() } })).resolves.toBeTruthy();
});

it("shows members an election stage by stage, and locks the list once it is public", async () => {
  const past = new Date(Date.now() - 864e5);
  const e = await db.election.create({ data: { titleEn: "Election", titleHa: "Zaɓe", noticeEn: "n", noticeHa: "n", heldAt: past } });
  const [officer_, trustee] = [{ id: officer, publisher: false }, { id: officer, publisher: true }];
  const person = (name: string, votes: number | null = null, elected = false) => ({ name, officeEn: "President", officeHa: "Shugaba", consentDate: past, votes, elected });
  const seen = async () => (await getElections()).find((x) => x.id === e.id);

  expect(await stageProblem(e.id, "CANDIDATES", past)).toMatch(/Add the candidates/);
  expect(await changeCandidate(e.id, null, person("A", 7), officer_)).toBe("saved");
  expect(await changeCandidate(e.id, null, person("B"), officer_)).toBe("saved");
  expect(await seen()).toBeUndefined();

  await db.election.update({ where: { id: e.id }, data: { status: "PUBLISHED" } });
  expect((await seen())!.candidates).toEqual([]);
  const a = await db.candidate.findFirstOrThrow({ where: { electionId: e.id, name: "A" } });
  expect(await changeCandidate(e.id, a.id, person("A", 9, true), officer_)).toBe("saved"); // members see only the notice, so still a draft

  await db.election.update({ where: { id: e.id }, data: { stage: "CANDIDATES" } });
  expect((await seen())!.candidates.map((c) => [c.name, c.votes, c.elected])).toEqual([["A", null, false], ["B", null, false]]);
  expect(await changeCandidate(e.id, a.id, person("A", 100, true), officer_)).toBe("locked");
  expect(await changeCandidate(e.id, a.id, null, officer_)).toBe("locked");
  expect(await changeCandidate(crypto.randomUUID(), a.id, person("A"), trustee)).toBe("missing");
  expect(await stageProblem(e.id, "RESULTS", new Date(Date.now() + 864e5))).toMatch(/not been held/);

  expect(await changeCandidate(e.id, a.id, person("A", 10, false), trustee)).toBe("saved");
  expect(await stageProblem(e.id, "RESULTS", past)).toMatch(/who was elected/);
  expect(await changeCandidate(e.id, a.id, person("A", 10, true), trustee)).toBe("saved");
  expect(await stageProblem(e.id, "RESULTS", past)).toBeNull();
  await db.election.update({ where: { id: e.id }, data: { stage: "RESULTS" } });
  expect((await seen())!.candidates[0]).toMatchObject({ votes: 10, elected: true });
  expect(await db.auditEvent.count({ where: { entityId: e.id, detail: { contains: "10 votes, elected" } } })).toBe(1);
  await expect(db.candidate.update({ where: { id: a.id }, data: { votes: -1 } })).rejects.toThrow(/candidate_votes/);
});

it("adds up page views made at the same moment, and compares only full periods", async () => {
  await Promise.all([countView("/en/history", true), ...Array.from({ length: 9 }, () => countView("/en/history", false)), countView("/ha/history", true)]);
  expect(await countView("/en/yaksa/member", true)).toBe(false);
  expect(await countView("/en/news/0193c0de-0000-7000-8000-000000000001", true)).toBe(false);
  const s = await visitorStats(7);
  expect(s).toMatchObject({ views: 11, visits: 2, hausa: 1, earlier: null });
  expect(s.pages).toEqual([{ path: "history", title: "History and heritage", en: 10, ha: 1, total: 11 }]);
  await db.pageView.create({ data: { day: new Date(Date.now() - 8 * 864e5), path: "", lang: "en", views: 3, visits: 1 } });
  expect((await visitorStats(7)).earlier).toBeNull();
  await db.pageView.create({ data: { day: new Date(Date.now() - 40 * 864e5), path: "", lang: "en", views: 1, visits: 1 } });
  expect(await visitorStats(7)).toMatchObject({ views: 11, earlier: { views: 3, visits: 1 } });
});

it("never lets the activity log be changed", async () => {
  await audit({ adminId: officer, action: "test", detail: "entry" });
  await expect(db.auditEvent.updateMany({ data: { detail: "changed" } })).rejects.toThrow(/append-only/);
  await expect(db.auditEvent.deleteMany()).rejects.toThrow(/append-only/);
});

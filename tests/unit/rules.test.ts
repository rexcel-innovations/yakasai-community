import { describe, expect, it } from "vitest";
import { CONTENT_TYPES, parseContent } from "@/lib/content-types";
import { toCsv } from "@/lib/csv";
import { guessColumns, guessDateOrder, parseSheetDate } from "@/lib/giga";
import { rankMentors } from "@/lib/mentorship";
import { axisTop, buckets, countedPage, share } from "@/lib/stats";
import { quietHours, smsPages, smsProblems, smsText } from "@/lib/messages";
import { can, publishPermission } from "@/lib/permissions";
import { parseRegistration } from "@/lib/registration";
import { ageOn, currentSession, lagosToday, needsGuardian } from "@/lib/study";
import { decrypt, encrypt, totpAt, verifyTotp } from "@/server/crypto";
import { adult, minor } from "../fixtures";

const TODAY = "2026-12-14";
const errors = (raw: object) => {
  const r = parseRegistration({ ...raw }, TODAY);
  return r.ok ? {} : r.errors;
};

describe("dates", () => {
  it("counts age to the day", () => {
    expect(ageOn("2008-12-14", TODAY)).toBe(18);
    expect(ageOn("2008-12-15", TODAY)).toBe(17);
  });
  it("uses the Nigerian date, not UTC", () => expect(lagosToday(new Date("2026-12-13T23:30:00Z"))).toBe(TODAY));
  it("changes session in September", () => {
    expect(currentSession("2026-08-31")).toBe("2025/2026");
    expect(currentSession("2026-09-01")).toBe("2026/2027");
  });
  it("needs a guardian for pupils and anyone under 18", () => {
    expect(needsGuardian("TERTIARY", "2009-01-01", TODAY)).toBe(true);
    expect(needsGuardian("TERTIARY", "2003-01-01", TODAY)).toBe(false);
    expect(needsGuardian("SENIOR_SECONDARY", "2003-01-01", TODAY)).toBe(true);
  });
});

describe("registration", () => {
  it("accepts a pupil with a guardian, and normalises the phone", () => {
    const r = parseRegistration({ ...minor }, TODAY);
    expect(r.ok && r.person.guardianPhone).toBe("+2348031234567");
    expect(r.ok && r.study).toMatchObject({ stream: "Science", exams: ["JAMB"] });
  });
  it("accepts an adult without a guardian", () => expect(errors(adult)).toEqual({}));
  it("refuses a pupil without guardian details or consent", () => {
    expect(errors({ ...minor, guardianName: " ", guardianPhone: "", guardianConsent: undefined })).toEqual({ guardianName: "required", guardianPhone: "required", guardianConsent: "consent" });
  });
  it("refuses a 17-year-old undergraduate without a guardian", () => expect(errors({ ...adult, dateOfBirth: "2009-01-01" })).toHaveProperty("guardianConsent"));
  it("refuses anyone not born in Yakasai", () => expect(errors({ ...adult, bornInYakasai: undefined })).toEqual({ bornInYakasai: "consent" }));
  it("refuses a class from another level", () => expect(errors({ ...minor, className: "Primary 1" })).toEqual({ className: "required" }));
  it("refuses a bad phone, a future birth date and an empty form", () => {
    expect(errors({ ...adult, phone: "12345" })).toEqual({ phone: "phone" });
    expect(errors({ ...adult, dateOfBirth: "2027-01-01" })).toHaveProperty("dateOfBirth", "dob");
    expect(Object.keys(errors({})).length).toBeGreaterThan(8);
  });
});

describe("two-factor codes", () => {
  // RFC 6238 appendix B, SHA-1, last six digits. The secret is "12345678901234567890".
  const secret = "GEZDGNBVGY3TQOJQGEZDGNBVGY3TQOJQ";
  it.each([[59, "287082"], [1111111109, "081804"], [1234567890, "005924"], [20000000000, "353130"]])("matches the standard at %i s", (t, code) => {
    expect(totpAt(secret, Math.floor(t / 30))).toBe(code);
  });
  it("refuses a replayed code", () => {
    expect(verifyTotp(secret, "287082", null, 59_000)).toBe(1);
    expect(verifyTotp(secret, "287082", 1, 59_000)).toBeNull();
  });
  it("encrypts and decrypts a secret", () => expect(decrypt(encrypt(secret))).toBe(secret));
});

describe("visitor statistics", () => {
  it("counts public pages only", () => {
    expect(countedPage("/ha")).toEqual({ lang: "ha", path: "" });
    expect(countedPage("/en/yaksa/about")).toEqual({ lang: "en", path: "yaksa/about" });
    expect(countedPage("/en/news/0193c0de-0000-7000-8000-000000000001")?.path).toMatch(/^news\//);
    for (const p of ["/en/yaksa/member", "/en/yaksa/elections", "/en/yaksa/card/abc", "/en/yaksa/activate", "/admin", "/en/nothing", "/en/news/1", "/fr/history", ""]) expect(countedPage(p), p).toBeNull();
  });
  it("fills empty days, and groups a year by month", () => {
    const rows = [{ day: "2026-12-14", views: 5, visits: 2 }, { day: "2026-12-12", views: 1, visits: 1 }, { day: "2026-12-01", views: 9, visits: 9 }];
    const week = buckets(rows, "2026-12-14", 7);
    expect(week.map((b) => b.views)).toEqual([0, 0, 0, 0, 1, 0, 5]);
    expect(week[0].short).toBe("8 Dec");
    const year = buckets(rows, "2026-12-14", 365);
    expect(year.at(-1)).toMatchObject({ label: "December 2026", views: 15, visits: 12 });
    expect(new Set(year.map((b) => b.label)).size).toBe(year.length);
  });
  it("does not round a share up to all, or down to none", () => {
    expect([share(0, 9), share(1, 1000), share(1, 2), share(999, 1000), share(9, 9)]).toEqual([0, 1, 50, 99, 100]);
  });
  it("picks a round axis", () => {
    expect([0, 1, 3, 5, 11, 41, 100, 101].map(axisTop)).toEqual([2, 2, 4, 10, 20, 100, 100, 200]);
  });
});

describe("permissions", () => {
  it("lets only the trustees publish elections", () => {
    const p = publishPermission(CONTENT_TYPES.elections);
    expect(can("BOT", p)).toBe(true);
    for (const r of ["PRESIDENT", "SECRETARY", "PRO", "EDITORIAL_BOARD", "ZUMUNTA"] as const) expect(can(r, p)).toBe(false);
  });
  it("lets the Super Admin do everything", () => {
    for (const p of ["members.review", "members.export", "dues.record", "giga.manage", "history.approve", "content.approve", "team.manage", "audit.view"] as const) expect(can("SUPER_ADMIN", p)).toBe(true);
  });
  it("keeps the founding accounts with the Zumunta leadership and the BoT", () => {
    const p = publishPermission(CONTENT_TYPES.pages, "history");
    expect(can("ZUMUNTA", p) && can("BOT", p)).toBe(true);
    for (const r of ["EDITORIAL_BOARD", "PRESIDENT", "SECRETARY", "PRO"] as const) expect(can(r, p)).toBe(false);
  });
  it("lets only the editorial board approve pages", () => {
    expect(can("EDITORIAL_BOARD", "content.approve")).toBe(true);
    for (const r of ["PRESIDENT", "SECRETARY", "PRO", "BOT"] as const) expect(can(r, "content.approve")).toBe(false);
  });
});

describe("Y-GIGA sheets", () => {
  it("finds the pupil's columns, not the parent's", () => {
    expect(guessColumns(["Timestamp", "Father's Name", "Full Name", "Date of Birth", "Guardian Phone Number"])).toEqual({ name: 2, dob: 3, phone: 4 });
    expect(guessColumns(["Colour", "Size"])).toEqual({ name: -1, dob: -1, phone: -1 });
  });
  it("reads dates in either order and refuses impossible ones", () => {
    expect(guessDateOrder(["1/2/2012", "3/25/2012"])).toBe("MDY");
    expect(guessDateOrder(["1/2/2012", "25/3/2012"])).toBe("DMY");
    expect(parseSheetDate("5/1/2012", "DMY")).toBe("2012-01-05");
    expect(parseSheetDate("31/2/2012", "DMY")).toBeNull();
  });
});

it("ranks mentors by field, then gender, then load, and leaves out full ones", () => {
  const m = (id: string, field: string, gender: string, active: number) => ({ id, field, gender, active, capacity: 2 });
  const ranked = rankMentors([m("other", "LAW", "FEMALE", 0), m("full", "HEALTH", "FEMALE", 2), m("man", "HEALTH", "MALE", 0), m("busy", "HEALTH", "FEMALE", 1), m("best", "HEALTH", "FEMALE", 0)], { field: "HEALTH", gender: "FEMALE" });
  expect(ranked.map((r) => r.id)).toEqual(["best", "busy", "man", "other"]);
});

it("writes Hausa for a basic SMS, and counts what it costs", () => {
  expect(smsText("Ɗalibi ya ƙi ɓata “lokaci” – ₦500")).toBe('Dalibi ya ki bata "lokaci" - N500');
  expect(smsProblems("Barka 🎉 عيد ƙ")).toEqual(["🎉", "ع", "ي", "د"]);
  expect([smsPages(""), smsPages("a".repeat(160)), smsPages("a".repeat(161)), smsPages("'" + "a".repeat(69)), smsPages("'" + "a".repeat(70))]).toEqual([0, 1, 2, 1, 2]);
  expect([quietHours(new Date("2026-12-14T06:59:00Z")), quietHours(new Date("2026-12-14T07:00:00Z")), quietHours(new Date("2026-12-14T19:00:00Z"))]).toEqual([true, false, true]);
});

describe("content and export", () => {
  it("reads event times as Nigerian time and ignores unknown fields", () => {
    const f = new FormData();
    for (const [k, v] of Object.entries({ kind: "EVENT", organisation: "YAKSA", titleEn: "a", titleHa: "b", bodyEn: "c", bodyHa: "d", happensAt: "2027-01-05T16:00", status: "PUBLISHED" })) f.set(k, v);
    const { data, errors } = parseContent(CONTENT_TYPES.posts.fields, f);
    expect(errors).toEqual({});
    expect((data.happensAt as Date).toISOString()).toBe("2027-01-05T15:00:00.000Z");
    expect(data).not.toHaveProperty("status");
  });
  it("neutralises spreadsheet formulas but keeps phone numbers", () => {
    expect(toCsv([["=1+1", "+2348031234567", 'a"b']])).toBe('﻿"\'=1+1","+2348031234567","a""b"\r\n');
  });
});

import "server-only";
import { randomBytes } from "node:crypto";
import type { Prisma } from "@/generated/prisma/client";
import type { Lang } from "@/lib/i18n";
import { currentSession, lagosToday, type parseRegistration, type Study } from "@/lib/registration";
import { audit } from "./audit";
import { hashPassword, hashToken, randomCode } from "./crypto";
import { db } from "./db";

type Parsed = Extract<ReturnType<typeof parseRegistration>, { ok: true }>;
const ACTIVATION_DAYS = 14;
const asDate = (d: string) => new Date(`${d}T00:00:00Z`);

/** Codes are typed by hand, so accept lower case, spaces and missing dashes. */
export const normaliseCode = (v: string) => v.toUpperCase().replace(/[^A-Z0-9]/g, "");
const formatReference = (c: string) => `YK-${c.slice(0, 4)}-${c.slice(4)}`;

function studyColumns(study: Study) {
  const { level, school, className, ...details } = study;
  return { level, school, className, details: details as Prisma.InputJsonObject };
}

export async function createRegistration({ person: p, study, guardian }: Parsed, photo: Uint8Array<ArrayBuffer> | null, lang: Lang = "en") {
  const now = new Date();
  const reference = formatReference(randomCode(8));
  await db.person.create({
    data: {
      fullName: p.fullName,
      gender: p.gender,
      dateOfBirth: asDate(p.dateOfBirth),
      bornInYakasai: p.bornInYakasai === "on",
      ward: p.ward,
      subArea: p.subArea,
      street: p.street,
      houseNumber: p.houseNumber,
      compound: p.compound,
      phone: p.phone,
      email: p.email,
      guardianName: p.guardianName,
      guardianRelationship: p.guardianRelationship,
      guardianPhone: p.guardianPhone,
      guardianEmail: p.guardianEmail,
      // A minor is never listed in a directory, whatever the form says.
      directoryOptIn: p.directoryOptIn && !guardian,
      dataConsentAt: now,
      guardianConsentAt: guardian ? now : null,
      photo: photo ? { create: { jpeg: photo } } : undefined,
      membership: {
        create: {
          reference,
          lang,
          session: currentSession(lagosToday(now)),
          skills: p.skills,
          supportNeeded: p.supportNeeded,
          volunteer: p.volunteer,
          ...studyColumns(study),
        },
      },
    },
  });
  return reference;
}

export async function findByReference(reference: string, dob: string) {
  const typed = normaliseCode(reference);
  const code = typed.length === 10 && typed.startsWith("YK") ? typed.slice(2) : typed;
  if (code.length !== 8 || !/^\d{4}-\d{2}-\d{2}$/.test(dob) || Number.isNaN(asDate(dob).getTime())) return null;
  return db.membership.findFirst({
    where: { reference: formatReference(code), person: { dateOfBirth: asDate(dob) } },
    select: { status: true, memberNo: true, passwordHash: true },
  });
}

function newActivation() {
  const code = randomCode(8);
  return {
    code: `${code.slice(0, 4)}-${code.slice(4)}`,
    data: { activationHash: hashToken(code), activationExpiresAt: new Date(Date.now() + ACTIVATION_DAYS * 86_400_000) },
  };
}

/** Marks a registration verified and issues the ID, card and one-time activation code. */
export async function verifyMembership(id: string, adminId: string) {
  return db.$transaction(async (tx) => {
    // Locks the row, so two officers pressing Verify at once issue only one ID.
    const claimed = await tx.membership.updateMany({
      where: { id, status: { not: "VERIFIED" } },
      data: { reviewedById: adminId, reviewedAt: new Date(), reviewNote: null },
    });
    if (claimed.count === 0) return null;
    const [{ n }] = await tx.$queryRaw<{ n: bigint }[]>`SELECT nextval('member_no_seq') AS n`;
    const memberNo = `YAKSA-${lagosToday().slice(2, 4)}-${String(n).padStart(5, "0")}`;
    const activation = newActivation();
    await tx.membership.update({
      where: { id },
      data: { status: "VERIFIED", memberNo, cardToken: randomBytes(18).toString("base64url"), ...activation.data },
    });
    await audit({ adminId, action: "member.verify", entityType: "Membership", entityId: id, detail: `Verified and issued ${memberNo}` }, tx);
    return { memberNo, code: activation.code };
  });
}

export async function rejectMembership(id: string, adminId: string, note: string) {
  return db.$transaction(async (tx) => {
    const r = await tx.membership.updateMany({
      where: { id, status: "PENDING" },
      data: { status: "REJECTED", reviewedById: adminId, reviewedAt: new Date(), reviewNote: note },
    });
    if (r.count) await audit({ adminId, action: "member.reject", entityType: "Membership", entityId: id, detail: "Marked not verified" }, tx);
    return r.count > 0;
  });
}

/** A fresh code for a member who lost theirs or forgot the password. Signs them out everywhere. */
export async function reissueActivation(id: string, adminId: string) {
  return db.$transaction(async (tx) => {
    const activation = newActivation();
    const r = await tx.membership.updateMany({ where: { id, status: "VERIFIED" }, data: { ...activation.data, passwordHash: null } });
    if (!r.count) return null;
    await tx.memberSession.deleteMany({ where: { membershipId: id } });
    await audit({ adminId, action: "member.reissue_code", entityType: "Membership", entityId: id, detail: "Issued a new activation code" }, tx);
    return activation.code;
  });
}

export async function activateMember(memberNo: string, code: string, password: string) {
  const where = {
    memberNo: memberNo.trim().toUpperCase(),
    status: "VERIFIED" as const,
    activationHash: hashToken(normaliseCode(code)),
    activationExpiresAt: { gt: new Date() },
  };
  const m = await db.membership.findFirst({ where, select: { id: true } });
  if (!m) return null;
  const passwordHash = await hashPassword(password);
  const r = await db.membership.updateMany({ where: { ...where, id: m.id }, data: { passwordHash, activationHash: null, activationExpiresAt: null } });
  return r.count ? m.id : null;
}

export async function updateStudy(id: string, study: Study) {
  await db.membership.update({ where: { id }, data: { ...studyColumns(study), session: currentSession(lagosToday()) } });
}

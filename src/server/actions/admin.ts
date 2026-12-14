"use server";
import { refresh } from "next/cache";
import { redirect } from "next/navigation";
import { after } from "next/server";
import { z } from "zod";
import type { AdminRole, ElectionStage } from "@/generated/prisma/enums";
import type { ActionState } from "@/lib/action-state";
import { CONTENT_TYPES, isContentType, parseContent, type Field } from "@/lib/content-types";
import { can, publishPermission, PUBLISHERS, ROLE_LABELS } from "@/lib/permissions";
import { currentSession, endAdminSession, requireAdmin, startAdminSession, twoFactorOn } from "../admin-auth";
import { audit } from "../audit";
import { checkPassword, decrypt, hashPassword, randomCode, verifyTotp } from "../crypto";
import { db } from "../db";
import { stageProblem } from "../elections";
import { reissueActivation, rejectMembership, verifyMembership } from "../members";
import { drain, notify } from "../outbox";
import { allow, clientKey } from "../rate-limit";

const str = (form: FormData, k: string) => String(form.get(k) ?? "").trim();
const isUuid = (v: string) => z.uuid().safeParse(v).success;
const LOCK_AFTER = 5;
const LOCK_MS = 15 * 60_000;

async function recordFailure(id: string) {
  const a = await db.adminUser.update({ where: { id }, data: { failedLogins: { increment: 1 } }, select: { failedLogins: true } });
  if (a.failedLogins % LOCK_AFTER === 0) {
    await db.adminUser.update({ where: { id }, data: { lockedUntil: new Date(Date.now() + LOCK_MS) } });
    await audit({ adminId: id, action: "admin.locked", detail: "Locked for 15 minutes after repeated failures" });
  }
}

export async function adminLogin(_: ActionState, form: FormData): Promise<ActionState> {
  if (!(await allow(`alogin:${await clientKey()}`, 50, 900))) return { message: "Too many attempts. Wait 15 minutes, then try again." };
  const admin = await db.adminUser.findUnique({ where: { username: str(form, "username").toLowerCase().slice(0, 40) } });
  const locked = !!admin?.lockedUntil && admin.lockedUntil > new Date();
  const good = await checkPassword(admin?.passwordHash, String(form.get("password") ?? "").slice(0, 200));
  if (!admin || !good || locked || !admin.active) {
    if (admin && !good && !locked) await recordFailure(admin.id);
    return { message: "Those details are wrong, or the account is locked for 15 minutes." };
  }
  await startAdminSession(admin.id);
  if (!twoFactorOn()) {
    await db.adminUser.update({ where: { id: admin.id }, data: { failedLogins: 0, lockedUntil: null } });
    await audit({ adminId: admin.id, action: "admin.login", detail: "Signed in" });
  }
  redirect("/admin/setup");
}

export async function adminLogout() {
  await endAdminSession();
  redirect("/admin/login");
}

/** Second step of sign-in: the authenticator code. */
export async function confirmTotp(_: ActionState, form: FormData): Promise<ActionState> {
  const s = await currentSession();
  if (!s) redirect("/admin/login");
  const { admin } = s;
  if (!admin.totpSecretEnc) return { message: "Reload this page to set up two-factor sign-in." };
  if (admin.lockedUntil && admin.lockedUntil > new Date()) return { message: "The account is locked for 15 minutes." };
  const step = verifyTotp(decrypt(admin.totpSecretEnc), str(form, "code").replace(/\s/g, ""), admin.totpLastStep);
  // The condition on the last step stops one code being used twice at the same moment.
  const used =
    step !== null &&
    (
      await db.adminUser.updateMany({
        where: { id: admin.id, OR: [{ totpLastStep: null }, { totpLastStep: { lt: step } }] },
        data: { totpLastStep: step, failedLogins: 0, lockedUntil: null, totpEnabledAt: admin.totpEnabledAt ?? new Date() },
      })
    ).count === 1;
  if (!used) {
    await recordFailure(admin.id);
    return { message: "That code is not right. Wait for the next one and try again." };
  }
  await db.adminSession.update({ where: { tokenHash: s.tokenHash }, data: { mfaPassed: true } });
  await audit({ adminId: admin.id, action: "admin.login", detail: "Signed in" });
  redirect("/admin/setup");
}

export async function changePassword(_: ActionState, form: FormData): Promise<ActionState> {
  const s = await currentSession();
  if (!s) redirect("/admin/login");
  if (!s.mfaPassed) redirect("/admin/setup");
  const next = String(form.get("password") ?? "");
  if (next.length < 12 || next.length > 200) return { message: "Use at least 12 characters." };
  if (next !== form.get("confirm")) return { message: "The two passwords do not match." };
  if (next.toLowerCase().includes(s.admin.username)) return { message: "Do not use your username in the password." };
  if (!(await checkPassword(s.admin.passwordHash, String(form.get("current") ?? "").slice(0, 200)))) return { message: "The current password is wrong." };
  if (await checkPassword(s.admin.passwordHash, next)) return { message: "Choose a password you have not used here." };
  await db.adminUser.update({ where: { id: s.adminId }, data: { passwordHash: await hashPassword(next), mustChangePassword: false } });
  await db.adminSession.deleteMany({ where: { adminId: s.adminId, tokenHash: { not: s.tokenHash } } });
  await audit({ adminId: s.adminId, action: "admin.password", detail: "Changed own password" });
  redirect("/admin");
}

// ---------- Members ----------

export async function verifyMember(_: ActionState, form: FormData): Promise<ActionState> {
  const me = await requireAdmin("members.review");
  const id = str(form, "id");
  if (form.get("born") !== "on" || form.get("lives") !== "on") return { message: "Tick both boxes once you have checked them offline." };
  const r = isUuid(id) ? await verifyMembership(id, me.id) : null;
  if (!r) return { message: "This registration was already verified. Reload the page." };
  after(async () => {
    await notify("verified", { id });
    await drain();
  });
  return {
    ok: true,
    message: `Verified. Member ID ${r.memberNo}.`,
    reveal: { label: "Activation code. Give it to the member or guardian now. It is not shown again.", value: r.code },
  };
}

export async function rejectMember(_: ActionState, form: FormData): Promise<ActionState> {
  const me = await requireAdmin("members.review");
  const note = str(form, "note").slice(0, 500);
  if (!note) return { message: "Write the reason, so other officers know." };
  const id = str(form, "id");
  if (!isUuid(id) || !(await rejectMembership(id, me.id, note))) return { message: "Only a waiting registration can be turned down." };
  return { ok: true, message: "Marked as not verified." };
}

export async function reissueCode(_: ActionState, form: FormData): Promise<ActionState> {
  const me = await requireAdmin("members.review");
  const id = str(form, "id");
  const code = isUuid(id) ? await reissueActivation(id, me.id) : null;
  if (!code) return { message: "Only verified members can have a code." };
  return { ok: true, reveal: { label: "New activation code. It is not shown again.", value: code } };
}

/** For a member or guardian who asks an officer to stop the messages. */
export async function setMemberMessages(_: ActionState, form: FormData): Promise<ActionState> {
  const me = await requireAdmin("members.review");
  const id = str(form, "id");
  const messagesOff = form.get("intent") === "stop";
  if (!isUuid(id) || !(await db.membership.updateMany({ where: { id }, data: { messagesOff } })).count) return { message: "This member no longer exists." };
  await audit({ adminId: me.id, action: "member.messages", entityType: "Membership", entityId: id, detail: messagesOff ? "Stopped group messages" : "Restarted group messages" });
  refresh();
  return { ok: true, message: messagesOff ? "Group messages stopped." : "Group messages restarted." };
}

const duesSchema = z.object({
  id: z.uuid(),
  session: z.string().regex(/^\d{4}\/\d{4}$/),
  amount: z.coerce.number().int().min(1).max(10_000_000),
  receiptNo: z.string().trim().min(1).max(40),
  paidOn: z.iso.date(),
});

export async function recordDues(_: ActionState, form: FormData): Promise<ActionState> {
  const me = await requireAdmin("dues.record");
  const p = duesSchema.safeParse(Object.fromEntries(form));
  if (!p.success) return { message: "Check the session, amount, receipt number and date." };
  const d = p.data;
  if (!(await db.membership.count({ where: { id: d.id, status: "VERIFIED" } }))) return { message: "Only verified members pay dues." };
  if (await db.duesPayment.count({ where: { receiptNo: d.receiptNo } })) return { message: "That receipt number is already recorded." };
  await db.$transaction(async (tx) => {
    await tx.duesPayment.create({
      data: { membershipId: d.id, session: d.session, amountNaira: d.amount, receiptNo: d.receiptNo, paidOn: new Date(`${d.paidOn}T00:00:00Z`), recordedById: me.id },
    });
    await audit({ adminId: me.id, action: "dues.record", entityType: "Membership", entityId: d.id, detail: `Dues for ${d.session}, receipt ${d.receiptNo}` }, tx);
  });
  return { ok: true, message: "Payment recorded." };
}

// ---------- Content ----------

type Row = { id: string; status: string; publishedAt?: Date | null; slug?: string };
type Delegate = {
  findUnique(a: { where: { id: string }; omit?: object }): Promise<Row | null>;
  create(a: { data: object; omit?: object }): Promise<Row>;
  update(a: { where: { id: string }; data: object; omit?: object }): Promise<Row>;
  delete(a: { where: { id: string } }): Promise<Row>;
};
const INTENTS = ["save", "publish", "unpublish", "delete"];

export async function saveContent(_: ActionState, form: FormData): Promise<ActionState> {
  const me = await requireAdmin("content.edit");
  const typeName = str(form, "type");
  const intent = str(form, "intent");
  if (!isContentType(typeName) || !INTENTS.includes(intent)) return { message: "Unknown content." };
  const type = CONTENT_TYPES[typeName];
  const fields: Field[] = type.fields;
  const delegate = db[type.model] as unknown as Delegate;
  const id = str(form, "id");
  const omit = typeName === "photos" ? { large: true, small: true } : undefined;

  const existing = isUuid(id) ? await delegate.findUnique({ where: { id }, omit }) : null;
  const needed = publishPermission(type, existing?.slug);
  const mayPublish = can(me.role, needed);
  if (id && !existing) return { message: "This item no longer exists." };
  if (!existing && type.fixed) return { message: "This kind of item cannot be added here." };
  if ((existing?.status === "PUBLISHED" || intent === "publish" || intent === "unpublish") && !mayPublish) {
    return { message: `Only ${PUBLISHERS[needed]} can publish this, or change it once it is public.` };
  }

  if (intent === "delete") {
    if (!existing || typeName === "pages") return { message: "This item cannot be deleted." };
    if (existing.status === "PUBLISHED") return { message: "Take it off the public site first." };
    await delegate.delete({ where: { id } });
    await audit({ adminId: me.id, action: "content.delete", entityType: type.model, entityId: id, detail: `Deleted a ${type.one}` });
    redirect(`/admin/content/${typeName}`);
  }

  const { data, errors } = parseContent(fields, form);
  const live = intent === "publish" || (intent === "save" && existing?.status === "PUBLISHED");
  if (live && fields.some((f) => f.name === "consentDate") && !data.consentDate) errors.consentDate ??= "Record consent before publishing.";
  if (live && typeName === "pages") for (const k of ["bodyEn", "bodyHa"]) if (!data[k]) errors[k] ??= "Both languages are needed before publishing.";
  if (live && typeName === "photos" && !data.consent) errors.consent ??= "Confirm this before publishing.";
  if (typeName === "posts" && data.registration && (data.kind !== "EVENT" || !data.happensAt)) errors.registration = "Only an event with a start time can take registrations.";
  if (typeName === "elections" && data.heldAt instanceof Date) {
    if (data.nominationsClose instanceof Date && data.nominationsClose > data.heldAt) errors.nominationsClose ??= "Nominations must close before the election.";
    const problem = live && data.stage ? await stageProblem(existing?.id, data.stage as ElectionStage, data.heldAt) : null;
    if (problem) errors.stage ??= problem;
  }
  if (data.photoId && !(await db.galleryPhoto.count({ where: { id: String(data.photoId) } }))) errors.photoId = "That photo was deleted. Choose another.";
  if (Object.keys(errors).length) return { errors, message: "Some fields need attention." };

  data.status = live ? "PUBLISHED" : "DRAFT";
  if (typeName === "pages" && live) data.lastReviewedAt = new Date();
  if (typeName === "posts" && live) data.publishedAt = existing?.publishedAt ?? new Date();

  // There is one home page banner, so choosing a new one replaces the old.
  if (typeName === "photos" && data.banner) await db.galleryPhoto.updateMany({ where: { banner: true, NOT: { id } }, data: { banner: false } });
  const saved = existing ? await delegate.update({ where: { id }, data, omit }) : await delegate.create({ data, omit });
  await audit({ adminId: me.id, action: `content.${intent}`, entityType: type.model, entityId: saved.id, detail: `${type.one}: ${String(data[type.title])}` });
  if (!existing) redirect(`/admin/content/${typeName}/${saved.id}?saved=1`);
  return { ok: true, message: intent === "publish" ? "Published." : intent === "unpublish" ? "Taken off the public site." : "Saved." };
}

export async function handleMessage(form: FormData) {
  const me = await requireAdmin("messages.view");
  const id = str(form, "id");
  if (!isUuid(id)) return;
  await db.message.updateMany({ where: { id }, data: { handled: true } });
  await audit({ adminId: me.id, action: "message.handled", entityType: "Message", entityId: id, detail: "Marked a message as handled" });
  redirect("/admin/messages");
}

// ---------- Team ----------

const teamSchema = z.object({
  username: z.string().trim().toLowerCase().regex(/^[a-z0-9._-]{3,40}$/),
  fullName: z.string().trim().min(3).max(120),
  role: z.enum(Object.keys(ROLE_LABELS) as [AdminRole, ...AdminRole[]]),
});

export async function addAdmin(_: ActionState, form: FormData): Promise<ActionState> {
  const me = await requireAdmin("team.manage");
  const p = teamSchema.safeParse(Object.fromEntries(form));
  if (!p.success) return { message: "Enter a full name, a role, and a username of 3 to 40 letters, numbers, dots or dashes." };
  if (await db.adminUser.count({ where: { username: p.data.username } })) return { message: "That username is taken." };
  const password = randomCode(14);
  const a = await db.adminUser.create({ data: { ...p.data, passwordHash: await hashPassword(password) } });
  await audit({ adminId: me.id, action: "team.add", entityType: "AdminUser", entityId: a.id, detail: `Added ${a.username} as ${ROLE_LABELS[a.role]}` });
  return { ok: true, message: `${a.fullName} can sign in as ${a.username}.`, reveal: { label: "Temporary password. It is not shown again.", value: password } };
}

/** Disables or restores an account, or resets its password and two-factor. */
export async function updateAdmin(_: ActionState, form: FormData): Promise<ActionState> {
  const me = await requireAdmin("team.manage");
  const id = str(form, "id");
  const intent = str(form, "intent");
  if (!isUuid(id) || id === me.id || !["reset", "enable", "disable"].includes(intent)) return { message: "You cannot change your own account here." };
  if (intent === "reset") {
    const password = randomCode(14);
    await db.adminUser.update({
      where: { id },
      data: {
        passwordHash: await hashPassword(password),
        mustChangePassword: true,
        totpSecretEnc: null,
        totpEnabledAt: null,
        totpLastStep: null,
        failedLogins: 0,
        lockedUntil: null,
      },
    });
    await db.adminSession.deleteMany({ where: { adminId: id } });
    await audit({ adminId: me.id, action: "team.reset", entityType: "AdminUser", entityId: id, detail: "Reset password and two-factor" });
    return { ok: true, reveal: { label: "Temporary password. It is not shown again.", value: password } };
  }
  const active = intent === "enable";
  await db.adminUser.update({ where: { id }, data: { active } });
  if (!active) await db.adminSession.deleteMany({ where: { adminId: id } });
  await audit({ adminId: me.id, action: `team.${intent}`, entityType: "AdminUser", entityId: id, detail: active ? "Restored the account" : "Disabled the account" });
  return { ok: true, message: active ? "Account restored." : "Account disabled." };
}

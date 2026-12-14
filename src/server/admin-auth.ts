import "server-only";
import { cache } from "react";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { can, type Permission } from "@/lib/permissions";
import { db } from "./db";
import { decrypt, encrypt, hashToken, newToken, newTotpSecret } from "./crypto";

const COOKIE = "yk_admin";
const IDLE_MS = 30 * 60_000;
const ABSOLUTE_MS = 12 * 3_600_000;

export const secureCookies = () => (process.env.SITE_URL ?? "").startsWith("https://");

/** Two-factor sign-in is off until ADMIN_2FA=1. Turning it on asks every admin to set it up at next sign-in. */
export const twoFactorOn = () => process.env.ADMIN_2FA === "1";

export async function startAdminSession(adminId: string) {
  const token = newToken();
  const expiresAt = new Date(Date.now() + ABSOLUTE_MS);
  await db.adminSession.deleteMany({ where: { expiresAt: { lt: new Date() } } });
  await db.adminSession.create({ data: { tokenHash: hashToken(token), adminId, expiresAt, mfaPassed: !twoFactorOn() } });
  (await cookies()).set(COOKIE, token, { httpOnly: true, sameSite: "strict", secure: secureCookies(), path: "/admin", expires: expiresAt });
}

export const currentSession = cache(async () => {
  const token = (await cookies()).get(COOKIE)?.value;
  if (!token) return null;
  const s = await db.adminSession.findUnique({ where: { tokenHash: hashToken(token) }, include: { admin: true } });
  const now = Date.now();
  if (!s || !s.admin.active || s.expiresAt.getTime() < now || s.lastSeenAt.getTime() < now - IDLE_MS) return null;
  if (s.lastSeenAt.getTime() < now - 60_000) {
    await db.adminSession.updateMany({ where: { tokenHash: s.tokenHash }, data: { lastSeenAt: new Date() } });
  }
  return s;
});

export async function endAdminSession() {
  const jar = await cookies();
  const token = jar.get(COOKIE)?.value;
  if (token) await db.adminSession.deleteMany({ where: { tokenHash: hashToken(token) } });
  jar.set(COOKIE, "", { path: "/admin", maxAge: 0 });
}

/** A fully signed-in administrator: password changed and two-factor passed. */
export async function requireAdmin(permission?: Permission) {
  const s = await currentSession();
  if (!s) redirect("/admin/login");
  if (!s.mfaPassed || s.admin.mustChangePassword) redirect("/admin/setup");
  if (permission && !can(s.admin.role, permission)) redirect("/admin?denied=1");
  return s.admin;
}

/** The secret to show during first-time two-factor setup. Null once two-factor is on. */
export async function pendingTotpSecret() {
  const s = await currentSession();
  if (!s || s.admin.totpEnabledAt) return null;
  if (s.admin.totpSecretEnc) return decrypt(s.admin.totpSecretEnc);
  const secret = newTotpSecret();
  await db.adminUser.update({ where: { id: s.adminId }, data: { totpSecretEnc: encrypt(secret) } });
  return secret;
}

import "server-only";
import { cache } from "react";
import { cookies } from "next/headers";
import { db } from "./db";
import { hashToken, newToken } from "./crypto";
import { secureCookies } from "./admin-auth";

const COOKIE = "yk_member";
const LIFETIME_MS = 14 * 86_400_000;

export async function startMemberSession(membershipId: string) {
  const token = newToken();
  const expiresAt = new Date(Date.now() + LIFETIME_MS);
  await db.memberSession.deleteMany({ where: { expiresAt: { lt: new Date() } } });
  await db.memberSession.create({ data: { tokenHash: hashToken(token), membershipId, expiresAt } });
  (await cookies()).set(COOKIE, token, { httpOnly: true, sameSite: "lax", secure: secureCookies(), path: "/", expires: expiresAt });
}

export const currentMember = cache(async () => {
  const token = (await cookies()).get(COOKIE)?.value;
  if (!token) return null;
  const s = await db.memberSession.findUnique({
    where: { tokenHash: hashToken(token) },
    include: { membership: { include: { person: true, dues: { orderBy: { paidOn: "desc" } } } } },
  });
  if (!s || s.expiresAt < new Date() || s.membership.status !== "VERIFIED") return null;
  return s.membership;
});

export async function endMemberSession() {
  const jar = await cookies();
  const token = jar.get(COOKIE)?.value;
  if (token) await db.memberSession.deleteMany({ where: { tokenHash: hashToken(token) } });
  jar.set(COOKIE, "", { path: "/", maxAge: 0 });
}

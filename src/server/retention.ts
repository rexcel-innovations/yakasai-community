import "server-only";
import { Prisma } from "@/generated/prisma/client";
import { GRACE_DAYS, KINDS, periodEn, RETENTION, type Kind } from "@/lib/retention";
import { audit } from "./audit";
import { db } from "./db";

const DAY = 86_400_000;

/** The date each record starts to count from. Academic sessions end in August. */
const SINCE: Record<Kind, Prisma.Sql> = {
  MEMBER: Prisma.sql`make_timestamptz(GREATEST(right(m."session", 4)::int, (m."details"->>'graduationYear')::int, (m."details"->>'completionYear')::int), 9, 1, 0, 0, 0, 'Africa/Lagos')`,
  UNVERIFIED: Prisma.sql`COALESCE(m."reviewedAt", m."submittedAt")`,
  MESSAGE: Prisma.sql`m."createdAt"`,
};
const FROM: Record<Kind, Prisma.Sql> = {
  MEMBER: Prisma.sql`"Membership" m WHERE m."status" = 'VERIFIED'`,
  UNVERIFIED: Prisma.sql`"Membership" m WHERE m."status" <> 'VERIFIED'`,
  MESSAGE: Prisma.sql`"Message" m WHERE m."handled"`,
};
const due = (kind: Kind, months: number, at: Date) => Prisma.sql`${FROM[kind]} AND ${SINCE[kind]} + make_interval(months => ${months}::int) <= ${at}`;

export async function countDue(kind: Kind, months: number, at = new Date()) {
  const [{ n }] = await db.$queryRaw<{ n: number }[]>`SELECT COUNT(*)::int AS n FROM ${due(kind, months, at)}`;
  return n;
}

/** Members whose record goes before `at`, so an officer can ask them to update it first. */
export const membersDue = (months: number, at: Date) =>
  db.$queryRaw<{ id: string; fullName: string; memberNo: string; goes: Date }[]>`
    SELECT d."id", p."fullName", d."memberNo", d."goes" FROM (
      SELECT m."id", m."personId", m."memberNo", ${SINCE.MEMBER} + make_interval(months => ${months}::int) AS "goes" FROM ${due("MEMBER", months, at)}
    ) d JOIN "Person" p ON p."id" = d."personId" ORDER BY d."goes", p."fullName" LIMIT 200`;

/** Null keeps the records for good. A changed period starts after the grace days. */
export async function setRule(kind: Kind, months: number | null, adminId: string) {
  return db.$transaction(async (tx) => {
    await tx.$executeRaw`SELECT pg_advisory_xact_lock(hashtext('retention'))`;
    const old = await tx.retentionRule.findUnique({ where: { kind } });
    if ((old?.months ?? null) === months) return false;
    if (months === null) await tx.retentionRule.delete({ where: { kind } });
    else {
      const data = { months, startsAt: new Date(Date.now() + GRACE_DAYS * DAY), setById: adminId, lastRunAt: null };
      await tx.retentionRule.upsert({ where: { kind }, create: { kind, ...data }, update: data });
    }
    await audit({ adminId, action: "retention.set", entityType: "RetentionRule", entityId: kind, detail: `${RETENTION[kind].title}: ${months === null ? "keep for good" : `delete after ${periodEn(months)}`}` }, tx);
    return true;
  });
}

async function clean(kind: Kind) {
  return db.$transaction(async (tx) => {
    // The same lock as setRule, so a period cannot change halfway, and two servers do not clean at once.
    await tx.$executeRaw`SELECT pg_advisory_xact_lock(hashtext('retention'))`;
    const now = new Date();
    const rule = await tx.retentionRule.findUnique({ where: { kind } });
    if (!rule || rule.startsAt > now) return 0;
    // Locked and checked together, so a record an officer verifies or a member updates right now is spared.
    const rows = await tx.$queryRaw<{ id: string }[]>`SELECT m."id" FROM ${due(kind, rule.months, now)} FOR UPDATE OF m`;
    const ids = rows.map((r) => r.id);
    if (ids.length && kind === "MESSAGE") await tx.$executeRaw`DELETE FROM "Message" WHERE "id" = ANY(${ids}::uuid[])`;
    else if (ids.length) await tx.$executeRaw`DELETE FROM "Person" WHERE "id" IN (SELECT "personId" FROM "Membership" WHERE "id" = ANY(${ids}::uuid[]))`;
    await tx.retentionRule.update({ where: { kind }, data: { lastRunAt: now } });
    if (ids.length) await audit({ action: "retention.delete", entityType: "RetentionRule", entityId: kind, detail: `${RETENTION[kind].title}: deleted ${ids.length} kept longer than ${periodEn(rule.months)}` }, tx);
    return ids.length;
  }, { timeout: 60_000 });
}

/** Deletes what is past its period. One kind failing does not stop the others. */
export async function cleanUp() {
  const deleted: Record<Kind, number> = { MEMBER: 0, UNVERIFIED: 0, MESSAGE: 0 };
  const problems: string[] = [];
  for (const kind of KINDS) {
    try {
      deleted[kind] = await clean(kind);
    } catch (e) {
      // The code says what went wrong without printing any personal data.
      const code = (e as { code?: unknown }).code;
      if (code === "P1001") {
        console.error("Old records were not checked: the database cannot be reached. Check that PostgreSQL is running and DATABASE_URL is correct. The next check is in six hours.");
        return deleted;
      }
      problems.push(`${kind} (${typeof code === "string" ? code : e instanceof Error ? e.name : "unknown"})`);
    }
  }
  if (problems.length) console.error(`Could not delete old records: ${problems.join(", ")}`);
  return deleted;
}

import "server-only";
import { audit } from "./audit";
import { db } from "./db";

export type JoinResult = "joined" | "full" | "closed";

/** Takes a place at an event. Locks the event, so the last place goes to one person only. */
export async function joinEvent(postId: string, membershipId: string): Promise<JoinResult> {
  return db.$transaction(async (tx) => {
    await tx.$queryRaw`SELECT 1 FROM "Post" WHERE "id" = ${postId}::uuid FOR UPDATE`;
    const post = await tx.post.findFirst({ where: { id: postId, kind: "EVENT", status: "PUBLISHED", registration: true, happensAt: { gt: new Date() } } });
    if (!post) return "closed";
    const mine = await tx.eventRegistration.findUnique({ where: { postId_membershipId: { postId, membershipId } } });
    if (mine && !mine.cancelledAt) return "joined";
    if (post.capacity !== null && (await tx.eventRegistration.count({ where: { postId, cancelledAt: null } })) >= post.capacity) return "full";
    await tx.eventRegistration.upsert({ where: { postId_membershipId: { postId, membershipId } }, create: { postId, membershipId }, update: { cancelledAt: null } });
    return "joined";
  });
}

export const leaveEvent = (postId: string, membershipId: string) =>
  db.eventRegistration.updateMany({ where: { postId, membershipId, cancelledAt: null, attendedAt: null }, data: { cancelledAt: new Date() } });

/** Marks a member present by member ID. Someone who did not register is added, because they came. */
export async function checkIn(postId: string, memberNo: string, adminId: string) {
  const m = await db.membership.findFirst({ where: { memberNo: memberNo.trim().toUpperCase(), status: "VERIFIED" }, include: { person: { select: { fullName: true } } } });
  if (!m) return null;
  const present = { attendedAt: new Date(), checkedById: adminId, cancelledAt: null };
  const before = await db.eventRegistration.findUnique({ where: { postId_membershipId: { postId, membershipId: m.id } } });
  if (!before?.attendedAt) {
    await db.eventRegistration.upsert({ where: { postId_membershipId: { postId, membershipId: m.id } }, create: { postId, membershipId: m.id, ...present }, update: present });
    await audit({ adminId, action: "event.checkin", entityType: "Post", entityId: postId, detail: `Marked ${m.memberNo} present` });
  }
  return { name: m.person.fullName, again: !!before?.attendedAt };
}

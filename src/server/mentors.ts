import "server-only";
import { rankMentors } from "@/lib/mentorship";
import { audit } from "./audit";
import { db } from "./db";

const active = { where: { status: "MATCHED" as const } };

export async function suggestMentors(request: { field: string; gender: string }) {
  const mentors = await db.mentor.findMany({ where: { status: "APPROVED" }, include: { _count: { select: { requests: active } } } });
  return rankMentors(mentors.map((m) => ({ ...m, active: m._count.requests })), request);
}

export async function matchRequest(requestId: string, mentorId: string, adminId: string) {
  return db.$transaction(async (tx) => {
    await tx.$queryRaw`SELECT 1 FROM "Mentor" WHERE "id" = ${mentorId}::uuid FOR UPDATE`;
    const mentor = await tx.mentor.findFirst({ where: { id: mentorId, status: "APPROVED" }, include: { _count: { select: { requests: active } } } });
    if (!mentor || mentor._count.requests >= mentor.capacity) return false;
    const r = await tx.mentorRequest.updateMany({ where: { id: requestId, status: "OPEN" }, data: { status: "MATCHED", mentorId, matchedById: adminId, matchedAt: new Date() } });
    if (r.count) await audit({ adminId, action: "mentor.match", entityType: "MentorRequest", entityId: requestId, detail: `Matched a member with mentor ${mentor.fullName}` }, tx);
    return r.count === 1;
  });
}

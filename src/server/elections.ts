import "server-only";
import type { Prisma } from "@/generated/prisma/client";
import type { ElectionStage } from "@/generated/prisma/enums";
import { audit } from "./audit";
import { db } from "./db";

const order = [{ sort: "asc" }, { officeEn: "asc" }, { name: "asc" }] satisfies Prisma.CandidateOrderByWithRelationInput[];

/** Once members can see the candidates, only the publisher may change them. */
export const candidatesLocked = (e: { status: string; stage: string }, publisher: boolean) => e.status === "PUBLISHED" && e.stage !== "NOTICE" && !publisher;

/** Why an election cannot go public at this stage, or null. */
export async function stageProblem(id: string | undefined, stage: ElectionStage, heldAt: Date) {
  if (stage === "NOTICE") return null;
  const candidates = id ? await db.candidate.findMany({ where: { electionId: id }, select: { elected: true } }) : [];
  if (!candidates.length) return "Add the candidates first.";
  if (stage === "RESULTS" && heldAt > new Date()) return "The election has not been held yet.";
  if (stage === "RESULTS" && !candidates.some((c) => c.elected)) return "Mark who was elected first.";
  return null;
}

export type CandidateChange = "saved" | "locked" | "missing";

/** Saves a candidate, or deletes one when `data` is null. Holds the election, so the list cannot change while it is being published. */
export async function changeCandidate(electionId: string, id: string | null, data: Omit<Prisma.CandidateUncheckedCreateInput, "electionId" | "id"> | null, admin: { id: string; publisher: boolean }): Promise<CandidateChange> {
  return db.$transaction(async (tx) => {
    await tx.$queryRaw`SELECT 1 FROM "Election" WHERE "id" = ${electionId}::uuid FOR UPDATE`;
    const election = await tx.election.findUnique({ where: { id: electionId } });
    const before = id ? await tx.candidate.findFirst({ where: { id, electionId } }) : null;
    if (!election || (id && !before) || (!id && !data)) return "missing";
    if (candidatesLocked(election, admin.publisher)) return "locked";
    if (!data) await tx.candidate.delete({ where: { id: id! } });
    else if (before) await tx.candidate.update({ where: { id: before.id }, data });
    else await tx.candidate.create({ data: { ...data, electionId } });
    const c = data ?? before!;
    const result = data ? `: ${data.votes ?? "no"} votes${data.elected ? ", elected" : ""}` : "";
    await audit({ adminId: admin.id, action: data ? "candidate.save" : "candidate.delete", entityType: "Election", entityId: electionId, detail: `${data ? "Saved" : "Deleted"} the candidate ${c.name} for ${c.officeEn}${result}` }, tx);
    return "saved";
  });
}

/** Published elections, newest first. Candidates and votes are left out until their stage. */
export async function getElections() {
  const rows = await db.election.findMany({ where: { status: "PUBLISHED" }, include: { candidates: { orderBy: order } }, orderBy: { heldAt: "desc" }, take: 20 });
  return rows.map((e) => {
    const counted = e.stage === "RESULTS";
    const candidates = e.stage === "NOTICE" ? [] : e.candidates.map((c) => ({ ...c, votes: counted ? c.votes : null, elected: counted && c.elected }));
    const offices = [...new Set(candidates.map((c) => c.officeEn))].map((office) => candidates.filter((c) => c.officeEn === office));
    return { ...e, candidates, offices };
  });
}

export const getCandidates = (electionId: string) => db.candidate.findMany({ where: { electionId }, orderBy: order });

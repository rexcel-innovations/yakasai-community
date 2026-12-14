import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { z } from "zod";
import { ContentInput } from "@/components/content-input";
import { ActionForm } from "@/components/form";
import { CANDIDATE_FIELDS } from "@/lib/content-types";
import { can } from "@/lib/permissions";
import { saveCandidate } from "@/server/actions/features";
import { requireAdmin } from "@/server/admin-auth";
import { db } from "@/server/db";
import { candidatesLocked } from "@/server/elections";

export const metadata: Metadata = { title: "Candidate" };

export default async function CandidateEdit({ params }: PageProps<"/admin/elections/[id]/[candidate]">) {
  const me = await requireAdmin("content.edit");
  const { id, candidate } = await params;
  const isId = (v: string) => z.uuid().safeParse(v).success;
  const election = isId(id) ? await db.election.findUnique({ where: { id } }) : null;
  if (!election || candidatesLocked(election, can(me.role, "elections.publish"))) notFound();
  const row = isId(candidate) ? await db.candidate.findFirst({ where: { id: candidate, electionId: id } }) : null;
  if (!row && candidate !== "new") notFound();
  return (
    <>
      <p><Link href={`/admin/content/elections/${id}`}>{election.titleEn}</Link></p>
      <h1>{row?.name ?? "New candidate"}</h1>
      <p>Write an office the same way for everyone standing for it, so they are listed together.</p>
      <ActionForm action={saveCandidate}>
        <input type="hidden" name="electionId" value={id} />
        <input type="hidden" name="id" value={row?.id ?? ""} />
        {CANDIDATE_FIELDS.map((f) => <ContentInput key={f.name} field={f} value={(row as Record<string, unknown> | null)?.[f.name]} />)}
        <div className="row">
          <button className="btn" name="intent" value="save">Save</button>
          {row && <button className="btn bad" name="intent" value="delete" data-confirm="Delete this candidate for good?">Delete</button>}
        </div>
      </ActionForm>
    </>
  );
}

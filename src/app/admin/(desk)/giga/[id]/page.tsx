import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { z } from "zod";
import { ActionForm, Choices, SelectField } from "@/components/form";
import { GIGA_LABELS, guessColumns, guessDateOrder } from "@/lib/giga";
import { confirmGiga, deleteGiga } from "@/server/actions/features";
import { requireAdmin } from "@/server/admin-auth";
import { db } from "@/server/db";

export const metadata: Metadata = { title: "Y-GIGA import" };

export default async function GigaImport({ params }: PageProps<"/admin/giga/[id]">) {
  await requireAdmin("giga.manage");
  const { id } = await params;
  const batch = z.uuid().safeParse(id).success ? await db.gigaBatch.findUnique({ where: { id } }) : null;
  if (!batch) notFound();
  const headers = batch.headers as string[];
  const rows = (batch.rows ?? []) as string[][];
  const guess = guessColumns(headers);
  const order = guessDateOrder(guess.dob < 0 ? [] : rows.map((r) => r[guess.dob]));
  const columns = headers.map((h, i): [string, string] => [String(i), h]);
  const optional: [string, string][] = [["-1", "The sheet does not have it"], ...columns];
  const children = batch.category === "PRIMARY_PUPIL" || batch.category === "SECONDARY_STUDENT";
  return (
    <>
      <p><Link href="/admin/giga">Y-GIGA register</Link></p>
      <h1>{batch.fileName}</h1>
      {batch.importedAt ? (
        <>
          <p className="msg ok">{batch.summary}</p>
          {batch.category === "SCHOOL" && <p>The schools were also added to <Link href="/admin/content/institutions">Places</Link> as drafts. Check each one before it goes public.</p>}
          <p><Link href={`/admin/giga?category=${batch.category}`}>See all {GIGA_LABELS[batch.category].toLowerCase()}</Link></p>
        </>
      ) : (
        <>
          <p>{GIGA_LABELS[batch.category]}, {rows.length} rows. Check the columns, then add the rows to the register. Every answer is kept, including the columns you do not choose here.</p>
          {children && <p className="note">This sheet lists children. Add it only if their parents or guardians agreed to YAKSA keeping the answers.</p>}
          <div className="scroll" tabIndex={0} role="region" aria-label="First rows of the sheet">
            <table>
              <thead><tr>{headers.map((h) => <th key={h}>{h}</th>)}</tr></thead>
              <tbody>{rows.slice(0, 5).map((r, i) => <tr key={i}>{headers.map((h, j) => <td key={h}>{r[j]}</td>)}</tr>)}</tbody>
            </table>
          </div>
          <ActionForm action={confirmGiga} submit={`Add ${rows.length} rows to the register`}>
            <input type="hidden" name="id" value={batch.id} />
            <SelectField name="name" label="Column with the name" options={columns} defaultValue={guess.name < 0 ? "" : String(guess.name)} required />
            <SelectField name="dob" label="Column with the date of birth" options={optional} defaultValue={String(guess.dob)} required />
            <Choices name="order" label="How are dates written?" options={[["DMY", "Day first: 31/12/2010"], ["MDY", "Month first: 12/31/2010"]]} chosen={[order]} required />
            <SelectField name="phone" label="Column with the phone number" options={optional} defaultValue={String(guess.phone)} required />
          </ActionForm>
        </>
      )}
      <ActionForm action={deleteGiga} submit="Delete this import" submitClass="btn bad" confirm="Delete this import and every record it added? This cannot be undone.">
        <input type="hidden" name="id" value={batch.id} />
      </ActionForm>
    </>
  );
}

import type { Metadata } from "next";
import Link from "next/link";
import { ActionForm, FileField, SelectField } from "@/components/form";
import type { GigaCategory } from "@/generated/prisma/enums";
import { GIGA_CATEGORIES, GIGA_LABELS } from "@/lib/giga";
import { formatDate } from "@/lib/i18n";
import { uploadGiga } from "@/server/actions/features";
import { requireAdmin } from "@/server/admin-auth";
import { db } from "@/server/db";

export const metadata: Metadata = { title: "Y-GIGA register" };
const PER_PAGE = 50;

export default async function Giga({ searchParams }: PageProps<"/admin/giga">) {
  await requireAdmin("giga.manage");
  const params = await searchParams;
  const q = typeof params.q === "string" ? params.q.trim().slice(0, 100) : "";
  const category = GIGA_CATEGORIES.find((c) => c === params.category);
  const page = Math.max(1, Math.min(10_000, Math.trunc(Number(params.page)) || 1));
  const where = { category, ...(q && { name: { contains: q, mode: "insensitive" as const } }) };
  const [counts, batches, records, total] = await Promise.all([
    db.gigaRecord.groupBy({ by: ["category"], _count: { _all: true } }),
    db.gigaBatch.findMany({ orderBy: { createdAt: "desc" }, take: 50, omit: { rows: true, headers: true }, include: { createdBy: { select: { fullName: true } } } }),
    db.gigaRecord.findMany({ where, orderBy: [{ name: "asc" }, { id: "asc" }], skip: (page - 1) * PER_PAGE, take: PER_PAGE, omit: { data: true } }),
    db.gigaRecord.count({ where }),
  ]);
  const count = (c: GigaCategory) => counts.find((r) => r.category === c)?._count._all ?? 0;
  const link = (p: number) => `/admin/giga?${new URLSearchParams({ q, category: category ?? "", page: String(p) })}`;
  const options = GIGA_CATEGORIES.map((c): [GigaCategory, string] => [c, GIGA_LABELS[c]]);
  return (
    <>
      <h1>Y-GIGA register</h1>
      <p>Answers collected with the Y-GIGA Google Forms. Nothing here is public.</p>
      <div className="split">
        <section>
          <h2 style={{ marginBottom: 16 }}>Import a sheet</h2>
          <p className="hint">Open the form&apos;s answers in Google Sheets. Choose File, Download, Comma-separated values. Then upload that file here. You check the columns before anything is added.</p>
          <ActionForm action={uploadGiga} submit="Upload and check">
            <SelectField name="category" label="What does the sheet list?" options={options} required />
            <FileField name="file" label="CSV file" accept=".csv,text/csv" maxMb={10} required />
          </ActionForm>
        </section>
        <section className="breakdown" style={{ gridTemplateColumns: "1fr" }}>
          <div>
            <h2>In the register</h2>
            <ul>{options.map(([c, label]) => <li key={c} style={{ gridTemplateColumns: "1fr 6ch" }}><span>{label}</span><b>{count(c)}</b></li>)}</ul>
          </div>
        </section>
      </div>
      {batches.length > 0 && (
        <section>
          <h2 style={{ marginBottom: 16 }}>Imports</h2>
          <div className="scroll">
            <table>
              <thead><tr><th>File</th><th>List</th><th>Result</th><th>Uploaded</th></tr></thead>
              <tbody>
                {batches.map((b) => (
                  <tr key={b.id}>
                    <td><Link href={`/admin/giga/${b.id}`}>{b.fileName}</Link></td>
                    <td>{GIGA_LABELS[b.category]}</td>
                    <td>{b.summary ?? <span className="tag wait">Columns not checked yet</span>}</td>
                    <td>{formatDate(b.createdAt, "en")}<br /><small>{b.createdBy.fullName}</small></td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>
      )}
      <section style={{ display: "grid", gap: 16 }}>
        <h2>Find a record</h2>
        <form className="filters" method="get">
          <div className="field"><label htmlFor="q">Name</label><input id="q" name="q" defaultValue={q} /></div>
          <div className="field">
            <label htmlFor="category">List</label>
            <select id="category" name="category" defaultValue={category ?? ""}>
              <option value="">All</option>
              {options.map(([v, l]) => <option key={v} value={v}>{l}</option>)}
            </select>
          </div>
          <button className="btn">Show</button>
        </form>
        <strong>{total === 1 ? "1 record" : `${total} records`}</strong>
        {records.length > 0 && (
          <div className="scroll">
            <table>
              <thead><tr><th>Name</th><th>List</th><th>Date of birth</th><th>Phone</th></tr></thead>
              <tbody>
                {records.map((r) => (
                  <tr key={r.id}>
                    <td><Link href={`/admin/giga/record/${r.id}`} prefetch={false}>{r.name}</Link></td>
                    <td>{GIGA_LABELS[r.category]}</td>
                    <td>{r.dateOfBirth && formatDate(r.dateOfBirth, "en", "UTC")}</td>
                    <td>{r.phone}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
        <div className="row">
          {page > 1 && <Link href={link(page - 1)}>Previous</Link>}
          {page * PER_PAGE < total && <Link href={link(page + 1)}>Next</Link>}
        </div>
      </section>
    </>
  );
}

import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { CONTENT_TYPES, isContentType } from "@/lib/content-types";
import { formatDate } from "@/lib/i18n";
import { PUBLISHERS, publishPermission } from "@/lib/permissions";
import { requireAdmin } from "@/server/admin-auth";
import { db } from "@/server/db";

export const metadata: Metadata = { title: "Content" };
type Row = Record<string, unknown> & { id: string; status: string; updatedAt: Date };

export default async function ContentList({ params }: PageProps<"/admin/content/[type]">) {
  await requireAdmin("content.edit");
  const { type: name } = await params;
  if (!isContentType(name)) notFound();
  const type = CONTENT_TYPES[name];
  const delegate = db[type.model] as unknown as { findMany(a: object): Promise<Row[]> };
  const rows = await delegate.findMany({ orderBy: { updatedAt: "desc" }, take: 500, ...(name === "photos" && { omit: { large: true, small: true } }) });
  const people = "consentDate" in (rows[0] ?? {});
  return (
    <>
      <div className="row" style={{ justifyContent: "space-between" }}>
        <h1>{type.label}</h1>
        {name === "photos" && <Link className="btn" href="/admin/gallery">Upload photos</Link>}
        {!type.fixed && <Link className="btn" href={`/admin/content/${name}/new`}>Add new</Link>}
      </div>
      {type.board && <p>Officers draft these. They are approved and published by {PUBLISHERS[publishPermission(type)]}.{name === "pages" && ` History and heritage is approved by ${PUBLISHERS["history.approve"]}.`}</p>}
      <div className="scroll">
        <table>
          <thead><tr><th>{people ? "Name" : "Title"}</th><th>Status</th>{people && <th>Consent</th>}<th>Last changed</th></tr></thead>
          <tbody>
            {rows.map((r) => (
              <tr key={r.id}>
                <td>
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  {name === "photos" && <img src={`/admin/media/${r.id}`} alt="" loading="lazy" width={96} style={{ display: "block", marginBottom: 8 }} />}
                  <Link href={`/admin/content/${name}/${r.id}`}>{String(r[type.title])}</Link>{typeof r.roleEn === "string" && <><br /><small>{r.roleEn}</small></>}</td>
                <td><span className={`tag ${r.status === "PUBLISHED" ? "good" : "wait"}`}>{r.status === "PUBLISHED" ? "Public" : "Draft"}</span></td>
                {people && <td>{r.consentDate ? formatDate(r.consentDate as Date, "en", "UTC") : "Not recorded"}</td>}
                <td>{formatDate(r.updatedAt, "en")}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      {rows.length === 0 && <p className="hint">Nothing here yet.</p>}
    </>
  );
}

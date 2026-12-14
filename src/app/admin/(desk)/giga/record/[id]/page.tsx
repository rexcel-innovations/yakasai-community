import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { z } from "zod";
import { GIGA_LABELS } from "@/lib/giga";
import { requireAdmin } from "@/server/admin-auth";
import { audit } from "@/server/audit";
import { db } from "@/server/db";

export const metadata: Metadata = { title: "Y-GIGA record" };

export default async function GigaRecord({ params }: PageProps<"/admin/giga/record/[id]">) {
  const me = await requireAdmin("giga.manage");
  const { id } = await params;
  const r = z.uuid().safeParse(id).success ? await db.gigaRecord.findUnique({ where: { id }, include: { batch: { select: { id: true, fileName: true } } } }) : null;
  if (!r) notFound();
  await audit({ adminId: me.id, action: "giga.view", entityType: "GigaRecord", entityId: id, detail: "Opened a Y-GIGA record" });
  return (
    <>
      <p><Link href={`/admin/giga?category=${r.category}`}>{GIGA_LABELS[r.category]}</Link></p>
      <h1>{r.name}</h1>
      <dl className="dl">{Object.entries(r.data as Record<string, string>).map(([k, v]) => <div key={k} style={{ display: "contents" }}><dt>{k}</dt><dd>{v}</dd></div>)}</dl>
      <p className="hint">From the sheet <Link href={`/admin/giga/${r.batch.id}`}>{r.batch.fileName}</Link></p>
    </>
  );
}

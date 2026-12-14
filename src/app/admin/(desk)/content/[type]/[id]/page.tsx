import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { z } from "zod";
import { CandidateList } from "@/components/candidate-list";
import { ContentInput } from "@/components/content-input";
import { ActionForm, type Option } from "@/components/form";
import { CoordinatePicker } from "@/components/map-editors";
import { CONTENT_TYPES, isContentType, type Field } from "@/lib/content-types";
import { can, PUBLISHERS, publishPermission } from "@/lib/permissions";
import { saveContent } from "@/server/actions/admin";
import { requireAdmin } from "@/server/admin-auth";
import { db } from "@/server/db";

export const metadata: Metadata = { title: "Edit" };
type Row = Record<string, unknown> & { id: string; status: string };

/** Photos that can illustrate an item. Video covers are left out. */
async function photoOptions(): Promise<Option[]> {
  const photos = await db.galleryPhoto.findMany({ where: { videoUrl: null }, select: { id: true, captionEn: true, status: true }, orderBy: { createdAt: "desc" } });
  return photos.map((p) => [p.id, p.status === "PUBLISHED" ? p.captionEn : `${p.captionEn} (not approved yet)`]);
}

export default async function ContentEdit({ params, searchParams }: PageProps<"/admin/content/[type]/[id]">) {
  const me = await requireAdmin("content.edit");
  const { type: name, id } = await params;
  if (!isContentType(name)) notFound();
  const type = CONTENT_TYPES[name];
  const isNew = id === "new";
  if (isNew ? type.fixed : !z.uuid().safeParse(id).success) notFound();
  const delegate = db[type.model] as unknown as { findUnique(a: object): Promise<Row | null> };
  const row = isNew ? null : await delegate.findUnique({ where: { id }, ...(name === "photos" && { omit: { large: true, small: true } }) });
  if (!isNew && !row) notFound();
  const permission = publishPermission(type, row?.slug);
  const publisher = can(me.role, permission);
  const live = row?.status === "PUBLISHED";
  const locked = live && !publisher;
  const fields: Field[] = type.fields;
  const photos = fields.some((f) => f.kind === "photo") ? await photoOptions() : [];
  return (
    <>
      <p><Link href={`/admin/content/${name}`}>{type.label}</Link></p>
      <div className="row">
        <h1>{row ? String(row[type.title]) : `New ${type.one}`}</h1>
        {row && <span className={`tag ${live ? "good" : "wait"}`}>{live ? "Public" : "Draft"}</span>}
      </div>
      {(await searchParams).saved && <p className="msg ok">Saved.</p>}
      {typeof row?.editorNotes === "string" && row.editorNotes && <div className="note">{row.editorNotes}</div>}
      {locked && <p className="msg">This is public. Only {PUBLISHERS[permission]} can change it.</p>}
      {permission === "history.approve" && <p className="note">This page belongs to {PUBLISHERS[permission]}. Only they approve it.</p>}
      {/* eslint-disable-next-line @next/next/no-img-element */}
      {name === "photos" && <img src={`/admin/media/${id}`} alt="" style={{ maxWidth: 360, width: "100%" }} />}
      <ActionForm action={saveContent}>
        <input type="hidden" name="type" value={name} />
        <input type="hidden" name="id" value={row?.id ?? ""} />
        {fields.map((f) => {
          if (f.name === "longitude") return null;
          if (f.name === "latitude") return <CoordinatePicker key="at" lat={(row?.latitude as number) ?? null} lng={(row?.longitude as number) ?? null} />;
          return <ContentInput key={f.name} field={f} value={row?.[f.name]} photos={photos} />;
        })}
        {!locked && (
          <div className="row">
            <button className="btn line" name="intent" value="save">{live ? "Save changes" : "Save draft"}</button>
            {publisher && !live && <button className="btn" name="intent" value="publish">{type.board ? "Approve and publish" : "Publish"}</button>}
            {publisher && live && <button className="btn bad" name="intent" value="unpublish">Take off the public site</button>}
            {row && !live && name !== "pages" && <button className="btn bad" name="intent" value="delete" data-confirm="Delete this for good?">Delete</button>}
          </div>
        )}
      </ActionForm>
      {name === "elections" && row && <CandidateList electionId={row.id} role={me.role} />}
    </>
  );
}

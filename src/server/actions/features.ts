"use server";
import { refresh } from "next/cache";
import { redirect } from "next/navigation";
import { z } from "zod";
import type { GigaCategory } from "@/generated/prisma/enums";
import type { ActionState } from "@/lib/action-state";
import { CANDIDATE_FIELDS, parseContent } from "@/lib/content-types";
import { GIGA_CATEGORIES } from "@/lib/giga";
import { can, PUBLISHERS } from "@/lib/permissions";
import { requireAdmin } from "../admin-auth";
import { audit } from "../audit";
import { db } from "../db";
import { changeCandidate } from "../elections";
import { checkIn } from "../events";
import { importBatch, MAX_ROWS, readCsv } from "../giga";
import { matchRequest } from "../mentors";
import { galleryImage } from "../photos";

const str = (form: FormData, k: string) => String(form.get(k) ?? "").trim();
const isUuid = (v: string) => z.uuid().safeParse(v).success;

// ---------- Y-GIGA ----------

export async function uploadGiga(_: ActionState, form: FormData): Promise<ActionState> {
  const me = await requireAdmin("giga.manage");
  const category = str(form, "category") as GigaCategory;
  const file = form.get("file");
  if (!GIGA_CATEGORIES.includes(category)) return { errors: { category: "required" }, message: "Choose what the sheet lists." };
  if (!(file instanceof File) || file.size === 0) return { errors: { file: "required" }, message: "Choose the CSV file." };
  if (file.size > 10_000_000) return { message: "That file is over 10 MB. Split the sheet and import the parts." };
  const text = await file.text();
  if (text.includes("\0")) return { message: "That is not a CSV file. In Google Sheets choose File, Download, Comma-separated values." };
  const { headers, rows } = readCsv(text);
  if (headers.length < 2 || rows.length === 0) return { message: "No rows were found. The first row must hold the column headings." };
  if (rows.length > MAX_ROWS) return { message: `That sheet has ${rows.length} rows. Import at most ${MAX_ROWS} at a time.` };
  const batch = await db.gigaBatch.create({ data: { category, fileName: file.name.slice(0, 200), headers, rows, createdById: me.id } });
  redirect(`/admin/giga/${batch.id}`);
}

export async function confirmGiga(_: ActionState, form: FormData): Promise<ActionState> {
  const me = await requireAdmin("giga.manage");
  const id = str(form, "id");
  const column = z.coerce.number().int().min(-1).max(500);
  const columns = z.object({ name: column.min(0), dob: column, phone: column }).safeParse({ name: str(form, "name") || "-1", dob: str(form, "dob") || "-1", phone: str(form, "phone") || "-1" });
  if (!isUuid(id) || !columns.success) return { errors: { name: "required" }, message: "Choose the column that holds the name." };
  const summary = await importBatch(id, me.id, columns.data, str(form, "order") === "MDY" ? "MDY" : "DMY");
  if (!summary) return { message: "This sheet was already imported." };
  redirect(`/admin/giga/${id}`);
}

export async function deleteGiga(_: ActionState, form: FormData): Promise<ActionState> {
  const me = await requireAdmin("giga.manage");
  const id = str(form, "id");
  const batch = isUuid(id) ? await db.gigaBatch.findUnique({ where: { id }, include: { _count: { select: { records: true } } }, omit: { rows: true } }) : null;
  if (!batch) return { message: "This import no longer exists." };
  await db.$transaction(async (tx) => {
    await tx.gigaBatch.delete({ where: { id } });
    await audit({ adminId: me.id, action: "giga.delete", entityType: "GigaBatch", entityId: id, detail: `Deleted the import ${batch.fileName} and its ${batch._count.records} records` }, tx);
  });
  redirect("/admin/giga");
}

// ---------- Gallery ----------

export async function uploadPhotos(_: ActionState, form: FormData): Promise<ActionState> {
  const me = await requireAdmin("content.edit");
  const files = form.getAll("files").filter((f): f is File => f instanceof File && f.size > 0);
  if (!files.length) return { errors: { files: "required" }, message: "Choose at least one photo." };
  if (files.length > 12) return { message: "Upload at most 12 photos at a time, 20 MB in total." };
  const failed: string[] = [];
  for (const file of files) {
    const image = await galleryImage(file);
    if (!image) {
      failed.push(file.name);
      continue;
    }
    const caption = file.name.replace(/\.\w+$/, "").slice(0, 300);
    const p = await db.galleryPhoto.create({ data: { ...image, captionEn: caption, captionHa: caption }, select: { id: true } });
    await audit({ adminId: me.id, action: "photo.upload", entityType: "galleryPhoto", entityId: p.id, detail: `Uploaded the photo ${file.name}` });
  }
  if (failed.length) return { message: `Could not read: ${failed.join(", ")}. Use JPG, PNG or WebP under 12 MB. The others were uploaded.` };
  redirect("/admin/content/photos");
}

// ---------- Events ----------

export async function markPresent(_: ActionState, form: FormData): Promise<ActionState> {
  const me = await requireAdmin("events.manage");
  const postId = str(form, "postId");
  if (!isUuid(postId) || !(await db.post.count({ where: { id: postId, kind: "EVENT" } }))) return { message: "Event not found." };
  const r = await checkIn(postId, str(form, "memberNo"), me.id);
  if (!r) return { errors: { memberNo: "No verified member has that ID." }, message: "Not found." };
  refresh();
  return { ok: true, message: r.again ? `${r.name} was already marked present.` : `${r.name} is marked present.` };
}

// ---------- Elections ----------

export async function saveCandidate(_: ActionState, form: FormData): Promise<ActionState> {
  const me = await requireAdmin("content.edit");
  const [electionId, id] = [str(form, "electionId"), str(form, "id")];
  if (!isUuid(electionId) || (id && !isUuid(id))) return { message: "Candidate not found." };
  const remove = form.get("intent") === "delete";
  const { data, errors } = parseContent(CANDIDATE_FIELDS, form);
  if (!remove && Object.keys(errors).length) return { errors, message: "Some fields need attention." };
  const r = await changeCandidate(electionId, id || null, remove ? null : (data as Parameters<typeof changeCandidate>[2]), { id: me.id, publisher: can(me.role, "elections.publish") });
  if (r === "locked") return { message: `Members can see this list. Only ${PUBLISHERS["elections.publish"]} can change it.` };
  if (r === "missing") return { message: "This candidate no longer exists." };
  redirect(`/admin/content/elections/${electionId}`);
}

// ---------- Mentorship ----------

export async function setMentor(_: ActionState, form: FormData): Promise<ActionState> {
  const me = await requireAdmin("mentors.manage");
  const id = str(form, "id");
  const status = form.get("intent") === "approve" ? "APPROVED" : "PAUSED";
  if (!isUuid(id)) return { message: "Mentor not found." };
  if (status === "APPROVED" && form.get("checked") !== "on") return { errors: { checked: "consent" }, message: "Check who they are first." };
  const r = await db.mentor.updateMany({ where: { id }, data: { status } });
  if (r.count) await audit({ adminId: me.id, action: `mentor.${status.toLowerCase()}`, entityType: "Mentor", entityId: id, detail: status === "APPROVED" ? "Checked and approved a mentor" : "Paused a mentor" });
  refresh();
  return { ok: true, message: status === "APPROVED" ? "Approved." : "Paused. No new students will be matched." };
}

/** Adds a postgraduate member who ticked "willing to mentor" on the registration form. */
export async function addMemberMentor(_: ActionState, form: FormData): Promise<ActionState> {
  const me = await requireAdmin("mentors.manage");
  const id = str(form, "id");
  const field = z.string().min(1).max(40).safeParse(str(form, "field"));
  const m = isUuid(id) ? await db.membership.findFirst({ where: { id, status: "VERIFIED", level: "POSTGRADUATE", mentor: null }, include: { person: true } }) : null;
  if (!m?.person.phone) return { message: "This member cannot be added." };
  if (!field.success) return { errors: { field: "required" }, message: "Choose a field." };
  await db.mentor.create({
    data: {
      membershipId: id, fullName: m.person.fullName, gender: m.person.gender, phone: m.person.phone, email: m.person.email, field: field.data,
      occupation: `${m.className}, ${m.school}`.slice(0, 160), consentAt: m.submittedAt, status: "APPROVED",
    },
  });
  await audit({ adminId: me.id, action: "mentor.add", entityType: "Membership", entityId: id, detail: `Added ${m.memberNo} as a mentor` });
  refresh();
  return { ok: true, message: "Added as a mentor." };
}

export async function matchMentor(_: ActionState, form: FormData): Promise<ActionState> {
  const me = await requireAdmin("mentors.manage");
  const [id, mentorId] = [str(form, "id"), str(form, "mentorId")];
  if (!isUuid(id) || !isUuid(mentorId)) return { errors: { mentorId: "required" }, message: "Choose a mentor." };
  if (!(await matchRequest(id, mentorId, me.id))) return { message: "That mentor is full, or the request was already matched. Reload the page." };
  refresh();
  return { ok: true, message: "Matched." };
}

export async function closeRequest(_: ActionState, form: FormData): Promise<ActionState> {
  const me = await requireAdmin("mentors.manage");
  const id = str(form, "id");
  const r = isUuid(id) ? await db.mentorRequest.updateMany({ where: { id, status: { not: "CLOSED" } }, data: { status: "CLOSED" } }) : { count: 0 };
  if (r.count) await audit({ adminId: me.id, action: "mentor.close", entityType: "MentorRequest", entityId: id, detail: "Closed a mentorship" });
  refresh();
  return { ok: r.count > 0, message: r.count ? "Closed." : "Already closed." };
}

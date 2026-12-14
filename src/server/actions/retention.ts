"use server";
import { refresh } from "next/cache";
import type { ActionState } from "@/lib/action-state";
import { GRACE_DAYS, KINDS, RETENTION, type Kind } from "@/lib/retention";
import { requireAdmin } from "../admin-auth";
import { setRule } from "../retention";

export async function saveRetention(_: ActionState, form: FormData): Promise<ActionState> {
  const me = await requireAdmin("retention.manage");
  const kind = form.get("kind") as Kind;
  if (!KINDS.includes(kind)) return { message: "Reload this page and try again." };
  const value = form.get("months");
  const months = value === "keep" ? null : Number(value);
  if (months !== null && !RETENTION[kind].months.includes(months)) return { errors: { months: "required" }, message: "Choose a period." };
  const changed = await setRule(kind, months, me.id);
  refresh();
  if (!changed) return { ok: true, message: "Nothing changed." };
  return { ok: true, message: months === null ? "Saved. These are kept for good." : `Saved. Nothing is deleted for the next ${GRACE_DAYS} days.` };
}

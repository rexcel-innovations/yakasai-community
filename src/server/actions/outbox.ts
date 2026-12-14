"use server";
import { refresh } from "next/cache";
import { redirect } from "next/navigation";
import { after } from "next/server";
import { parsePhoneNumberFromString } from "libphonenumber-js";
import { z } from "zod";
import type { ActionState } from "@/lib/action-state";
import { BODY_MAX, CHANNEL_LABELS, CHANNELS, smsProblems } from "@/lib/messages";
import { requireAdmin } from "../admin-auth";
import { audit } from "../audit";
import { db } from "../db";
import { audienceFilter } from "../member-filter";
import { cancelWaiting, drain, queueBroadcast, recipients, retryFailed } from "../outbox";
import { ready, send } from "../providers";
import { allow } from "../rate-limit";

const schema = z.object({
  id: z.uuid(),
  channel: z.enum(CHANNELS),
  audience: z.string().max(1000),
  subject: z.string().trim().max(120).optional(),
  body: z.string().transform((v) => v.replace(/\r\n?/g, "\n").trim()),
  testTo: z.string().trim().max(254).optional(),
});

export async function sendBroadcast(_: ActionState, form: FormData): Promise<ActionState> {
  const me = await requireAdmin("messages.send");
  const p = schema.safeParse(Object.fromEntries(form));
  if (!p.success) return { message: "Reload this page and try again." };
  const { id, channel, subject, body, testTo } = p.data;
  const errors: Record<string, string> = {};
  if (!body) errors.body = "required";
  else if (body.length > BODY_MAX[channel]) errors.body = `Keep it under ${BODY_MAX[channel]} characters.`;
  else if (channel === "SMS" && smsProblems(body).length) errors.body = `An SMS cannot carry: ${smsProblems(body).slice(0, 10).join(" ")}`;
  if (channel === "EMAIL" && !subject) errors.subject = "required";
  const mail = { subject: channel === "EMAIL" ? subject! : null, body };
  if (!ready(channel)) return { message: `${CHANNEL_LABELS[channel]} is not set up yet.` };

  if (form.get("intent") === "test") {
    const phone = channel === "EMAIL" ? null : parsePhoneNumberFromString(testTo ?? "", "NG");
    const to = channel === "EMAIL" ? z.email().safeParse(testTo).data : phone?.isValid() ? phone.number : undefined;
    if (!to) errors.testTo = channel === "EMAIL" ? "email" : "phone";
    if (Object.keys(errors).length) return { errors, message: "Some fields need attention." };
    if (!(await allow(`testmsg:${me.id}`, 20, 3600))) return { message: "That is 20 tests in an hour. Wait a while." };
    const r = await send(channel, { to: to!, ...mail });
    await audit({ adminId: me.id, action: "message.test", detail: `Sent a test by ${CHANNEL_LABELS[channel]}: ${r.status}` });
    return r.status === "sent" ? { ok: true, message: "Test sent. Check that it arrived before sending to everyone." } : { message: `The test was not sent. ${r.error}` };
  }

  if (Object.keys(errors).length) return { errors, message: "Some fields need attention." };
  const { where, label } = audienceFilter(Object.fromEntries(new URLSearchParams(p.data.audience)));
  const to = (await recipients(where))[channel];
  if (!to.size) return { message: "Nobody in this group can be reached this way." };
  // The officer agreed to a number, so do not send to a different one.
  if (form.get(`count-${channel}`) !== String(to.size)) return { message: `This group has changed and now has ${to.size} contacts. Reload the page to check it. Copy your text first.` };
  await queueBroadcast({ id, channel, audience: label, ...mail, adminId: me.id }, to);
  after(drain);
  redirect(`/admin/outbox/${id}`);
}

export async function continueSending(_: ActionState, form: FormData): Promise<ActionState> {
  const me = await requireAdmin("messages.send");
  const id = String(form.get("id") ?? "");
  const intent = form.get("intent");
  const broadcast = z.uuid().safeParse(id).success ? await db.broadcast.findUnique({ where: { id }, select: { id: true } }) : null;
  if (broadcast && intent === "cancel") {
    const { count } = await cancelWaiting(id);
    await audit({ adminId: me.id, action: "message.cancel", entityType: "Broadcast", entityId: id, detail: `Cancelled ${count} waiting messages` });
    refresh();
    return { ok: true, message: `${count} cancelled.` };
  }
  if (broadcast && intent === "retry") {
    const { count } = await retryFailed(id);
    await audit({ adminId: me.id, action: "message.retry", entityType: "Broadcast", entityId: id, detail: `Tried ${count} messages again` });
  }
  after(drain);
  refresh();
  return { ok: true, message: "Sending. Reload the page to see progress." };
}

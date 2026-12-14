import "server-only";
import { Prisma } from "@/generated/prisma/client";
import { tr, type Lang } from "@/lib/i18n";
import { addressFor, CHANNEL_LABELS, CHANNELS, smsText, type Channel } from "@/lib/messages";
import { lagosToday } from "@/lib/study";
import { audit } from "./audit";
import { hashToken } from "./crypto";
import { db } from "./db";
import { ready, send } from "./providers";
import { allow } from "./rate-limit";

const AT_ONCE = 5;
const MAX_FAILS = 10;
const CONTACT = { dateOfBirth: true, phone: true, email: true, guardianPhone: true, guardianEmail: true } as const;

/** One entry per phone or address, so a parent of three gets one message. Only verified members who accept messages. */
export async function recipients(where: Prisma.MembershipWhereInput) {
  const members = await db.membership.findMany({
    where: { AND: [where, { status: "VERIFIED", messagesOff: false }] },
    select: { id: true, level: true, person: { select: CONTACT } },
    orderBy: { submittedAt: "asc" },
  });
  const today = lagosToday();
  const on = (channel: Channel) => {
    const found = new Map<string, string>();
    for (const m of members) {
      const address = addressFor(channel, m.level, m.person, today);
      const key = channel === "EMAIL" ? address?.toLowerCase() : address;
      if (key && !found.has(key)) found.set(key, m.id);
    }
    return found;
  };
  return { members: members.length, SMS: on("SMS"), WHATSAPP: on("WHATSAPP"), EMAIL: on("EMAIL") };
}

type NewBroadcast = { id: string; channel: Channel; audience: string; subject: string | null; body: string; adminId: string };

/** Queues the message. The id comes from the form, so pressing Send twice queues it once. */
export async function queueBroadcast({ id, channel, audience, subject, body, adminId }: NewBroadcast, to: Map<string, string>) {
  return db.$transaction(async (tx) => {
    const { count } = await tx.broadcast.createMany({ data: { id, channel, audience, subject, body, createdById: adminId }, skipDuplicates: true });
    if (!count) return false;
    await tx.delivery.createMany({ data: [...to].map(([address, membershipId]) => ({ broadcastId: id, membershipId, channel, address })) });
    await audit({ adminId, action: "message.send", entityType: "Broadcast", entityId: id, detail: `${CHANNEL_LABELS[channel]} to ${to.size} contacts (${audience})` }, tx);
    return true;
  });
}

// No apostrophes: one would cut an SMS from 160 characters to 70, and triple the price.
type Notice = "received" | "verified";

const NOTICES: Record<Notice, (m: { reference: string; memberNo: string | null }, lang: Lang) => string> = {
  received: (m, lang) =>
    tr(lang)(
      `YAKSA has received the registration. Reference: ${m.reference}. An officer will check the details. Keep this number to check the result.`,
      `YAKSA ta karɓi rajistar. Lambar bincike: ${m.reference}. Za a tantance bayanan. Ajiye wannan lamba domin duba sakamako.`,
    ),
  // The activation code is handed over in person. A text message can be read by whoever holds the phone.
  verified: (m, lang) =>
    tr(lang)(
      `YAKSA has verified the registration. Member ID: ${m.memberNo}. Collect the activation code from the YAKSA officer to open the account.`,
      `YAKSA ta tantance rajistar. Lambar memba: ${m.memberNo}. Karɓi lambar buɗe asusu a wurin YAKSA.`,
    ),
};

/** Queues an automatic notice by SMS, or by email if SMS is off or there is no phone. Never blocks what triggered it. */
export async function notify(kind: Notice, where: { id: string } | { reference: string }) {
  try {
    if (!CHANNELS.some(ready)) return;
    const m = await db.membership.findUnique({ where, select: { id: true, level: true, lang: true, reference: true, memberNo: true, person: { select: CONTACT } } });
    if (!m) return;
    for (const channel of ["SMS", "EMAIL"] as const) {
      const address = ready(channel) && addressFor(channel, m.level, m.person, lagosToday());
      if (!address) continue;
      // Before anyone is verified, a foreign number is more likely someone running up the bill.
      if (kind === "received" && channel === "SMS" && !address.startsWith("+234")) continue;
      // Anyone can type any number into the form, so limit what one number can be sent, and the total bill.
      if (!(await allow(`notice:${hashToken(address).slice(0, 24)}`, 6, 86_400)) || !(await allow("notices", 500, 86_400))) return;
      const lang = m.lang === "ha" ? "ha" : "en";
      const body = NOTICES[kind](m, lang);
      await db.delivery.create({
        data: { membershipId: m.id, channel, address, subject: channel === "EMAIL" ? tr(lang)("YAKSA membership", "Zama memban YAKSA") : null, body: channel === "SMS" ? smsText(body) : body },
      });
      return;
    }
  } catch (e) {
    console.error("Could not queue a notice", e instanceof Error ? e.name : "");
  }
}

/**
 * Sends everything waiting. Safe to run twice at once: each message is claimed before it is sent.
 * If the provider has a problem, the rest stay waiting and an officer continues from the outbox.
 */
export async function drain() {
  // A server that stopped halfway may or may not have sent these.
  await db.delivery.updateMany({
    where: { status: "SENDING", updatedAt: { lt: new Date(Date.now() - 10 * 60_000) } },
    data: { status: "UNKNOWN", error: "The server stopped while sending this." },
  });
  // Old news should not go out late, for example after restoring a backup.
  await db.delivery.updateMany({ where: { status: "QUEUED", queuedAt: { lt: new Date(Date.now() - 86_400_000) } }, data: { status: "FAILED", error: "Not sent within a day." } });

  let fails = 0;
  const skip: Channel[] = [];
  for (;;) {
    const open = CHANNELS.filter((c) => ready(c) && !skip.includes(c));
    if (!open.length) return;
    const claimed = await db.$queryRaw<{ id: string }[]>`
      UPDATE "Delivery" SET "status" = 'SENDING', "error" = NULL, "updatedAt" = now() WHERE "id" IN (
        SELECT "id" FROM "Delivery" WHERE "status" = 'QUEUED' AND "channel"::text IN (${Prisma.join(open)})
        ORDER BY "queuedAt", "id" LIMIT ${AT_ONCE} FOR UPDATE SKIP LOCKED
      ) RETURNING "id"`;
    if (!claimed.length) return;
    const rows = await db.delivery.findMany({ where: { id: { in: claimed.map((c) => c.id) } }, include: { broadcast: true } });
    const results = await Promise.all(
      rows.map(async (d) => {
        const r = await send(d.channel, { to: d.address, subject: d.broadcast?.subject ?? d.subject, body: d.broadcast?.body ?? d.body ?? "" });
        // An account problem is not this person's fault, so the message goes back to waiting.
        const status = r.status === "sent" ? "SENT" : r.status === "unknown" ? "UNKNOWN" : r.stop ? "QUEUED" : "FAILED";
        await db.delivery.update({ where: { id: d.id }, data: { status, error: r.status === "sent" ? null : r.error } });
        return { channel: d.channel, sent: r.status === "sent", stop: r.status !== "sent" && r.stop };
      }),
    );
    for (const r of results) {
      fails = r.sent ? 0 : fails + 1;
      if (r.stop) skip.push(r.channel);
    }
    // Many in a row points to a problem we did not recognise. Stop before it uses up the list.
    if (fails >= MAX_FAILS) return;
  }
}

/** Puts back the ones that certainly were not sent. */
export const retryFailed = (broadcastId: string) =>
  db.delivery.updateMany({ where: { broadcastId, status: "FAILED", membership: { messagesOff: false } }, data: { status: "QUEUED", error: null, queuedAt: new Date() } });

/** Drops what has not gone out yet. */
export const cancelWaiting = (broadcastId: string) =>
  db.delivery.updateMany({ where: { broadcastId, status: "QUEUED" }, data: { status: "FAILED", error: "Cancelled by an officer." } });

import { randomUUID } from "node:crypto";
import type { Metadata } from "next";
import Link from "next/link";
import { ActionForm } from "@/components/form";
import { MessageForm } from "@/components/message-form";
import { formatDate, formatTime } from "@/lib/i18n";
import { CHANNEL_LABELS, CHANNELS, quietHours } from "@/lib/messages";
import { CLASSES, LEVEL_LABELS, LEVELS } from "@/lib/study";
import { continueSending } from "@/server/actions/outbox";
import { requireAdmin } from "@/server/admin-auth";
import { db } from "@/server/db";
import { audienceFilter, toQuery } from "@/server/member-filter";
import { recipients } from "@/server/outbox";
import { ready, smsRoute } from "@/server/providers";

export const metadata: Metadata = { title: "Send messages" };

export default async function Outbox({ searchParams }: PageProps<"/admin/outbox">) {
  await requireAdmin("messages.send");
  const { where, values, label } = audienceFilter(await searchParams);
  const channels = CHANNELS.filter(ready);
  const [group, sent, waiting, notices] = await Promise.all([
    recipients(where),
    db.broadcast.findMany({ orderBy: { createdAt: "desc" }, take: 50, include: { createdBy: { select: { fullName: true } }, _count: { select: { deliveries: { where: { status: "SENT" } } } } } }),
    db.delivery.findMany({ where: { status: "QUEUED", error: { not: null } }, distinct: ["channel"], select: { channel: true, error: true } }),
    db.delivery.groupBy({ by: ["status"], where: { broadcastId: null, queuedAt: { gt: new Date(Date.now() - 30 * 86_400_000) } }, _count: { _all: true } }),
  ]);
  const count = (...s: string[]) => notices.filter((n) => s.includes(n.status)).reduce((t, n) => t + n._count._all, 0);
  const select = (name: "level" | "className" | "ward" | "gender", text: string, options: [string, string][]) => (
    <div className="field">
      <label htmlFor={name}>{text}</label>
      <select id={name} name={name} defaultValue={values[name] ?? ""}>
        <option value="">All</option>
        {options.map(([v, l]) => <option key={v} value={v}>{l}</option>)}
      </select>
    </div>
  );
  return (
    <>
      <h1>Send messages</h1>
      {waiting.length > 0 && (
        <div className="note">
          {waiting.map((w) => <p key={w.channel}>{CHANNEL_LABELS[w.channel]} messages are waiting. The reason given: {w.error}</p>)}
          <ActionForm action={continueSending} submit="Continue sending" submitClass="btn line small" />
        </div>
      )}
      <section>
        <h2>Who gets it</h2>
        <p className="hint">Verified members only. For school pupils and anyone under 18 it goes to the parent or guardian. A phone or address shared by several members gets one message.</p>
        <form className="filters" method="get">
          {select("level", "Level", LEVELS.map((l) => [l, LEVEL_LABELS[l][0]]))}
          {select("className", "Class", LEVELS.flatMap((l) => CLASSES[l].map((c): [string, string] => [c, c])))}
          {select("ward", "Ward", [["A", "Yakasai A"], ["B", "Yakasai B"]])}
          {select("gender", "Gender", [["FEMALE", "Female"], ["MALE", "Male"]])}
          <div className="field"><label htmlFor="school">School</label><input id="school" name="school" defaultValue={values.school} /></div>
          <button className="btn line">Choose this group</button>
        </form>
        <p style={{ marginTop: 16 }}><strong>{label}:</strong> {group.members} {group.members === 1 ? "member" : "members"}. {CHANNELS.filter((c) => c !== "WHATSAPP").map((c) => `${group[c].size} by ${c === "SMS" ? "phone" : "email"}`).join(", ")}.</p>
      </section>
      <section>
        <h2 style={{ marginBottom: 16 }}>The message</h2>
        {channels.length > 0 ? (
          <MessageForm
            key={toQuery(values)}
            id={randomUUID()}
            audience={toQuery(values)}
            label={label}
            counts={{ SMS: group.SMS.size, WHATSAPP: group.WHATSAPP.size, EMAIL: group.EMAIL.size }}
            channels={channels}
            quiet={smsRoute() === "generic" && quietHours(new Date())}
          />
        ) : (
          <p className="note">Sending is not set up yet. SMS and WhatsApp need a Termii account, and email needs a mail account. Rexcel Innovations adds the settings on the server.</p>
        )}
      </section>
      <section>
        <h2 style={{ marginBottom: 16 }}>Sent to groups</h2>
        {sent.length === 0 ? <p className="hint">Nothing yet.</p> : (
          <div className="scroll">
            <table>
              <thead><tr><th>Message</th><th>Group</th><th>By</th><th>When</th><th className="num">Sent</th></tr></thead>
              <tbody>
                {sent.map((b) => (
                  <tr key={b.id}>
                    <td><Link href={`/admin/outbox/${b.id}`} prefetch={false}>{(b.subject ?? b.body).slice(0, 70)}</Link><br /><small>{CHANNEL_LABELS[b.channel]}</small></td>
                    <td>{b.audience}</td>
                    <td>{b.createdBy.fullName}</td>
                    <td>{formatDate(b.createdAt, "en")}, {formatTime(b.createdAt)}</td>
                    <td className="num">{b._count.deliveries}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>
      <section>
        <h2>Automatic notices</h2>
        <p>Once SMS or email is set up, people get a notice when a registration arrives and when it is verified. Activation codes are never sent. In the last 30 days: {count("SENT")} sent, {count("FAILED", "UNKNOWN")} with a problem, {count("QUEUED", "SENDING")} waiting.</p>
      </section>
    </>
  );
}

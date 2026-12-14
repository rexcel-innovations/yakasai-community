import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { z } from "zod";
import { ActionForm } from "@/components/form";
import { formatDate, formatTime } from "@/lib/i18n";
import { CHANNEL_LABELS } from "@/lib/messages";
import { continueSending } from "@/server/actions/outbox";
import { requireAdmin } from "@/server/admin-auth";
import { db } from "@/server/db";

export const metadata: Metadata = { title: "Message" };

export default async function Sent({ params }: PageProps<"/admin/outbox/[id]">) {
  await requireAdmin("messages.send");
  const { id } = await params;
  if (!z.uuid().safeParse(id).success) notFound();
  const b = await db.broadcast.findUnique({ where: { id }, include: { createdBy: { select: { fullName: true } } } });
  if (!b) notFound();
  const [totals, problems] = await Promise.all([
    db.delivery.groupBy({ by: ["status"], where: { broadcastId: id }, _count: { _all: true } }),
    db.delivery.findMany({ where: { broadcastId: id, status: { in: ["FAILED", "UNKNOWN"] } }, orderBy: { id: "asc" }, take: 200, include: { membership: { select: { id: true, person: { select: { fullName: true } } } } } }),
  ]);
  const n = (s: string) => totals.find((t) => t.status === s)?._count._all ?? 0;
  const waiting = n("QUEUED") + n("SENDING");
  return (
    <>
      <p><Link href="/admin/outbox">All messages</Link></p>
      <h1>{b.subject ?? `${CHANNEL_LABELS[b.channel]} message`}</h1>
      <p className="when">{CHANNEL_LABELS[b.channel]} to {b.audience} · {b.createdBy.fullName} · {formatDate(b.createdAt, "en")}, {formatTime(b.createdAt)}</p>
      <ul className="facts">
        <li><b>{n("SENT")}</b><span>sent</span></li>
        <li><b>{waiting}</b><span>waiting</span></li>
        <li><b>{n("FAILED")}</b><span>not sent</span></li>
        <li><b>{n("UNKNOWN")}</b><span>not certain</span></li>
      </ul>
      <p className="hint">&quot;Sent&quot; means the provider accepted it. To see whether each phone received it, look in the provider&apos;s own dashboard. &quot;Not certain&quot; messages may have arrived, so they are never sent again.</p>
      {(waiting > 0 || n("FAILED") > 0) && (
        <ActionForm action={continueSending}>
          <input type="hidden" name="id" value={id} />
          <div className="row">
            {waiting > 0 && <button className="btn" name="intent" value="continue">Continue sending</button>}
            {waiting > 0 && <button className="btn bad" name="intent" value="cancel" data-confirm="Cancel the messages that have not gone out yet?">Cancel the rest</button>}
            {n("FAILED") > 0 && <button className="btn line" name="intent" value="retry">Try the {n("FAILED")} not sent again</button>}
          </div>
        </ActionForm>
      )}
      <section>
        <h2 style={{ marginBottom: 12 }}>Text</h2>
        <p style={{ whiteSpace: "pre-line", overflowWrap: "anywhere" }}>{b.body}</p>
      </section>
      {problems.length > 0 && (
        <section>
          <h2 style={{ marginBottom: 12 }}>Problems</h2>
          <div className="scroll">
            <table>
              <thead><tr><th>Member</th><th>Result</th><th>Reason</th></tr></thead>
              <tbody>
                {problems.map((d) => (
                  <tr key={d.id}>
                    <td><Link href={`/admin/members/${d.membership.id}`} prefetch={false}>{d.membership.person.fullName}</Link></td>
                    <td><span className={`tag ${d.status === "FAILED" ? "bad" : "wait"}`}>{d.status === "FAILED" ? "Not sent" : "Not certain"}</span></td>
                    <td>{d.error}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>
      )}
    </>
  );
}

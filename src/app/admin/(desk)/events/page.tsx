import type { Metadata } from "next";
import Link from "next/link";
import { formatDate, formatTime } from "@/lib/i18n";
import { requireAdmin } from "@/server/admin-auth";
import { db } from "@/server/db";

export const metadata: Metadata = { title: "Event registration" };

export default async function Events() {
  await requireAdmin("events.manage");
  const events = await db.post.findMany({
    where: { kind: "EVENT", registration: true },
    orderBy: { happensAt: "desc" },
    take: 100,
    include: { _count: { select: { registrations: { where: { cancelledAt: null } } } } },
  });
  return (
    <>
      <h1>Event registration</h1>
      <p>To open registration, edit the event under <Link href="/admin/content/posts">News and events</Link> and tick &quot;let YAKSA members register for it&quot;.</p>
      {events.length > 0 && (
        <div className="scroll">
          <table>
            <thead><tr><th>Event</th><th>When</th><th className="num">Registered</th><th className="num">Places</th></tr></thead>
            <tbody>
              {events.map((e) => (
                <tr key={e.id}>
                  <td><Link href={`/admin/events/${e.id}`}>{e.titleEn}</Link>{e.status === "DRAFT" && <> <span className="tag wait">Draft</span></>}</td>
                  <td>{e.happensAt && `${formatDate(e.happensAt, "en")}, ${formatTime(e.happensAt)}`}</td>
                  <td className="num">{e._count.registrations}</td>
                  <td className="num">{e.capacity ?? "No limit"}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </>
  );
}

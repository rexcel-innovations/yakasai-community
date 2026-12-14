import type { Metadata } from "next";
import { formatDate, formatTime } from "@/lib/i18n";
import { requireAdmin } from "@/server/admin-auth";
import { db } from "@/server/db";

export const metadata: Metadata = { title: "Activity log" };

export default async function Audit() {
  await requireAdmin("audit.view");
  const events = await db.auditEvent.findMany({ orderBy: { id: "desc" }, take: 300, include: { admin: { select: { fullName: true } } } });
  return (
    <>
      <h1>Activity log</h1>
      <p>The latest 300 actions. Entries cannot be changed or deleted.</p>
      <div className="scroll">
        <table>
          <thead><tr><th>When</th><th>Who</th><th>What</th></tr></thead>
          <tbody>{events.map((e) => <tr key={String(e.id)}><td>{formatDate(e.at, "en")}, {formatTime(e.at)}</td><td>{e.admin?.fullName ?? "System"}</td><td>{e.detail}</td></tr>)}</tbody>
        </table>
      </div>
    </>
  );
}

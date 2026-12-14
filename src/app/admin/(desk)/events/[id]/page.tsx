import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { z } from "zod";
import { ActionForm, TextField } from "@/components/form";
import { PrintButton } from "@/components/print-button";
import { formatDate, formatTime } from "@/lib/i18n";
import { markPresent } from "@/server/actions/features";
import { requireAdmin } from "@/server/admin-auth";
import { db } from "@/server/db";

export const metadata: Metadata = { title: "Attendance" };

export default async function Attendance({ params }: PageProps<"/admin/events/[id]">) {
  await requireAdmin("events.manage");
  const { id } = await params;
  const event = z.uuid().safeParse(id).success ? await db.post.findFirst({ where: { id, kind: "EVENT" } }) : null;
  if (!event) notFound();
  const list = await db.eventRegistration.findMany({
    where: { postId: id, cancelledAt: null },
    include: { membership: { select: { memberNo: true, className: true, person: { select: { fullName: true } } } } },
    orderBy: { membership: { person: { fullName: "asc" } } },
  });
  const present = list.filter((r) => r.attendedAt).length;
  return (
    <>
      <p><Link href="/admin/events">Event registration</Link></p>
      <h1>{event.titleEn}</h1>
      <p>{event.happensAt && `${formatDate(event.happensAt, "en")}, ${formatTime(event.happensAt)}`}{event.location && `, ${event.location}`}</p>
      <ul className="facts" style={{ justifyContent: "start" }}>
        <li><b>{list.length}{event.capacity !== null && `/${event.capacity}`}</b><span>registered</span></li>
        <li><b>{present}</b><span>present</span></li>
      </ul>
      <div className="no-print">
        <ActionForm action={markPresent} submit="Mark present">
          <input type="hidden" name="postId" value={id} />
          <TextField name="memberNo" label="Member ID" hint="It is on the member card. People who did not register are added to the list." autoCapitalize="characters" autoComplete="off" maxLength={40} required />
        </ActionForm>
      </div>
      {list.length > 0 && (
        <>
          <div className="no-print"><PrintButton label="Print the list" /></div>
          <div className="scroll">
            <table>
              <thead><tr><th>Name</th><th>Member ID</th><th>Class</th><th>Present</th></tr></thead>
              <tbody>
                {list.map((r) => (
                  <tr key={r.id}>
                    <td>{r.membership.person.fullName}</td>
                    <td>{r.membership.memberNo}</td>
                    <td>{r.membership.className}</td>
                    <td>{r.attendedAt ? <span className="tag good">{formatTime(r.attendedAt)}</span> : ""}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </>
      )}
    </>
  );
}

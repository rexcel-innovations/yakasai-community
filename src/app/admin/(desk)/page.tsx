import Link from "next/link";
import { GIGA_LABELS } from "@/lib/giga";
import { can } from "@/lib/permissions";
import { LEVEL_LABELS, type Level } from "@/lib/study";
import { requireAdmin } from "@/server/admin-auth";
import { db } from "@/server/db";

function Breakdown({ title, rows }: { title: string; rows: [label: string, n: number][] }) {
  const max = Math.max(1, ...rows.map(([, n]) => n));
  return (
    <section>
      <h2>{title}</h2>
      <ul>{rows.map(([label, n]) => <li key={label}><span>{label}</span><i style={{ width: `${(n / max) * 100}%` }} /><b>{n}</b></li>)}</ul>
      {rows.length === 0 && <p className="hint">No verified members yet.</p>}
    </section>
  );
}

export default async function Dashboard({ searchParams }: PageProps<"/admin">) {
  const me = await requireAdmin();
  const denied = (await searchParams).denied;
  const verified = { status: "VERIFIED" as const };
  const [waiting, total, byLevel, wardA, wardB, women, men, bySchool, byCourse, drafts, people, messages, giga, asks, offers] = await Promise.all([
    db.membership.count({ where: { status: "PENDING" } }),
    db.membership.count({ where: verified }),
    db.membership.groupBy({ by: ["level"], where: verified, _count: { level: true }, orderBy: { level: "asc" } }),
    db.membership.count({ where: { ...verified, person: { ward: "A" } } }),
    db.membership.count({ where: { ...verified, person: { ward: "B" } } }),
    db.membership.count({ where: { ...verified, person: { gender: "FEMALE" } } }),
    db.membership.count({ where: { ...verified, person: { gender: "MALE" } } }),
    db.membership.groupBy({ by: ["school"], where: verified, _count: { school: true }, orderBy: { _count: { school: "desc" } }, take: 10 }),
    db.$queryRaw<{ course: string; n: number }[]>`
      SELECT COALESCE("details"->>'course', "details"->>'field') AS course, COUNT(*)::int AS n FROM "Membership"
      WHERE "status" = 'VERIFIED' AND "level" IN ('TERTIARY', 'POSTGRADUATE') GROUP BY 1 ORDER BY 2 DESC, 1 LIMIT 10`,
    db.page.count({ where: { status: "DRAFT" } }),
    db.profile.count({ where: { consentDate: null } }),
    db.message.count({ where: { handled: false } }),
    db.gigaRecord.groupBy({ by: ["category"], _count: { _all: true }, orderBy: { category: "asc" } }),
    db.mentorRequest.count({ where: { status: "OPEN" } }),
    db.mentor.count({ where: { status: "PENDING" } }),
  ]);
  return (
    <>
      <h1>Dashboard</h1>
      {denied && <p className="msg">Your role does not open that page.</p>}
      <ul className="facts">
        <li>{can(me.role, "members.view") ? <Link href="/admin/members?status=PENDING"><b>{waiting}</b><span>waiting for verification</span></Link> : <><b>{waiting}</b><span>waiting for verification</span></>}</li>
        <li><b>{total}</b><span>verified members</span></li>
        {can(me.role, "content.edit") && <li><Link href="/admin/content/pages"><b>{drafts}</b><span>pages not yet approved</span></Link></li>}
        {can(me.role, "content.edit") && <li><Link href="/admin/content/profiles"><b>{people}</b><span>people without recorded consent</span></Link></li>}
        {can(me.role, "mentors.manage") && <li><Link href="/admin/mentors"><b>{asks + offers}</b><span>mentor requests and offers</span></Link></li>}
        {can(me.role, "messages.view") && <li><Link href="/admin/messages"><b>{messages}</b><span>messages to answer</span></Link></li>}
      </ul>
      <div className="breakdown">
        <Breakdown title="Members by level" rows={byLevel.map((r) => [LEVEL_LABELS[r.level as Level][0], r._count.level])} />
        <Breakdown title="By ward" rows={total ? [["Yakasai A", wardA], ["Yakasai B", wardB]] : []} />
        <Breakdown title="By gender" rows={total ? [["Female", women], ["Male", men]] : []} />
        <Breakdown title="Largest schools" rows={bySchool.map((r) => [r.school, r._count.school])} />
        <Breakdown title="Courses of study" rows={byCourse.map((r) => [r.course, r.n])} />
        {giga.length > 0 && <Breakdown title="Y-GIGA register" rows={giga.map((r) => [GIGA_LABELS[r.category], r._count._all])} />}
      </div>
    </>
  );
}

import type { Metadata } from "next";
import Link from "next/link";
import { formatDate } from "@/lib/i18n";
import { can } from "@/lib/permissions";
import { CLASSES, LEVEL_LABELS, LEVELS } from "@/lib/study";
import { requireAdmin } from "@/server/admin-auth";
import { db } from "@/server/db";
import { memberFilter, STATUS, toQuery } from "@/server/member-filter";

export const metadata: Metadata = { title: "Members" };
const PER_PAGE = 50;

export default async function Members({ searchParams }: PageProps<"/admin/members">) {
  const me = await requireAdmin("members.view");
  const params = await searchParams;
  const { where, values } = memberFilter(params);
  const page = Math.max(1, Math.min(10_000, Math.trunc(Number(params.page)) || 1));
  const [rows, total] = await Promise.all([
    db.membership.findMany({ where, include: { person: true }, orderBy: { submittedAt: values.status === "PENDING" ? "asc" : "desc" }, skip: (page - 1) * PER_PAGE, take: PER_PAGE }),
    db.membership.count({ where }),
  ]);
  const select = (name: "status" | "level" | "className" | "ward" | "gender", label: string, options: [string, string][]) => (
    <div className="field">
      <label htmlFor={name}>{label}</label>
      <select id={name} name={name} defaultValue={values[name] ?? ""}>
        <option value="">All</option>
        {options.map(([v, l]) => <option key={v} value={v}>{l}</option>)}
      </select>
    </div>
  );
  return (
    <>
      <h1>Members</h1>
      <form className="filters" method="get">
        <div className="field"><label htmlFor="q">Name, ID or reference</label><input id="q" name="q" defaultValue={values.q} /></div>
        {select("status", "Status", Object.entries(STATUS).map(([k, [l]]) => [k, l]))}
        {select("level", "Level", LEVELS.map((l) => [l, LEVEL_LABELS[l][0]]))}
        {select("className", "Class", LEVELS.flatMap((l) => CLASSES[l].map((c): [string, string] => [c, c])))}
        {select("ward", "Ward", [["A", "Yakasai A"], ["B", "Yakasai B"]])}
        {select("gender", "Gender", [["FEMALE", "Female"], ["MALE", "Male"]])}
        <div className="field"><label htmlFor="school">School</label><input id="school" name="school" defaultValue={values.school} /></div>
        <button className="btn">Show</button>
      </form>
      <div className="row" style={{ justifyContent: "space-between" }}>
        <strong>{total === 1 ? "1 record" : `${total} records`}</strong>
        {can(me.role, "messages.send") && total > 0 && !values.q && <Link className="btn line small" href={`/admin/outbox?${toQuery({ ...values, status: undefined })}`}>Message this group</Link>}
        {can(me.role, "members.export") && total > 0 && <a className="btn line small" href={`/admin/members/export?${toQuery(values)}`}>Export this list (CSV)</a>}
      </div>
      <div className="scroll">
        <table>
          <thead><tr><th>Name</th><th>Status</th><th>Level and class</th><th>School</th><th>Ward</th><th>Sent</th></tr></thead>
          <tbody>
            {rows.map((m) => (
              <tr key={m.id}>
                <td><Link href={`/admin/members/${m.id}`} prefetch={false}>{m.person.fullName}</Link><br /><small>{m.memberNo ?? m.reference}</small></td>
                <td><span className={`tag ${STATUS[m.status][1]}`}>{STATUS[m.status][0]}</span></td>
                <td>{LEVEL_LABELS[m.level][0]}, {m.className}</td>
                <td>{m.school}</td>
                <td>{m.person.ward}</td>
                <td>{formatDate(m.submittedAt, "en")}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <div className="row">
        {page > 1 && <Link href={`/admin/members?${toQuery({ ...values, page: String(page - 1) })}`}>Previous</Link>}
        {page * PER_PAGE < total && <Link href={`/admin/members?${toQuery({ ...values, page: String(page + 1) })}`}>Next</Link>}
      </div>
    </>
  );
}

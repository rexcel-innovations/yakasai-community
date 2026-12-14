import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { z } from "zod";
import { ActionForm, CheckField, TextArea, TextField } from "@/components/form";
import { GIGA_LABELS } from "@/lib/giga";
import { formatDate, naira } from "@/lib/i18n";
import { can } from "@/lib/permissions";
import { ageOn, currentSession, lagosToday, LEVEL_LABELS } from "@/lib/study";
import { recordDues, reissueCode, rejectMember, setMemberMessages, verifyMember } from "@/server/actions/admin";
import { requireAdmin } from "@/server/admin-auth";
import { audit } from "@/server/audit";
import { db } from "@/server/db";
import { STATUS } from "@/server/member-filter";

export const metadata: Metadata = { title: "Member" };

const DETAIL_LABELS: Record<string, string> = {
  islamiyya: "Islamiyya",
  stream: "Stream",
  exams: "Exams planned",
  institutionType: "Institution type",
  course: "Course",
  matricNumber: "Matric number",
  graduationYear: "Expected graduation",
  field: "Field",
  completionYear: "Expected completion",
  mentor: "Willing to mentor",
};
const show = (v: unknown) => (Array.isArray(v) ? v.join(", ") || "None" : v === true ? "Yes" : v === false ? "No" : String(v));

export default async function Member({ params }: PageProps<"/admin/members/[id]">) {
  const me = await requireAdmin("members.view");
  const { id } = await params;
  if (!z.uuid().safeParse(id).success) notFound();
  const m = await db.membership.findUnique({
    where: { id },
    include: { person: { include: { photo: { select: { personId: true } } } }, reviewedBy: { select: { fullName: true } }, dues: { orderBy: { paidOn: "desc" } } },
  });
  if (!m) notFound();
  const p = m.person;
  await audit({ adminId: me.id, action: "member.view", entityType: "Membership", entityId: id, detail: `Opened the record of ${m.memberNo ?? m.reference}` });
  const twins = await db.membership.findMany({
    where: { id: { not: id }, person: { fullName: { equals: p.fullName, mode: "insensitive" }, dateOfBirth: p.dateOfBirth } },
    select: { id: true, reference: true, memberNo: true },
  });
  const phones = [p.phone, p.guardianPhone].filter((v) => v !== null);
  const register = can(me.role, "giga.manage")
    ? await db.gigaRecord.findMany({ where: { OR: [{ name: { equals: p.fullName, mode: "insensitive" } }, { phone: { in: phones } }] }, omit: { data: true }, take: 10 })
    : [];
  const today = lagosToday();
  const rows: [string, string | null | undefined][] = [
    ["Reference", m.reference],
    ["Member ID", m.memberNo],
    ["Date of birth", `${formatDate(p.dateOfBirth, "en", "UTC")} (age ${ageOn(p.dateOfBirth.toISOString().slice(0, 10), today)})`],
    ["Gender", p.gender === "MALE" ? "Male" : "Female"],
    ["Home", [p.houseNumber, p.street, p.subArea, `Yakasai ${p.ward}`].filter(Boolean).join(", ")],
    ["Family house", p.compound],
    ["Born in Yakasai", p.bornInYakasai ? "Yes, as declared on the form" : "No"],
    ["Guardian", p.guardianName && `${p.guardianName} (${p.guardianRelationship})`],
    ["Guardian contact", [p.guardianPhone, p.guardianEmail].filter(Boolean).join(", ")],
    ["Contact", [p.phone, p.email].filter(Boolean).join(", ")],
    ["Level", `${LEVEL_LABELS[m.level][0]}, ${m.className}`],
    ["School", m.school],
    ...Object.entries(m.details as Record<string, unknown>).map(([k, v]): [string, string] => [DETAIL_LABELS[k] ?? k, show(v)]),
    ["Skills", m.skills],
    ["Support needed", m.supportNeeded],
    ["Volunteer", m.volunteer ? "Yes" : null],
    ["Session", m.session],
    ["Data consent", formatDate(p.dataConsentAt, "en")],
    ["Guardian consent", p.guardianConsentAt && formatDate(p.guardianConsentAt, "en")],
    ["Checked by", m.reviewedBy && m.reviewedAt && `${m.reviewedBy.fullName}, ${formatDate(m.reviewedAt, "en")}`],
    ["Reason", m.reviewNote],
  ];
  const reviewer = can(me.role, "members.review");
  return (
    <>
      <p><Link href="/admin/members">All members</Link></p>
      <div className="row"><h1>{p.fullName}</h1><span className={`tag ${STATUS[m.status][1]}`}>{STATUS[m.status][0]}</span></div>
      {twins.length > 0 && (
        <p className="note">Possible duplicate. Same name and date of birth: {twins.map((d) => <Link key={d.id} href={`/admin/members/${d.id}`}> {d.memberNo ?? d.reference}</Link>)}</p>
      )}
      {register.length > 0 && (
        <section>
          <h2>In the Y-GIGA register</h2>
          <p className="hint">Same name, or same phone as the student or guardian. It may be a relative, so compare before relying on it.</p>
          <ul>{register.map((r) => <li key={r.id}><Link href={`/admin/giga/record/${r.id}`} prefetch={false}>{r.name}</Link>, {GIGA_LABELS[r.category].toLowerCase()}{r.dateOfBirth && `, born ${formatDate(r.dateOfBirth, "en", "UTC")}`}</li>)}</ul>
        </section>
      )}
      <div className="split">
        <div>
          {/* eslint-disable-next-line @next/next/no-img-element */}
          {p.photo && <img src={`/admin/photo/${p.id}`} alt={`Photo of ${p.fullName}`} style={{ maxWidth: 180, borderRadius: 6, marginBottom: 18 }} />}
          <dl className="dl">{rows.filter(([, v]) => v).map(([k, v]) => <div key={k} style={{ display: "contents" }}><dt>{k}</dt><dd>{v}</dd></div>)}</dl>
        </div>
        <div style={{ display: "grid", gap: 36 }}>
          {reviewer && m.status !== "VERIFIED" && (
            <section>
              <h2>Review</h2>
              <ActionForm action={verifyMember} submit="Mark as verified">
                <input type="hidden" name="id" value={m.id} />
                <CheckField name="born" label="I confirmed offline that this student was born in Yakasai." required />
                <CheckField name="lives" label="I confirmed offline that this student lives in Yakasai." required />
              </ActionForm>
            </section>
          )}
          {reviewer && m.status === "PENDING" && (
            <section>
              <h2>Could not verify</h2>
              <ActionForm action={rejectMember} submit="Mark as not verified" submitClass="btn bad">
                <input type="hidden" name="id" value={m.id} />
                <TextArea name="note" label="Reason (officers only)" maxLength={500} required />
              </ActionForm>
            </section>
          )}
          {reviewer && m.status === "VERIFIED" && (
            <section>
              <h2>Lost code or password</h2>
              <ActionForm action={reissueCode} submit="Issue a new activation code" submitClass="btn line" confirm="This cancels the member's current password. Continue?">
                <input type="hidden" name="id" value={m.id} />
              </ActionForm>
            </section>
          )}
          {reviewer && m.status === "VERIFIED" && (
            <section>
              <h2>Group messages</h2>
              <p>{m.messagesOff ? "Stopped. Messages to groups leave this member out." : "On. This member, or the guardian, gets messages sent to groups."}</p>
              <ActionForm action={setMemberMessages}>
                <input type="hidden" name="id" value={m.id} />
                <div><button className="btn line" name="intent" value={m.messagesOff ? "start" : "stop"}>{m.messagesOff ? "Restart messages" : "Stop messages"}</button></div>
              </ActionForm>
            </section>
          )}
          {m.status === "VERIFIED" && (
            <section>
              <h2>Union dues</h2>
              <ul>{m.dues.map((d) => <li key={d.id}>{d.session}: {naira(d.amountNaira)}, receipt {d.receiptNo}, {formatDate(d.paidOn, "en", "UTC")}</li>)}</ul>
              {m.dues.length === 0 && <p className="hint">No payments recorded.</p>}
              {can(me.role, "dues.record") && (
                <ActionForm action={recordDues} submit="Record payment">
                  <input type="hidden" name="id" value={m.id} />
                  <div className="two">
                    <TextField name="session" label="Session" defaultValue={currentSession(today)} required />
                    <TextField name="amount" label="Amount (naira)" inputMode="numeric" required />
                    <TextField name="receiptNo" label="Receipt number" maxLength={40} required />
                    <TextField name="paidOn" label="Date paid" type="date" max={today} defaultValue={today} required />
                  </div>
                </ActionForm>
              )}
            </section>
          )}
        </div>
      </div>
    </>
  );
}

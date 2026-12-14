import type { Metadata } from "next";
import { ActionForm, CheckField, SelectField } from "@/components/form";
import { formatDate } from "@/lib/i18n";
import { fieldLabel, FIELDS } from "@/lib/mentorship";
import { ageOn, lagosToday } from "@/lib/study";
import { addMemberMentor, closeRequest, matchMentor, setMentor } from "@/server/actions/features";
import { requireAdmin } from "@/server/admin-auth";
import { db } from "@/server/db";
import { suggestMentors } from "@/server/mentors";

export const metadata: Metadata = { title: "Mentorship" };
const gender = (g: string) => (g === "MALE" ? "Male" : "Female");
const student = { include: { person: true } } as const;

export default async function Mentors() {
  await requireAdmin("mentors.manage");
  const [mentors, open, matched, willing] = await Promise.all([
    db.mentor.findMany({ orderBy: { createdAt: "desc" }, include: { _count: { select: { requests: { where: { status: "MATCHED" } } } } } }),
    db.mentorRequest.findMany({ where: { status: "OPEN" }, orderBy: { createdAt: "asc" }, take: 100, include: { membership: student } }),
    db.mentorRequest.findMany({ where: { status: "MATCHED" }, orderBy: { matchedAt: "desc" }, take: 200, include: { membership: student, mentor: { select: { fullName: true, phone: true } } } }),
    db.membership.findMany({ where: { status: "VERIFIED", level: "POSTGRADUATE", mentor: null, details: { path: ["mentor"], equals: true }, person: { phone: { not: null } } }, include: { person: true } }),
  ]);
  const suggestions = await Promise.all(open.map((r) => suggestMentors({ field: r.field, gender: r.membership.person.gender })));
  const today = lagosToday();
  const contact = (p: { dateOfBirth: Date; phone: string | null; guardianName: string | null; guardianPhone: string | null }) => {
    const age = ageOn(p.dateOfBirth.toISOString().slice(0, 10), today);
    return age < 18 ? `Age ${age}. Arrange everything through the guardian: ${p.guardianName ?? "not recorded"}, ${p.guardianPhone ?? "no phone"}` : `Age ${age}. ${p.phone ?? "No phone"}`;
  };
  const waiting = mentors.filter((m) => m.status === "PENDING");
  const known = mentors.filter((m) => m.status !== "PENDING");
  return (
    <>
      <h1>Mentorship</h1>
      <section>
        <h2 style={{ marginBottom: 16 }}>Students waiting for a mentor</h2>
        {open.length === 0 && <p className="hint">No one is waiting.</p>}
        <ul className="list">
          {open.map((r, i) => (
            <li key={r.id}>
              <h3>{r.membership.person.fullName}</h3>
              <p>{fieldLabel(r.field)}. {r.membership.className}, {r.membership.school}. {gender(r.membership.person.gender)}.</p>
              <p>{r.goal}</p>
              <p className="hint">{contact(r.membership.person)}</p>
              {suggestions[i].length ? (
                <ActionForm action={matchMentor} submit="Match">
                  <input type="hidden" name="id" value={r.id} />
                  <SelectField
                    name="mentorId"
                    label="Mentor, best match first"
                    options={suggestions[i].map((m) => [m.id, `${m.fullName}: ${fieldLabel(m.field)}, ${gender(m.gender).toLowerCase()}, ${m.active} of ${m.capacity} students`])}
                    defaultValue={suggestions[i][0].id}
                    required
                  />
                </ActionForm>
              ) : <p className="hint">No approved mentor has room.</p>}
              <ActionForm action={closeRequest} submit="Close the request" submitClass="btn line small" confirm="Close this request without a mentor?"><input type="hidden" name="id" value={r.id} /></ActionForm>
            </li>
          ))}
        </ul>
      </section>
      <section>
        <h2 style={{ marginBottom: 16 }}>People offering to mentor</h2>
        {waiting.length + willing.length === 0 && <p className="hint">No new offers.</p>}
        <ul className="list">
          {waiting.map((m) => (
            <li key={m.id}>
              <h3>{m.fullName}</h3>
              <p>{m.occupation}. {fieldLabel(m.field)}. {gender(m.gender)}. Up to {m.capacity} students.</p>
              {m.about && <p>{m.about}</p>}
              <p className="hint">{[m.phone, m.email].filter(Boolean).join(", ")}</p>
              <ActionForm action={setMentor}>
                <input type="hidden" name="id" value={m.id} />
                <CheckField name="checked" label="I spoke to them, and someone we trust in the community knows them." />
                <div className="row">
                  <button className="btn small" name="intent" value="approve">Approve</button>
                  <button className="btn bad small" name="intent" value="pause">Not now</button>
                </div>
              </ActionForm>
            </li>
          ))}
          {willing.map((m) => (
            <li key={m.id}>
              <h3>{m.person.fullName}</h3>
              <p>Verified YAKSA member. {m.className}, {m.school}: {String((m.details as Record<string, unknown>).field ?? "")}</p>
              <ActionForm action={addMemberMentor} submit="Add as a mentor" submitClass="btn small">
                <input type="hidden" name="id" value={m.id} />
                <SelectField name="field" label="Field" options={FIELDS.map(([v, en]) => [v, en])} required />
              </ActionForm>
            </li>
          ))}
        </ul>
      </section>
      {matched.length > 0 && (
        <section>
          <h2 style={{ marginBottom: 16 }}>Matched</h2>
          <div className="scroll">
            <table>
              <thead><tr><th>Student</th><th>Mentor</th><th>Field</th><th>Since</th><th>End</th></tr></thead>
              <tbody>
                {matched.map((r) => (
                  <tr key={r.id}>
                    <td>{r.membership.person.fullName}<br /><small>{contact(r.membership.person)}</small></td>
                    <td>{r.mentor?.fullName}<br /><small>{r.mentor?.phone}</small></td>
                    <td>{fieldLabel(r.field)}</td>
                    <td>{r.matchedAt && formatDate(r.matchedAt, "en")}</td>
                    <td><ActionForm action={closeRequest} submit="End" submitClass="btn line small" confirm="End this mentorship?"><input type="hidden" name="id" value={r.id} /></ActionForm></td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>
      )}
      {known.length > 0 && (
        <section>
          <h2 style={{ marginBottom: 16 }}>Mentors</h2>
          <div className="scroll">
            <table>
              <thead><tr><th>Name</th><th>Field</th><th className="num">Students</th><th>Status</th><th>Change</th></tr></thead>
              <tbody>
                {known.map((m) => {
                  const on = m.status === "APPROVED";
                  return (
                    <tr key={m.id}>
                      <td>{m.fullName}<br /><small>{m.occupation}, {m.phone}</small></td>
                      <td>{fieldLabel(m.field)}</td>
                      <td className="num">{m._count.requests}/{m.capacity}</td>
                      <td><span className={`tag ${on ? "good" : "wait"}`}>{on ? "Approved" : "Paused"}</span></td>
                      <td>
                        <ActionForm action={setMentor}>
                          <input type="hidden" name="id" value={m.id} />
                          {!on && <CheckField name="checked" label="I checked who they are." />}
                          <div><button className="btn line small" name="intent" value={on ? "pause" : "approve"}>{on ? "Pause" : "Approve"}</button></div>
                        </ActionForm>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </section>
      )}
    </>
  );
}

import type { Metadata } from "next";
import Link from "next/link";
import { ActionForm, SelectField } from "@/components/form";
import { formatDate, formatTime } from "@/lib/i18n";
import { AHEAD_DAYS, GRACE_DAYS, KINDS, periodEn, periodHa, RETENTION } from "@/lib/retention";
import { saveRetention } from "@/server/actions/retention";
import { requireAdmin } from "@/server/admin-auth";
import { db } from "@/server/db";
import { countDue, membersDue } from "@/server/retention";

export const metadata: Metadata = { title: "Old records" };

export default async function Records() {
  await requireAdmin("retention.manage");
  const now = new Date();
  const rules = await db.retentionRule.findMany({ include: { setBy: { select: { fullName: true } } } });
  const member = rules.find((r) => r.kind === "MEMBER");
  const [kinds, soon] = await Promise.all([
    Promise.all(KINDS.map(async (kind) => ({ kind, rule: rules.find((r) => r.kind === kind), counts: await Promise.all(RETENTION[kind].months.map((m) => countDue(kind, m))) }))),
    member ? membersDue(member.months, new Date(now.getTime() + AHEAD_DAYS * 86_400_000)) : [],
  ]);
  const set = KINDS.flatMap((k) => rules.filter((r) => r.kind === k));
  return (
    <>
      <h1>Old records</h1>
      <p>Choose how long to keep each kind of record. The site then deletes older ones by itself, for good. Until you choose, everything is kept. After any change, nothing is deleted for {GRACE_DAYS} days, so a mistake can be put right.</p>
      {kinds.map(({ kind, rule, counts }) => {
        const about = RETENTION[kind];
        return (
          <section key={kind}>
            <h2>{about.title}</h2>
            <p className="hint">{about.what}</p>
            {rule ? (
              <p>
                <strong>Deleted after {periodEn(rule.months)}.</strong> Set by {rule.setBy.fullName}. {rule.startsAt > now ? `Starts on ${formatDate(rule.startsAt, "en")}.` : rule.lastRunAt ? `Last checked ${formatDate(rule.lastRunAt, "en")}, ${formatTime(rule.lastRunAt)}.` : "The first check is due within a few hours."}
              </p>
            ) : <p><strong>Kept for good.</strong></p>}
            <ActionForm action={saveRetention} submit="Save" submitClass="btn line" confirm={`Change how long this is kept? Deleted records cannot be brought back. Nothing is deleted for ${GRACE_DAYS} days.`}>
              <input type="hidden" name="kind" value={kind} />
              <SelectField
                key={rule?.months ?? "keep"}
                name="months"
                label={`Keep: ${about.title.toLowerCase()}`}
                options={[["keep", "For good"], ...about.months.map((m, i): [string, string] => [String(m), `${periodEn(m)} (${counts[i]} older than this today)`])]}
                defaultValue={String(rule?.months ?? "keep")}
                required
              />
            </ActionForm>
          </section>
        );
      })}
      {member && (
        <section>
          <h2>Members going in the next {AHEAD_DAYS} days</h2>
          <p className="hint">To keep someone who is still a student, ask them to sign in and update their class.</p>
          {soon.length === 0 ? <p>Nobody.</p> : (
            <div className="scroll">
              <table>
                <thead><tr><th>Member</th><th>Goes on</th></tr></thead>
                <tbody>{soon.map((m) => <tr key={m.id}><td><Link href={`/admin/members/${m.id}`} prefetch={false}>{m.fullName}</Link><br /><small>{m.memberNo}</small></td><td>{formatDate(m.goes > member.startsAt ? m.goes : member.startsAt, "en")}</td></tr>)}</tbody>
              </table>
            </div>
          )}
        </section>
      )}
      {set.length > 0 && (
        <section>
          <h2>For the privacy policy</h2>
          <p className="hint">Copy these into the policy under &quot;Privacy policy&quot; in Pages, so it matches what the site does.</p>
          <ul>{set.map((r) => <li key={r.kind}>{RETENTION[r.kind].en(periodEn(r.months))}</li>)}</ul>
          <ul lang="ha">{set.map((r) => <li key={r.kind}>{RETENTION[r.kind].ha(periodHa(r.months))}</li>)}</ul>
        </section>
      )}
      <section>
        <h2>What this does not cover</h2>
        <p>The Y-GIGA register and the mentors are kept until an officer deletes or pauses them. A deleted record also stays inside older backups until those are replaced.</p>
      </section>
    </>
  );
}

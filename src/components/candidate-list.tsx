import Link from "next/link";
import type { AdminRole } from "@/generated/prisma/enums";
import { can, PUBLISHERS } from "@/lib/permissions";
import { db } from "@/server/db";
import { candidatesLocked, getCandidates } from "@/server/elections";

/** The candidates of one election, under its editing form. */
export async function CandidateList({ electionId, role }: { electionId: string; role: AdminRole }) {
  const [election, candidates] = await Promise.all([db.election.findUniqueOrThrow({ where: { id: electionId } }), getCandidates(electionId)]);
  const locked = candidatesLocked(election, can(role, "elections.publish"));
  const at = `/admin/elections/${electionId}`;
  return (
    <section>
      <div className="row" style={{ justifyContent: "space-between", marginBottom: 16 }}>
        <h2>Candidates</h2>
        {!locked && <Link className="btn" href={`${at}/new`}>Add a candidate</Link>}
      </div>
      {locked && <p className="msg">Members can see this list. Only {PUBLISHERS["elections.publish"]} can change it.</p>}
      {candidates.length === 0 ? <p className="hint">No candidates yet.</p> : (
        <div className="scroll">
          <table>
            <thead><tr><th>Name</th><th>Office</th><th className="num">Votes</th><th>Result</th></tr></thead>
            <tbody>
              {candidates.map((c) => (
                <tr key={c.id}>
                  <td>{locked ? c.name : <Link href={`${at}/${c.id}`}>{c.name}</Link>}</td>
                  <td>{c.officeEn}</td>
                  <td className="num">{c.votes}</td>
                  <td>{c.elected && <span className="tag good">Elected</span>}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
      {election.stage === "RESULTS" && <p className="hint" style={{ marginTop: 12 }}>The public Leadership page does not change by itself. Add the new officers under <Link href="/admin/content/leadership">Leadership</Link>.</p>}
    </section>
  );
}

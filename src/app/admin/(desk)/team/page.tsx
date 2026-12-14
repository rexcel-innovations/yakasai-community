import type { Metadata } from "next";
import { ActionForm, SelectField, TextField } from "@/components/form";
import { ROLE_LABELS } from "@/lib/permissions";
import { addAdmin, updateAdmin } from "@/server/actions/admin";
import { requireAdmin, twoFactorOn } from "@/server/admin-auth";
import { db } from "@/server/db";

export const metadata: Metadata = { title: "Team" };

export default async function Team() {
  const me = await requireAdmin("team.manage");
  const codes = twoFactorOn();
  const team = await db.adminUser.findMany({ orderBy: { createdAt: "asc" }, select: { id: true, username: true, fullName: true, role: true, active: true, totpEnabledAt: true } });
  return (
    <>
      <h1>Team</h1>
      <div className="scroll">
        <table>
          <thead><tr><th>Name</th><th>Role</th>{codes && <th>Two-factor</th>}<th>Account</th></tr></thead>
          <tbody>
            {team.map((a) => (
              <tr key={a.id}>
                <td>{a.fullName}<br /><small>{a.username}</small></td>
                <td>{ROLE_LABELS[a.role]}</td>
                {codes && <td>{a.totpEnabledAt ? "On" : "Not set up yet"}</td>}
                <td>
                  {a.id === me.id ? "You" : (
                    <ActionForm action={updateAdmin}>
                      <input type="hidden" name="id" value={a.id} />
                      <div className="row">
                        <button className="btn line small" name="intent" value="reset" data-confirm="This cancels their password. Continue?">Reset sign-in</button>
                        <button className={`btn small ${a.active ? "bad" : "line"}`} name="intent" value={a.active ? "disable" : "enable"}>{a.active ? "Disable" : "Restore"}</button>
                      </div>
                    </ActionForm>
                  )}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <section>
        <h2 style={{ marginBottom: 16 }}>Add someone</h2>
        <ActionForm action={addAdmin} submit="Add">
          <TextField name="fullName" label="Full name" maxLength={120} required />
          <TextField name="username" label="Username" autoCapitalize="none" maxLength={40} required />
          <SelectField name="role" label="Role" options={Object.entries(ROLE_LABELS)} required />
        </ActionForm>
      </section>
    </>
  );
}

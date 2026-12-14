import { Lockup } from "@/components/lockup";
import { NavLink } from "@/components/nav-client";
import { CONTENT_TYPES } from "@/lib/content-types";
import { can, ROLE_LABELS } from "@/lib/permissions";
import { adminLogout } from "@/server/actions/admin";
import { requireAdmin } from "@/server/admin-auth";

export default async function DeskLayout({ children }: { children: React.ReactNode }) {
  const me = await requireAdmin();
  return (
    <div className="admin">
      <nav aria-label="Admin">
        <Lockup href="/admin" seal="zumunta" name="Yakasai admin" />
        <NavLink href="/admin">Dashboard</NavLink>
        <NavLink href="/admin/visitors">Visitors</NavLink>
        {can(me.role, "members.view") && <NavLink href="/admin/members">Members</NavLink>}
        {can(me.role, "giga.manage") && <NavLink href="/admin/giga">Y-GIGA register</NavLink>}
        {can(me.role, "mentors.manage") && <NavLink href="/admin/mentors">Mentorship</NavLink>}
        {can(me.role, "events.manage") && <NavLink href="/admin/events">Event registration</NavLink>}
        {can(me.role, "content.edit") && Object.entries(CONTENT_TYPES).map(([k, c]) => <NavLink key={k} href={`/admin/content/${k}`}>{c.label}</NavLink>)}
        {can(me.role, "messages.view") && <NavLink href="/admin/messages">Messages</NavLink>}
        {can(me.role, "messages.send") && <NavLink href="/admin/outbox">Send messages</NavLink>}
        {can(me.role, "retention.manage") && <NavLink href="/admin/records">Old records</NavLink>}
        {can(me.role, "team.manage") && <NavLink href="/admin/team">Team</NavLink>}
        {can(me.role, "audit.view") && <NavLink href="/admin/audit">Activity log</NavLink>}
        <form action={adminLogout}><button>Sign out</button></form>
        <small style={{ padding: "10px 12px" }}>{me.fullName}<br />{ROLE_LABELS[me.role]}</small>
      </nav>
      <main>{children}</main>
    </div>
  );
}

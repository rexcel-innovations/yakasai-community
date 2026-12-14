import type { NextRequest } from "next/server";
import { toCsv } from "@/lib/csv";
import { LEVEL_LABELS, lagosToday } from "@/lib/study";
import { requireAdmin } from "@/server/admin-auth";
import { audit } from "@/server/audit";
import { db } from "@/server/db";
import { memberFilter, STATUS, toQuery } from "@/server/member-filter";

const HEAD = ["Member ID", "Reference", "Status", "Full name", "Gender", "Date of birth", "Ward", "Area", "Level", "Class", "School", "Session", "Phone", "Guardian", "Guardian phone", "Exams", "Support needed"];

export async function GET(req: NextRequest) {
  const me = await requireAdmin("members.export");
  const { where, values } = memberFilter(Object.fromEntries(req.nextUrl.searchParams));
  const rows = await db.membership.findMany({ where, include: { person: true }, orderBy: { submittedAt: "asc" } });
  await audit({ adminId: me.id, action: "member.export", detail: `Exported ${rows.length} records (${toQuery(values) || "everyone"})` });
  const csv = toCsv([
    HEAD,
    ...rows.map((m) => [
      m.memberNo,
      m.reference,
      STATUS[m.status][0],
      m.person.fullName,
      m.person.gender === "MALE" ? "Male" : "Female",
      m.person.dateOfBirth.toISOString().slice(0, 10),
      m.person.ward,
      m.person.subArea,
      LEVEL_LABELS[m.level][0],
      m.className,
      m.school,
      m.session,
      m.person.phone,
      m.person.guardianName,
      m.person.guardianPhone,
      ((m.details as { exams?: string[] }).exams ?? []).join(" "),
      m.supportNeeded,
    ]),
  ]);
  return new Response(csv, { headers: { "Content-Type": "text/csv; charset=utf-8", "Content-Disposition": `attachment; filename="yaksa-members-${lagosToday()}.csv"` } });
}

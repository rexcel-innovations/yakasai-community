import { z } from "zod";
import { requireAdmin } from "@/server/admin-auth";
import { db } from "@/server/db";

export async function GET(_: Request, { params }: RouteContext<"/admin/photo/[personId]">) {
  await requireAdmin("members.view");
  const { personId } = await params;
  const photo = z.uuid().safeParse(personId).success ? await db.personPhoto.findUnique({ where: { personId } }) : null;
  if (!photo) return new Response("Not found", { status: 404 });
  return new Response(photo.jpeg, { headers: { "Content-Type": "image/jpeg" } });
}

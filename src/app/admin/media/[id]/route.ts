import { z } from "zod";
import { requireAdmin } from "@/server/admin-auth";
import { db } from "@/server/db";

export async function GET(_: Request, { params }: RouteContext<"/admin/media/[id]">) {
  await requireAdmin("content.edit");
  const { id } = await params;
  const photo = z.uuid().safeParse(id).success ? await db.galleryPhoto.findUnique({ where: { id }, select: { small: true } }) : null;
  if (!photo) return new Response("Not found", { status: 404 });
  return new Response(photo.small, { headers: { "Content-Type": "image/webp" } });
}

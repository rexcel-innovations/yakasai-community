import { z } from "zod";
import { isPreview } from "@/server/content";
import { db } from "@/server/db";

/** Published gallery photos. Drafts are served only to signed-in admins, from /admin/media. */
export async function GET(_: Request, { params }: RouteContext<"/media/[id]/[size]">) {
  const { id, size } = await params;
  if (!z.uuid().safeParse(id).success || (size !== "large" && size !== "small")) return new Response("Not found", { status: 404 });
  const photo = await db.galleryPhoto.findFirst({ where: { id, status: "PUBLISHED" }, select: { large: size === "large", small: size === "small" } });
  const body = photo?.[size];
  if (!body) return new Response("Not found", { status: 404 });
  // Short, so a photo that is taken down also disappears from browsers within the hour.
  return new Response(body, { headers: { "Content-Type": "image/webp", "Cache-Control": isPreview() ? "no-store" : "public, max-age=3600" } });
}

import { z } from "zod";
import { isBot } from "@/lib/stats";
import { countView } from "@/server/stats";

const body = z.object({ path: z.string().max(120), visit: z.boolean() });

/** Counts one page view. Reads no cookie and no address, and keeps only the day's total. */
export async function POST(req: Request) {
  const done = new Response(null, { status: 204 });
  const site = req.headers.get("sec-fetch-site");
  if ((site && site !== "same-origin") || isBot(req.headers.get("user-agent")) || Number(req.headers.get("content-length") ?? 1e9) > 500) return done;
  const view = body.safeParse(await req.json().catch(() => null));
  if (view.success) await countView(view.data.path, view.data.visit);
  return done;
}

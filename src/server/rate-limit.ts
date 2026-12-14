import "server-only";
import { headers } from "next/headers";
import { db } from "./db";
import { hashToken } from "./crypto";

/** Counts one attempt. False once `limit` attempts were made inside the window. */
export async function allow(key: string, limit: number, windowSeconds: number) {
  const now = new Date();
  const cutoff = new Date(now.getTime() - windowSeconds * 1000);
  const rows = await db.$queryRaw<{ count: number }[]>`
    INSERT INTO "RateLimit" ("key", "count", "windowStart") VALUES (${key}, 1, ${now})
    ON CONFLICT ("key") DO UPDATE SET
      "count" = CASE WHEN "RateLimit"."windowStart" < ${cutoff} THEN 1 ELSE "RateLimit"."count" + 1 END,
      "windowStart" = CASE WHEN "RateLimit"."windowStart" < ${cutoff} THEN ${now} ELSE "RateLimit"."windowStart" END
    RETURNING "count"`;
  return rows[0].count <= limit;
}

/**
 * Hashed visitor address. Set CLIENT_IP_HEADER to the header your proxy controls (Cloudflare:
 * cf-connecting-ip). Without it every visitor shares one bucket, because other headers can be forged.
 */
export async function clientKey() {
  const name = process.env.CLIENT_IP_HEADER;
  const ip = name ? (await headers()).get(name) : null;
  return hashToken(ip ?? "direct").slice(0, 24);
}

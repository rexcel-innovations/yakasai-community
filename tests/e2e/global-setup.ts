import { execSync } from "node:child_process";
import { hash } from "@node-rs/argon2";
import { Client } from "pg";
import { resetTestDb } from "../reset-db";

export const PASSWORD = "temporary-pass-1";

export default async function setup() {
  const url = await resetTestDb();
  execSync("npx tsx prisma/seed.ts", { env: { ...process.env, DATABASE_URL: url }, stdio: "pipe" });
  const c = new Client({ connectionString: url });
  await c.connect();
  for (const [username, role] of [["secretary", "SECRETARY"], ["board", "EDITORIAL_BOARD"], ["zumunta", "ZUMUNTA"], ["rexcel", "SUPER_ADMIN"], ["coded", "PRO"], ["trustee", "BOT"]]) {
    await c.query('INSERT INTO "AdminUser" ("id", "username", "fullName", "role", "passwordHash") VALUES (gen_random_uuid(), $1, $2, $3::"AdminRole", $4)', [username, `Test ${username}`, role, await hash(PASSWORD)]);
  }
  await c.end();
}

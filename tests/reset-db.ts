import "dotenv/config";
import { execSync } from "node:child_process";
import { Client } from "pg";

/** Rebuilds the disposable test database from the migrations. Refuses any other database. */
export async function resetTestDb() {
  const url = process.env.DATABASE_URL_TEST;
  if (!url || !new URL(url).pathname.includes("test")) throw new Error("DATABASE_URL_TEST must point at a database whose name contains 'test'");
  const c = new Client({ connectionString: url });
  await c.connect();
  await c.query('DROP SCHEMA public CASCADE; CREATE SCHEMA public');
  await c.end();
  execSync("npx prisma migrate deploy", { env: { ...process.env, DATABASE_URL: url }, stdio: "pipe" });
  return url;
}

import { spawnSync } from "node:child_process";
import { mkdtempSync, readdirSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { Client } from "pg";
import { afterAll, beforeAll, expect, it } from "vitest";
import { db } from "@/server/db";

const dir = mkdtempSync(path.join(tmpdir(), "yakasai-backup-"));
const COPY = "yakasai_test_restored";
const NAME = "Backup Check Ƙofa";
const run = (args: string[], env = {}) =>
  spawnSync(process.execPath, ["scripts/backup.mjs", ...args], { encoding: "utf8", env: { ...process.env, BACKUP_KEY: "ab".repeat(32), BACKUP_DIR: dir, BACKUP_KEEP: "2", ...env } });
const files = () => readdirSync(dir).filter((f) => f.startsWith("yakasai_test-")).sort();
const latest = () => path.join(dir, files().at(-1)!);

async function connect(database: string) {
  const url = new URL(process.env.DATABASE_URL!);
  url.pathname = `/${database}`;
  const c = new Client({ connectionString: url.href });
  await c.connect();
  return c;
}
const dropCopy = async () => {
  const c = await connect("postgres");
  await c.query(`DROP DATABASE IF EXISTS ${COPY}`);
  await c.end();
};

beforeAll(async () => {
  await dropCopy();
  const admin = await db.adminUser.create({ data: { username: "backup", fullName: NAME, role: "BOT", passwordHash: "x" } });
  await db.adminSession.create({ data: { tokenHash: "f".repeat(64), adminId: admin.id, expiresAt: new Date(Date.now() + 864e5) } });
  await db.auditEvent.create({ data: { adminId: admin.id, action: "test", detail: "before the backup" } });
  await db.galleryPhoto.create({ data: { captionEn: "backup", captionHa: "b", width: 1, height: 1, large: new Uint8Array([0, 255, 13, 10, 26]), small: new Uint8Array([1]) } });
});
afterAll(async () => {
  await dropCopy();
  rmSync(dir, { recursive: true, force: true });
});

it("makes a backup nobody can read without the key", () => {
  const r = run(["backup"]);
  expect(r.stderr).toBe("");
  expect(r.status).toBe(0);
  const raw = readFileSync(latest());
  expect(raw.includes(NAME)).toBe(false);
  expect(raw.includes("PGDMP")).toBe(false);
});

it("refuses a wrong key, a damaged file and a missing key", () => {
  expect(run(["restore", latest(), COPY], { BACKUP_KEY: "cd".repeat(32) }).stderr).toMatch(/cannot be opened/);
  const raw = readFileSync(latest());
  raw[raw.length >> 1] ^= 1;
  const bad = path.join(dir, "damaged");
  writeFileSync(bad, raw);
  expect(run(["restore", bad, COPY]).stderr).toMatch(/cannot be opened/);
  expect(run(["backup"], { BACKUP_KEY: "short" })).toMatchObject({ status: 1 });
});

it("restores everything except sign-ins, with the database's own rules", async () => {
  const r = run(["restore", latest(), COPY]);
  expect(r.stderr).toBe("");
  expect(r.status).toBe(0);
  const [from, to] = [await connect("yakasai_test"), await connect(COPY)];
  try {
    const tables = (await from.query("SELECT tablename FROM pg_tables WHERE schemaname = 'public'")).rows.map((t) => t.tablename as string);
    expect(tables.length).toBeGreaterThan(20);
    for (const t of tables) {
      const digest = `SELECT count(*)::int AS n, md5(coalesce(string_agg(x::text, '|' ORDER BY x::text), '')) AS sum FROM "${t}" x`;
      const copy = (await to.query(digest)).rows[0];
      if (["AdminSession", "MemberSession", "RateLimit"].includes(t)) expect(copy.n, t).toBe(0);
      else expect(copy, t).toEqual((await from.query(digest)).rows[0]);
    }
    await expect(to.query(`DELETE FROM "AuditEvent"`)).rejects.toThrow(/append-only/);
    await expect(to.query(`UPDATE "GalleryPhoto" SET "status" = 'PUBLISHED', "consent" = false`)).rejects.toThrow(/consent/);
  } finally {
    await from.end();
    await to.end();
  }
});

it("never restores over a database that holds anything", async () => {
  expect(run(["restore", latest(), "yakasai_test"]).stderr).toMatch(/not empty/);
  expect(await db.adminUser.count({ where: { username: "backup" } })).toBe(1);
});

it("keeps the newest backups, removes older ones, and leaves nothing behind when it fails", () => {
  for (const day of ["01", "02"]) writeFileSync(path.join(dir, `yakasai_test-202001${day}T000000Z.backup`), "old");
  writeFileSync(path.join(dir, "yakasai_test_other-20200101T000000Z.backup"), "another database");
  const before = files();
  const broken = new URL(process.env.DATABASE_URL!);
  broken.pathname = "/no_such_database";
  expect(run(["backup"], { DATABASE_URL: broken.href }).status).toBe(1);
  expect(files()).toEqual(before);
  expect(run(["backup"]).status).toBe(0);
  expect(files()).toHaveLength(2);
  expect(files().every((f) => !f.includes("2020"))).toBe(true);
  expect(readdirSync(dir)).toContain("yakasai_test_other-20200101T000000Z.backup");
  expect(readdirSync(dir).some((f) => f.endsWith(".partial"))).toBe(false);
});

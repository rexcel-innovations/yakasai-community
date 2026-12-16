// Encrypted backups of the database in DATABASE_URL.
//   npm run db:backup
//   npm run db:restore -- <file> [database]   always into a new or empty database, never over a live one
// Settings: BACKUP_KEY (required), BACKUP_DIR (default backups/), BACKUP_KEEP (how many to keep, default 30).
// File layout: "YKBACKUP1", a 12-byte nonce, the pg_dump archive under AES-256-GCM, a 16-byte tag.
import { spawn, spawnSync } from "node:child_process";
import { createCipheriv, createDecipheriv, randomBytes } from "node:crypto";
import { once } from "node:events";
import { createReadStream, createWriteStream, existsSync, mkdirSync, openSync, readdirSync, readSync, closeSync, renameSync, rmSync, statSync } from "node:fs";
import path from "node:path";
import { Writable } from "node:stream";
import { pipeline } from "node:stream/promises";

const root = path.resolve(import.meta.dirname, "..");
if (existsSync(path.join(root, ".env"))) process.loadEnvFile(path.join(root, ".env"));

const bin = process.env.PG_BIN ?? (process.platform === "win32" ? "C:/Program Files/PostgreSQL/18/bin" : "");
const exe = (name) => (bin ? path.join(bin, name) : name);

/** `database` replaces the one in the address. */
function connection(address, database) {
  const url = new URL(address);
  const password = decodeURIComponent(url.password);
  url.password = "";
  if (database) url.pathname = `/${encodeURIComponent(database)}`;
  // PostgreSQL's own programs refuse settings meant for Prisma, such as `schema`.
  for (const k of [...url.searchParams.keys()]) if (!["sslmode", "sslrootcert", "channel_binding"].includes(k)) url.searchParams.delete(k);
  return { url: url.href, name: decodeURIComponent(url.pathname.slice(1)), env: { ...process.env, ...(password && { PGPASSWORD: password }) } };
}

const MAGIC = Buffer.from("YKBACKUP1");
const HEAD = MAGIC.length + 12;
const TAG = 16;
// Left out, so a restore never brings back an old sign-in.
const SKIP = ["AdminSession", "MemberSession", "RateLimit"];

function backupKey() {
  const key = process.env.BACKUP_KEY ?? "";
  if (/^[0-9a-f]{64}$/i.test(key)) return Buffer.from(key, "hex");
  throw new Error(
    `${key ? "BACKUP_KEY must be 64 characters, 0-9 and a-f." : "BACKUP_KEY is not set."} For a new one, add this line to .env:\n\nBACKUP_KEY=${randomBytes(32).toString("hex")}\n\nKeep a copy away from this server. Without it, no backup can be opened.`,
  );
}

function address() {
  if (!process.env.DATABASE_URL) throw new Error("DATABASE_URL is not set.");
  return process.env.DATABASE_URL;
}

/** Resolves when the program ends well, and rejects with what it printed when it does not. */
function finished(child, name) {
  let said = "";
  child.stderr.on("data", (d) => (said += d));
  return new Promise((resolve, reject) => {
    child.on("error", (e) => reject(new Error(`Could not run ${name}. Set PG_BIN to the PostgreSQL program folder. (${e.message})`)));
    child.on("close", (code) => (code === 0 ? resolve() : reject(new Error(`${name} failed: ${said.trim()}`))));
  });
}

function openBackup(file, key) {
  const size = statSync(file).size;
  const head = Buffer.alloc(HEAD);
  const tag = Buffer.alloc(TAG);
  const fd = openSync(file, "r");
  try {
    readSync(fd, head, 0, HEAD, 0);
    if (size <= HEAD + TAG || !head.subarray(0, MAGIC.length).equals(MAGIC)) throw new Error("That is not a backup made by this script, or it was cut short.");
    readSync(fd, tag, 0, TAG, size - TAG);
  } finally {
    closeSync(fd);
  }
  const decipher = createDecipheriv("aes-256-gcm", key, head.subarray(MAGIC.length), { authTagLength: TAG });
  decipher.setAuthTag(tag);
  return [createReadStream(file, { start: HEAD, end: size - TAG - 1 }), decipher];
}

/** Reads the whole file, so a damaged backup or a wrong key is found before anything is restored. */
async function check(file, key) {
  try {
    await pipeline(...openBackup(file, key), new Writable({ write: (_c, _e, done) => done() }));
  } catch (e) {
    if (/authenticate/i.test(e.message)) throw new Error("This backup cannot be opened. Either BACKUP_KEY is not the one it was made with, or the file is damaged.");
    throw e;
  }
}

async function backup() {
  const key = backupKey();
  const keep = Number(process.env.BACKUP_KEEP || 30);
  if (!Number.isInteger(keep) || keep < 1) throw new Error("BACKUP_KEEP must be a whole number, 1 or more.");
  const { url, name, env } = connection(address());
  const dir = path.resolve(root, process.env.BACKUP_DIR || "backups");
  mkdirSync(dir, { recursive: true });
  const file = path.join(dir, `${name}-${new Date().toISOString().replace(/[-:]|\.\d+/g, "")}.backup`);
  const partial = `${file}.partial`;
  if (existsSync(file)) throw new Error("A backup was made this very second. Try again.");

  const nonce = randomBytes(12);
  const cipher = createCipheriv("aes-256-gcm", key, nonce, { authTagLength: TAG });
  const out = createWriteStream(partial, { flags: "wx", mode: 0o600 });
  try {
    out.write(Buffer.concat([MAGIC, nonce]));
    const dump = spawn(exe("pg_dump"), ["--format=custom", "--no-owner", "--no-privileges", ...SKIP.map((t) => `--exclude-table-data=public."${t}"`), `--dbname=${url}`], { env, stdio: ["ignore", "pipe", "pipe"] });
    await Promise.all([finished(dump, "pg_dump"), pipeline(dump.stdout, cipher, out, { end: false })]);
    out.end(cipher.getAuthTag());
    await once(out, "close");
    await check(partial, key);
    renameSync(partial, file);
  } catch (e) {
    if (!out.closed) {
      out.destroy();
      await once(out, "close").catch(() => {});
    }
    rmSync(partial, { force: true });
    throw e;
  }
  console.log(`Saved and checked ${file} (${(statSync(file).size / 1e6).toFixed(1)} MB)`);

  // Only this database's own backups, and only after a good one.
  const mine = readdirSync(dir).filter((f) => f.startsWith(`${name}-`) && /^\d{8}T\d{6}Z\.backup$/.test(f.slice(name.length + 1)));
  for (const old of mine.sort().reverse().slice(keep)) {
    rmSync(path.join(dir, old));
    console.log(`Removed the old backup ${old}`);
  }
}

async function restore(given, database) {
  if (!given) throw new Error("Usage: npm run db:restore -- <file> [database]");
  const file = path.resolve(given);
  if (!existsSync(file)) throw new Error(`There is no file at ${file}`);
  const key = backupKey();
  await check(file, key);

  const name = database ?? `${connection(address()).name}_restored_${new Date().toISOString().replace(/\D/g, "").slice(0, 14)}`;
  if (!/^[A-Za-z0-9_-]{1,63}$/.test(name)) throw new Error("Use only letters, numbers, dashes and underscores in the database name, 63 at most.");
  const target = connection(address(), name);
  const query = (on, sql) => {
    const r = spawnSync(exe("psql"), ["--no-psqlrc", "-X", "-At", "-v", "ON_ERROR_STOP=1", "-d", on.url, "-c", sql], { env: on.env, encoding: "utf8" });
    if (r.error) throw new Error(`Could not run psql. Set PG_BIN to the PostgreSQL program folder. (${r.error.message})`);
    if (r.status !== 0) throw new Error(r.stderr.trim());
    return r.stdout.trim();
  };

  const server = connection(address(), "postgres");
  const exists = query(server, `SELECT count(*) FROM pg_database WHERE datname = '${name}'`) === "1";
  if (!exists) query(server, `CREATE DATABASE "${name}" TEMPLATE template0 ENCODING 'UTF8'`);
  else if (query(target, "SELECT count(*) FROM pg_class c JOIN pg_namespace n ON n.oid = c.relnamespace WHERE n.nspname NOT LIKE 'pg\\_%' AND n.nspname <> 'information_schema'") !== "0") {
    throw new Error(`The database ${name} is not empty, so nothing was changed. Leave the name out to restore into a new database.`);
  }

  // One transaction: it all arrives, or none of it does.
  const load = spawn(exe("pg_restore"), ["--no-owner", "--no-privileges", "--exit-on-error", "--single-transaction", `--dbname=${target.url}`], { env: target.env, stdio: ["pipe", "ignore", "pipe"] });
  const [ended, sent] = await Promise.allSettled([finished(load, "pg_restore"), pipeline(...openBackup(file, key), load.stdin)]);
  for (const r of [ended, sent]) if (r.status === "rejected") throw r.reason;

  console.log(`Restored into the database ${name}:`);
  for (const [table, label] of [["AdminUser", "admins"], ["Person", "people"], ["Membership", "memberships"], ["GigaRecord", "Y-GIGA records"], ["Page", "pages"], ["GalleryPhoto", "photos"]]) {
    console.log(`  ${query(target, `SELECT count(*) FROM "${table}"`)} ${label}`);
  }
  console.log(`To use it, change the database name in DATABASE_URL to ${name}, run npm run db:migrate, and restart the site. Everyone signs in again.`);
}

const [command, ...args] = process.argv.slice(2);
try {
  if (command === "backup") await backup();
  else if (command === "restore") await restore(...args);
  else throw new Error("Usage: node scripts/backup.mjs backup | restore <file> [database]");
} catch (e) {
  console.error(e.message);
  process.exitCode = 1;
}

// A private PostgreSQL instance for this project only (port 5544, data in .localdb/).
// It never touches the machine's main PostgreSQL service. Usage: npm run db:start | db:stop
import { execFileSync, spawnSync } from "node:child_process";
import { randomBytes } from "node:crypto";
import { existsSync, mkdirSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import path from "node:path";

const PORT = "5544";
const root = path.resolve(import.meta.dirname, "..");
const data = path.join(root, ".localdb", "data");
const log = path.join(root, ".localdb", "server.log");
const envFile = path.join(root, ".env");
const bin = process.env.PG_BIN ?? (process.platform === "win32" ? "C:/Program Files/PostgreSQL/18/bin" : "");
const exe = (name) => (bin ? path.join(bin, name) : name);

function start() {
  if (!existsSync(data)) {
    if (existsSync(envFile)) throw new Error(".env exists but .localdb/ does not. Move .env aside, then run this again.");
    mkdirSync(path.dirname(data), { recursive: true });
    const password = randomBytes(18).toString("hex");
    const pwfile = path.join(root, ".localdb", "pw");
    writeFileSync(pwfile, password);
    execFileSync(exe("initdb"), ["-D", data, "-U", "yakasai", "-A", "scram-sha-256", `--pwfile=${pwfile}`, "-E", "UTF8", "--locale=C"], { stdio: "inherit" });
    rmSync(pwfile);
    const url = (db) => `postgresql://yakasai:${password}@127.0.0.1:${PORT}/${db}`;
    writeFileSync(
      envFile,
      [
        `DATABASE_URL=${url("yakasai_dev")}`,
        `DATABASE_URL_TEST=${url("yakasai_test")}`,
        "SITE_URL=http://localhost:3000",
        `APP_SECRET=${randomBytes(32).toString("hex")}`,
        "CONTENT_PREVIEW=1",
        "",
      ].join("\n"),
    );
  }
  const running = spawnSync(exe("pg_ctl"), ["-D", data, "status"]).status === 0;
  if (!running) {
    execFileSync(exe("pg_ctl"), ["-D", data, "-l", log, "-o", `-p ${PORT} -c listen_addresses=127.0.0.1 -c TimeZone=UTC`, "-w", "start"], { stdio: "ignore" });
  }
  const password = new URL(/^DATABASE_URL=(.+)$/m.exec(readFileSync(envFile, "utf8"))[1]).password;
  for (const db of ["yakasai_dev", "yakasai_test"]) {
    spawnSync(exe("createdb"), ["-h", "127.0.0.1", "-p", PORT, "-U", "yakasai", db], { env: { ...process.env, PGPASSWORD: password } });
  }
  console.log(`PostgreSQL ready on 127.0.0.1:${PORT}`);
}

const command = process.argv[2];
if (command === "start") start();
else if (command === "stop") execFileSync(exe("pg_ctl"), ["-D", data, "-m", "fast", "stop"], { stdio: "inherit" });
else console.error("Usage: node scripts/localdb.mjs start|stop");

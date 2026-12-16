// Creates the first Super Admin. Usage: npm run admin:create -- <username> "<Full Name>"
import "dotenv/config";
import { randomInt } from "node:crypto";
import { hash } from "@node-rs/argon2";
import { PrismaPg } from "@prisma/adapter-pg";
import { PrismaClient } from "../src/generated/prisma/client";

async function main() {
  const [username, fullName] = process.argv.slice(2);
  if (!username || !fullName || !/^[a-z0-9._-]{3,40}$/.test(username)) throw new Error('Usage: npm run admin:create -- <username> "<Full Name>"');
  const db = new PrismaClient({ adapter: new PrismaPg({ connectionString: process.env.DATABASE_URL, options: "-c TimeZone=UTC" }) });
  const abc = "23456789ABCDEFGHJKMNPQRSTUVWXYZ";
  const password = Array.from({ length: 14 }, () => abc[randomInt(abc.length)]).join("");
  await db.adminUser.create({
    data: { username, fullName, role: "SUPER_ADMIN", passwordHash: await hash(password, { memoryCost: 19456, timeCost: 2, parallelism: 1 }) },
  });
  await db.$disconnect();
  console.log(`Created ${username}. Temporary password (shown once): ${password}`);
}

main().catch((e) => {
  console.error(e instanceof Error ? e.message : e);
  process.exit(1);
});

// Finds the PostgreSQL programs, and gives them a connection without showing the password in the process list.
import path from "node:path";

const bin = process.env.PG_BIN ?? (process.platform === "win32" ? "C:/Program Files/PostgreSQL/18/bin" : "");
export const exe = (name) => (bin ? path.join(bin, name) : name);

/** `database` replaces the one in the address. */
export function connection(address, database) {
  const url = new URL(address);
  const password = decodeURIComponent(url.password);
  url.password = "";
  if (database) url.pathname = `/${encodeURIComponent(database)}`;
  // PostgreSQL's own programs refuse settings meant for Prisma, such as `schema`.
  for (const k of [...url.searchParams.keys()]) if (!["sslmode", "sslrootcert", "channel_binding"].includes(k)) url.searchParams.delete(k);
  return { url: url.href, name: decodeURIComponent(url.pathname.slice(1)), env: { ...process.env, ...(password && { PGPASSWORD: password }) } };
}

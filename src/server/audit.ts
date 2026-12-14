import "server-only";
import { db } from "./db";
import type { Prisma } from "@/generated/prisma/client";

type Entry = { adminId?: string; action: string; entityType?: string; entityId?: string; detail: string };

export async function audit(entry: Entry, tx: Prisma.TransactionClient = db) {
  await tx.auditEvent.create({ data: { ...entry, detail: entry.detail.slice(0, 500) } });
}

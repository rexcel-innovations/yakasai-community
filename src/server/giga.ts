import "server-only";
import { createHash } from "node:crypto";
import { parsePhoneNumberFromString } from "libphonenumber-js";
import Papa from "papaparse";
import type { GigaCategory } from "@/generated/prisma/enums";
import { parseSheetDate, type DateOrder } from "@/lib/giga";
import { audit } from "./audit";
import { db } from "./db";

export const MAX_ROWS = 5000;

export function readCsv(text: string) {
  const { data } = Papa.parse<string[]>(text.replace(/^﻿/, ""), { skipEmptyLines: "greedy" });
  const [head = [], ...rows] = data;
  // Two questions can share a title, and a title can be empty. Keep every answer under its own heading.
  const seen = new Map<string, number>();
  const headers = head.map((h, i) => {
    const name = h.replace(/\s+/g, " ").trim().slice(0, 200) || `Column ${i + 1}`;
    const n = (seen.get(name) ?? 0) + 1;
    seen.set(name, n);
    return n === 1 ? name : `${name} (${n})`;
  });
  return { headers, rows: rows.map((r) => headers.map((_, i) => (r[i] ?? "").trim().slice(0, 2000))) };
}

const phoneOf = (v: string) => {
  // Sheets often drops the first 0 of a Nigerian number.
  const digits = v.replace(/[^\d+]/g, "");
  const p = parsePhoneNumberFromString(/^[789]\d{9}$/.test(digits) ? `0${digits}` : v, "NG");
  return p?.isValid() ? (p.number as string) : null;
};

type Columns = { name: number; dob: number; phone: number };

export function buildRecords(category: GigaCategory, headers: string[], rows: string[][], columns: Columns, order: DateOrder) {
  let unnamed = 0;
  let badDates = 0;
  const records = rows.flatMap((row) => {
    const name = (row[columns.name] ?? "").replace(/\s+/g, " ").slice(0, 200);
    if (!name) {
      unnamed++;
      return [];
    }
    const rawDate = columns.dob >= 0 ? row[columns.dob] : "";
    const dob = rawDate ? parseSheetDate(rawDate, order) : null;
    if (rawDate && !dob) badDates++;
    const phone = columns.phone >= 0 ? phoneOf(row[columns.phone]) : null;
    const data = Object.fromEntries(headers.map((h, i) => [h, row[i]] as const).filter(([, v]) => v));
    // Brothers and sisters share a parent's phone, so the name always counts too. With neither a birth
    // date nor a phone, only an identical row is treated as the same person.
    const identity = [category, name.toLowerCase(), dob ?? phone ?? JSON.stringify(row)].join("|");
    return [{ category, name, dateOfBirth: dob ? new Date(`${dob}T00:00:00Z`) : null, phone, data, fingerprint: createHash("sha256").update(identity).digest("hex") }];
  });
  return { records, unnamed, badDates };
}

export async function importBatch(batchId: string, adminId: string, columns: Columns, order: DateOrder) {
  return db.$transaction(
    async (tx) => {
      // Claims the batch, so a double click imports once.
      const claimed = await tx.gigaBatch.updateMany({ where: { id: batchId, importedAt: null }, data: { importedAt: new Date() } });
      if (!claimed.count) return null;
      const batch = await tx.gigaBatch.findUniqueOrThrow({ where: { id: batchId } });
      const { records, unnamed, badDates } = buildRecords(batch.category, batch.headers as string[], batch.rows as string[][], columns, order);
      const { count } = await tx.gigaRecord.createMany({ data: records.map((r) => ({ ...r, batchId })), skipDuplicates: true });
      if (batch.category === "SCHOOL") {
        await tx.institution.createMany({ data: records.map((r) => ({ kind: "SCHOOL" as const, name: r.name.slice(0, 160), sort: 500 })), skipDuplicates: true });
      }
      const summary = [
        `${count} added`,
        records.length - count && `${records.length - count} already in the register`,
        unnamed && `${unnamed} skipped without a name`,
        badDates && `${badDates} with a birth date that could not be read`,
      ].filter(Boolean).join(", ");
      await tx.gigaBatch.update({ where: { id: batchId }, data: { rows: [], summary } });
      await audit({ adminId, action: "giga.import", entityType: "GigaBatch", entityId: batchId, detail: `Y-GIGA import of ${batch.fileName}: ${summary}` }, tx);
      return summary;
    },
    { timeout: 60_000 },
  );
}

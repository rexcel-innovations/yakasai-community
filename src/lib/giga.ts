import type { GigaCategory } from "@/generated/prisma/enums";

export const GIGA_LABELS: Record<GigaCategory, string> = {
  PRIMARY_PUPIL: "Primary school children",
  SECONDARY_STUDENT: "Secondary students",
  TERTIARY_STUDENT: "Tertiary students",
  GRADUATE: "Graduates",
  PUBLIC_EMPLOYEE: "Public sector employees",
  PRIVATE_EMPLOYEE: "Private sector employees",
  BUSINESS_OWNER: "Business owners",
  ARTISAN: "Artisans",
  SCHOOL: "Schools",
  ASSOCIATION: "Associations",
};
export const GIGA_CATEGORIES = Object.keys(GIGA_LABELS) as GigaCategory[];

const find = (headers: string[], tests: RegExp[]) => {
  for (const t of tests) {
    const i = headers.findIndex((h) => t.test(h));
    if (i >= 0) return i;
  }
  return -1;
};

/** Best guess at the columns that matter. The officer confirms them. -1 means none. */
export function guessColumns(headers: string[]) {
  return {
    name: find(headers, [/full\s*name|cikakken suna/i, /^\s*(name|suna)\b/i, /^(?!.*(father|mother|guardian|parent|school attended)).*\bname\b/i]),
    dob: find(headers, [/date of birth|birth\s*date|\bd\.?o\.?b\b|ranar haihuwa/i, /birth/i]),
    phone: find(headers, [/phone|mobile|gsm|whats\s*app|lambar waya/i, /contact/i]),
  };
}

export type DateOrder = "DMY" | "MDY";

/** Google Sheets writes dates by the sheet's country setting, so look for a day above 12. */
export function guessDateOrder(values: string[]): DateOrder {
  const parts = values.map((v) => /^(\d{1,2})[/.-](\d{1,2})[/.-]\d{4}/.exec(v.trim())).filter((m) => m !== null);
  return parts.some((m) => Number(m[2]) > 12) && !parts.some((m) => Number(m[1]) > 12) ? "MDY" : "DMY";
}

/** Returns yyyy-mm-dd, or null when the text is not a real date. */
export function parseSheetDate(value: string, order: DateOrder) {
  const v = value.trim();
  const iso = /^(\d{4})-(\d{1,2})-(\d{1,2})/.exec(v);
  const local = /^(\d{1,2})[/.-](\d{1,2})[/.-](\d{4})/.exec(v);
  if (!iso && !local) return null;
  const [y, m, d] = iso ? [iso[1], iso[2], iso[3]] : order === "DMY" ? [local![3], local![2], local![1]] : [local![3], local![1], local![2]];
  const text = `${y}-${m.padStart(2, "0")}-${d.padStart(2, "0")}`;
  const date = new Date(`${text}T00:00:00Z`);
  return !Number.isNaN(date.getTime()) && date.toISOString().startsWith(text) && Number(y) > 1900 ? text : null;
}

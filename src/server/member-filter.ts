import "server-only";
import type { Prisma } from "@/generated/prisma/client";
import { CLASSES, LEVEL_LABELS, LEVELS, type Level } from "@/lib/study";

export const STATUS = { PENDING: ["Waiting", "wait"], VERIFIED: ["Verified", "good"], REJECTED: ["Not verified", "bad"] } as const;

const NAMES = ["q", "status", "level", "className", "ward", "gender", "school"] as const;
type Values = Partial<Record<(typeof NAMES)[number], string>>;
const ALLOWED: Partial<Record<keyof Values, readonly string[]>> = {
  status: Object.keys(STATUS),
  level: LEVELS,
  className: LEVELS.flatMap((l) => CLASSES[l] as readonly string[]),
  ward: ["A", "B"],
  gender: ["MALE", "FEMALE"],
};

/** The member list and its export read the same filters, so a file always matches the screen. */
export function memberFilter(params: Record<string, string | string[] | undefined>) {
  const values: Values = {};
  for (const n of NAMES) {
    const v = params[n];
    if (typeof v === "string" && v.trim() && (ALLOWED[n]?.includes(v) ?? true)) values[n] = v.trim().slice(0, 160);
  }
  const has = (s: string) => ({ contains: s, mode: "insensitive" as const });
  const where = {
    status: values.status,
    level: values.level,
    className: values.className,
    school: values.school ? has(values.school) : undefined,
    person: { ward: values.ward, gender: values.gender },
    OR: values.q ? [{ person: { fullName: has(values.q) } }, { memberNo: has(values.q) }, { reference: has(values.q) }] : undefined,
  } as Prisma.MembershipWhereInput;
  return { where, values };
}

export const toQuery = (values: Record<string, string | undefined>) => new URLSearchParams(Object.entries(values).filter((e): e is [string, string] => !!e[1])).toString();

/** A group to send a message to. Leaves out the name search, which would pick out one person. */
export function audienceFilter(params: Record<string, string | string[] | undefined>) {
  const { where, values } = memberFilter({ ...params, q: undefined, status: undefined });
  const words = [
    values.level && LEVEL_LABELS[values.level as Level][0],
    values.className,
    values.ward && `Yakasai ${values.ward}`,
    values.gender && (values.gender === "MALE" ? "Male" : "Female"),
    values.school && `school: ${values.school}`,
  ].filter(Boolean);
  return { where, values, label: words.join(", ") || "All verified members" };
}

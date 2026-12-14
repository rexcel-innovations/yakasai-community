import { parsePhoneNumberFromString } from "libphonenumber-js";
import { z } from "zod";
import { ageOn, CLASSES, EXAMS, INSTITUTION_TYPES, LEVELS, needsGuardian, STREAMS, SUB_AREAS, type Level } from "./study";

export { currentSession, lagosToday } from "./study";

// Server-side validation. Messages are codes, translated with ERROR_TEXT in study.ts.

const text = (max: number) => z.string("required").trim().min(1, "required").max(max, "tooLong");
const optional = (max: number) => z.string().trim().max(max, "tooLong").optional().transform((v) => v || undefined);
const checked = z.literal("on", "consent");
const flag = z.literal("on").optional().transform((v) => v === "on");

const phone = z.string("required").trim().min(1, "required").transform((v, ctx) => {
  const p = parsePhoneNumberFromString(v, "NG");
  if (!p?.isValid()) {
    ctx.addIssue({ code: "custom", message: "phone" });
    return z.NEVER;
  }
  return p.number as string;
});
const maybe = <S extends z.ZodType>(s: S) => z.preprocess((v) => (typeof v === "string" && v.trim() === "" ? undefined : v), s.optional());
const year = z.coerce.number("required").int("required").min(2020, "year").max(2045, "year");

const choice = <const V extends readonly [string, ...string[]]>(values: V) => z.enum(values, "required");
const base = { school: text(160) };

/** The fields that depend on the level of study. */
export const studySchema = z.discriminatedUnion("level", [
  z.object({ level: z.literal("PRE_SCHOOL"), ...base, className: choice(CLASSES.PRE_SCHOOL) }),
  z.object({ level: z.literal("PRIMARY"), ...base, className: choice(CLASSES.PRIMARY), islamiyya: optional(160) }),
  z.object({ level: z.literal("JUNIOR_SECONDARY"), ...base, className: choice(CLASSES.JUNIOR_SECONDARY) }),
  z.object({
    level: z.literal("SENIOR_SECONDARY"), ...base, className: choice(CLASSES.SENIOR_SECONDARY),
    stream: choice(STREAMS), exams: z.array(z.enum(EXAMS)).default([]),
  }),
  z.object({
    level: z.literal("TERTIARY"), ...base, className: choice(CLASSES.TERTIARY),
    institutionType: choice(INSTITUTION_TYPES), course: text(120), matricNumber: optional(40), graduationYear: year,
  }),
  z.object({
    level: z.literal("POSTGRADUATE"), ...base, className: choice(CLASSES.POSTGRADUATE),
    field: text(120), completionYear: year, mentor: flag,
  }),
], "required");
export type Study = z.infer<typeof studySchema>;

const personSchema = z.object({
  fullName: text(120).refine((v) => v.includes(" "), "fullName"),
  gender: choice(["MALE", "FEMALE"]),
  dateOfBirth: z.iso.date("required"),
  bornInYakasai: checked,
  ward: choice(["A", "B"]),
  subArea: choice(SUB_AREAS),
  street: text(120),
  houseNumber: optional(30),
  compound: optional(120),
  phone: maybe(phone),
  email: maybe(z.email("email").max(254)),
  guardianName: optional(120),
  guardianRelationship: optional(40),
  guardianPhone: maybe(phone),
  guardianEmail: maybe(z.email("email").max(254)),
  skills: optional(300),
  supportNeeded: optional(300),
  volunteer: flag,
  directoryOptIn: flag,
  dataConsent: checked,
  guardianConsent: z.literal("on").optional(),
});

export type FieldErrors = Record<string, string>;

export function fieldErrors(error: z.ZodError): FieldErrors {
  const out: FieldErrors = {};
  for (const issue of error.issues) out[String(issue.path[0] ?? "form")] ??= issue.message;
  return out;
}

export function formObject(form: FormData) {
  const o: Record<string, unknown> = {};
  for (const [k, v] of form.entries()) if (typeof v === "string") o[k] = v;
  o.exams = form.getAll("exams");
  return o;
}

export function parseRegistration(raw: Record<string, unknown>, today: string) {
  const person = personSchema.safeParse(raw);
  const study = studySchema.safeParse(raw);
  const errors: FieldErrors = { ...(study.error ? fieldErrors(study.error) : {}), ...(person.error ? fieldErrors(person.error) : {}) };

  const dob = typeof raw.dateOfBirth === "string" ? raw.dateOfBirth : "";
  if (!errors.dateOfBirth && (dob > today || ageOn(dob, today) > 100 || ageOn(dob, today) < 1)) errors.dateOfBirth = "dob";

  const guardian = LEVELS.includes(raw.level as Level) && needsGuardian(raw.level as Level, dob, today);
  const blank = (k: string) => typeof raw[k] !== "string" || !(raw[k] as string).trim();
  if (guardian) {
    for (const k of ["guardianName", "guardianRelationship", "guardianPhone"]) if (blank(k)) errors[k] ??= "required";
    if (raw.guardianConsent !== "on") errors.guardianConsent ??= "consent";
  } else if (blank("phone")) errors.phone ??= "required";

  if (Object.keys(errors).length || !person.success || !study.success) return { ok: false as const, errors };
  return { ok: true as const, person: person.data, study: study.data, guardian };
}

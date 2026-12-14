"use server";
import { refresh } from "next/cache";
import { redirect } from "next/navigation";
import { after } from "next/server";
import { z } from "zod";
import { FIELD_VALUES } from "@/lib/mentorship";
import { parsePhoneNumberFromString } from "libphonenumber-js";
import type { ActionState } from "@/lib/action-state";
import { isLang, tr, type Lang } from "@/lib/i18n";
import { fieldErrors, formObject, lagosToday, parseRegistration, studySchema } from "@/lib/registration";
import { registrationOpen } from "../content";
import { checkPassword } from "../crypto";
import { db } from "../db";
import { currentMember, endMemberSession, startMemberSession } from "../member-auth";
import { joinEvent, leaveEvent } from "../events";
import { activateMember, createRegistration, findByReference, updateStudy } from "../members";
import { drain, notify } from "../outbox";
import { portrait } from "../photos";
import { allow, clientKey } from "../rate-limit";

const str = (form: FormData, k: string) => String(form.get(k) ?? "").trim();
const langOf = (form: FormData): Lang => {
  const v = str(form, "lang");
  return isLang(v) ? v : "en";
};

const tooMany = (lang: Lang): ActionState => ({
  message: tr(lang)("Too many attempts. Wait a while, then try again.", "An yi ƙoƙari da yawa. Jira kaɗan, sannan a sake gwadawa."),
});
const checkFields = (lang: Lang, errors: Record<string, string>): ActionState => ({
  errors,
  message: tr(lang)("Some answers need attention. They are marked on the form.", "Akwai amsoshin da ke buƙatar gyara. An nuna su a cikin fom ɗin."),
});

export async function register(_: ActionState, form: FormData): Promise<ActionState> {
  const lang = langOf(form);
  const t = tr(lang);
  // "website" is hidden from people, so only bots fill it.
  if (str(form, "website")) return { message: t("The form could not be sent.", "Ba a iya aika fom ɗin ba.") };
  if (!(await registrationOpen())) return { message: t("Registration has not opened yet.", "Ba a buɗe rajista ba tukuna.") };
  const parsed = parseRegistration(formObject(form), lagosToday());
  if (!parsed.ok) return checkFields(lang, parsed.errors);
  // Generous, because many phones on one mobile network share an address.
  if (!(await allow(`register:${await clientKey()}`, 100, 3600))) return tooMany(lang);

  let photo: Uint8Array<ArrayBuffer> | null = null;
  const file = form.get("photo");
  if (file instanceof File && file.size > 0) {
    photo = await portrait(file);
    if (!photo) return checkFields(lang, { photo: "photo" });
  }
  const reference = await createRegistration(parsed, photo, lang);
  after(async () => {
    await notify("received", { reference });
    await drain();
  });
  return { ok: true, reveal: { label: "reference", value: reference } };
}

export async function lookupStatus(_: ActionState, form: FormData): Promise<ActionState> {
  const lang = langOf(form);
  const t = tr(lang);
  if (!(await allow(`status:${await clientKey()}`, 60, 900))) return tooMany(lang);
  const m = await findByReference(str(form, "reference"), str(form, "dateOfBirth"));
  if (!m) return { message: t("No registration matches that reference number and date of birth.", "Babu rajistar da ta dace da wannan lamba da ranar haihuwa.") };
  if (m.status === "PENDING") return { ok: true, message: t("Received. A YAKSA officer has not verified it yet.", "An karɓa. Jami'in YAKSA bai tantance ta ba tukuna.") };
  if (m.status === "REJECTED") return { ok: true, message: t("YAKSA could not verify this registration. Speak to the YAKSA Secretary.", "YAKSA ba ta iya tantance wannan rajista ba. Tuntuɓi Sakataren YAKSA.") };
  return {
    ok: true,
    message: m.passwordHash
      ? t(`Verified. Member ID: ${m.memberNo}. Sign in to see the card.`, `An tantance. Lambar memba: ${m.memberNo}. Shiga domin ganin katin.`)
      : t(
          `Verified. Member ID: ${m.memberNo}. Collect the activation code from the YAKSA officer, then set up the login.`,
          `An tantance. Lambar memba: ${m.memberNo}. Karɓi lambar buɗe asusu daga jami'in YAKSA, sannan a buɗe asusun.`,
        ),
  };
}

export async function memberLogin(_: ActionState, form: FormData): Promise<ActionState> {
  const lang = langOf(form);
  const memberNo = str(form, "memberNo").toUpperCase().slice(0, 20);
  if (!(await allow(`mlogin-ip:${await clientKey()}`, 200, 900)) || !(await allow(`mlogin:${memberNo}`, 10, 900))) return tooMany(lang);
  const m = await db.membership.findFirst({ where: { memberNo, status: "VERIFIED" }, select: { id: true, passwordHash: true } });
  const good = await checkPassword(m?.passwordHash, String(form.get("password") ?? "").slice(0, 200));
  if (!good || !m) return { message: tr(lang)("The member ID or password is wrong.", "Lambar memba ko kalmar sirri ba daidai ba ce.") };
  await startMemberSession(m.id);
  redirect(`/${lang}/yaksa/member`);
}

export async function activate(_: ActionState, form: FormData): Promise<ActionState> {
  const lang = langOf(form);
  const t = tr(lang);
  const memberNo = str(form, "memberNo").toUpperCase().slice(0, 20);
  const password = String(form.get("password") ?? "");
  if (password.length < 10 || password.length > 200) return { message: t("Choose a password of at least 10 characters.", "Zaɓi kalmar sirri mai haruffa 10 ko fiye.") };
  if (password !== form.get("confirm")) return { message: t("The two passwords do not match.", "Kalmomin sirrin biyu ba su dace ba.") };
  if (!(await allow(`activate-ip:${await clientKey()}`, 200, 900)) || !(await allow(`activate:${memberNo}`, 10, 900))) return tooMany(lang);
  const id = await activateMember(memberNo, str(form, "code"), password);
  if (!id) return { message: t("That member ID and activation code do not match, or the code has expired.", "Lambar memba da lambar buɗe asusu ba su dace ba, ko lambar ta ƙare.") };
  await startMemberSession(id);
  redirect(`/${lang}/yaksa/member`);
}

export async function memberLogout(form: FormData) {
  const lang = langOf(form);
  await endMemberSession();
  redirect(`/${lang}/yaksa`);
}

export async function updateMyStudy(_: ActionState, form: FormData): Promise<ActionState> {
  const lang = langOf(form);
  const me = await currentMember();
  if (!me) redirect(`/${lang}/yaksa/login`);
  const study = studySchema.safeParse(formObject(form));
  if (!study.success) return checkFields(lang, fieldErrors(study.error));
  await updateStudy(me.id, study.data);
  return { ok: true, message: tr(lang)("Saved for this session.", "An adana na wannan zangon karatu.") };
}

/** The member's own choice to stop or restart messages sent to groups. */
export async function setMessages(_: ActionState, form: FormData): Promise<ActionState> {
  const lang = langOf(form);
  const t = tr(lang);
  const me = await currentMember();
  if (!me) redirect(`/${lang}/yaksa/login`);
  const messagesOff = form.get("intent") === "stop";
  await db.membership.update({ where: { id: me.id }, data: { messagesOff } });
  refresh();
  return { ok: true, message: messagesOff ? t("You will not get group messages.", "Ba za a ƙara aika maka saƙonnin ƙungiya ba.") : t("You will get group messages.", "Za a riƙa aika maka saƙonnin ƙungiya.") };
}

const messageSchema = z.object({
  name: z.string().trim().min(1, "required").max(120, "tooLong"),
  contact: z.string().trim().min(1, "required").max(254, "tooLong"),
  body: z.string().trim().min(1, "required").max(3000, "tooLong"),
  page: z.string().max(80).optional(),
});

export async function sendMessage(_: ActionState, form: FormData): Promise<ActionState> {
  const lang = langOf(form);
  const t = tr(lang);
  if (str(form, "website")) return { message: t("The message could not be sent.", "Ba a iya aika saƙon ba.") };
  const parsed = messageSchema.safeParse(formObject(form));
  if (!parsed.success) return checkFields(lang, fieldErrors(parsed.error));
  if (!(await allow(`message:${await clientKey()}`, 60, 3600))) return tooMany(lang);
  const { page, ...rest } = parsed.data;
  await db.message.create({ data: { ...rest, page: page || null, kind: page ? "CORRECTION" : "CONTACT" } });
  return { ok: true, message: t("Sent. Thank you.", "An aika. Mun gode.") };
}

// ---------- Events ----------

export async function eventPlace(_: ActionState, form: FormData): Promise<ActionState> {
  const lang = langOf(form);
  const t = tr(lang);
  const me = await currentMember();
  if (!me) redirect(`/${lang}/yaksa/login`);
  const postId = str(form, "postId");
  if (!z.uuid().safeParse(postId).success) return { message: t("Event not found.", "Ba a sami taron ba.") };
  if (form.get("intent") === "leave") {
    await leaveEvent(postId, me.id);
    refresh();
    return { ok: true, message: t("Your place is cancelled.", "An soke wurinka.") };
  }
  const r = await joinEvent(postId, me.id);
  refresh();
  if (r === "joined") return { ok: true, message: t("You are registered. Bring your member card.", "An yi maka rajista. Ka zo da katin memba.") };
  return { message: r === "full" ? t("All places are taken.", "Wurare sun cika.") : t("Registration for this event is closed.", "An rufe rajistar wannan taro.") };
}

// ---------- Mentorship ----------

const mentorSchema = z.object({
  fullName: z.string().trim().min(3, "required").max(120, "tooLong"),
  gender: z.enum(["MALE", "FEMALE"], "required"),
  phone: z.string().trim().min(1, "required"),
  email: z.union([z.literal("").transform(() => undefined), z.email("email").max(254)]).optional(),
  field: z.string().refine((v) => FIELD_VALUES.includes(v), "required"),
  occupation: z.string().trim().min(1, "required").max(160, "tooLong"),
  about: z.string().trim().max(1000, "tooLong").optional(),
  capacity: z.coerce.number("required").int("required").min(1, "required").max(5, "required"),
  consent: z.literal("on", "consent"),
});

export async function offerToMentor(_: ActionState, form: FormData): Promise<ActionState> {
  const lang = langOf(form);
  const t = tr(lang);
  if (str(form, "website")) return { message: t("The form could not be sent.", "Ba a iya aika fom ɗin ba.") };
  const p = mentorSchema.safeParse(formObject(form));
  const errors = p.success ? {} : fieldErrors(p.error);
  const phone = parsePhoneNumberFromString(str(form, "phone"), "NG");
  if (!phone?.isValid()) errors.phone = "phone";
  if (!p.success || !phone?.isValid()) return checkFields(lang, errors);
  if (!(await allow(`mentor:${await clientKey()}`, 30, 3600))) return tooMany(lang);
  await db.mentor.create({
    data: {
      fullName: p.data.fullName, gender: p.data.gender, email: p.data.email, field: p.data.field, occupation: p.data.occupation, about: p.data.about, capacity: p.data.capacity,
      phone: phone.number, consentAt: new Date(),
    },
  });
  return { ok: true, message: t("Thank you. A YAKSA officer will call you before any student is matched with you.", "Mun gode. Jami'in YAKSA zai kira ka kafin a haɗa ka da wani ɗalibi.") };
}

export async function askForMentor(_: ActionState, form: FormData): Promise<ActionState> {
  const lang = langOf(form);
  const t = tr(lang);
  const me = await currentMember();
  if (!me) redirect(`/${lang}/yaksa/login`);
  const field = str(form, "field");
  const goal = str(form, "goal").slice(0, 1000);
  if (!FIELD_VALUES.includes(field) || !goal) return checkFields(lang, { ...(FIELD_VALUES.includes(field) ? {} : { field: "required" }), ...(goal ? {} : { goal: "required" }) });
  const { count } = await db.mentorRequest.createMany({ data: { membershipId: me.id, field, goal }, skipDuplicates: true });
  if (!count) return { message: t("You already have a request waiting.", "Kana da buƙata da ke jira.") };
  refresh();
  return { ok: true, message: t("Sent. A YAKSA officer will look for the right mentor.", "An aika. Jami'in YAKSA zai nemo jagoran da ya dace.") };
}

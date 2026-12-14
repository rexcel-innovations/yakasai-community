import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { PageHead } from "@/components/content";
import { ActionForm, CheckField, Choices, SelectField, TextArea, TextField, Trap } from "@/components/form";
import { isLang, tr } from "@/lib/i18n";
import { FIELDS } from "@/lib/mentorship";
import { offerToMentor } from "@/server/actions/public";

export async function generateMetadata({ params }: PageProps<"/[lang]/yaksa/mentor">): Promise<Metadata> {
  const { lang } = await params;
  return isLang(lang) ? { title: tr(lang)("Become a mentor", "Zama jagora") } : {};
}

export default async function MentorPage({ params }: PageProps<"/[lang]/yaksa/mentor">) {
  const { lang } = await params;
  if (!isLang(lang)) notFound();
  const t = tr(lang);
  return (
    <>
      <PageHead title={t("Become a mentor", "Zama jagora")} summary={t("Help a Yakasai student choose a course, prepare for exams or start work.", "Taimaka wa ɗalibin Yakasai ya zaɓi fannin karatu, ya shirya jarrabawa ko ya fara aiki.")} />
      <section className="band">
        <p>{t("YAKSA matches mentors with verified members. An officer calls you first. Meetings with students under 18 are always arranged through a parent or guardian.", "YAKSA tana haɗa jagorori da mambobin da aka tantance. Jami'i zai fara kiran ka. Ana shirya ganawa da ɗalibi ɗan ƙasa da shekara 18 ta hannun iyayensa ko mai kula da shi.")}</p>
        <p>{t("Are you a student looking for a mentor? Ask from your member page.", "Kai ɗalibi ne da ke neman jagora? Nema daga shafinka na memba.")} <Link href={`/${lang}/yaksa/member`}>{t("Open my member page", "Buɗe shafina")}</Link></p>
        <div style={{ marginTop: 32 }}>
          <ActionForm action={offerToMentor} lang={lang} submit={t("Offer to mentor", "Aika tayi")}>
            <Trap />
            <TextField name="fullName" label={t("Full name", "Cikakken suna")} autoComplete="name" maxLength={120} required />
            <Choices name="gender" label={t("Gender", "Jinsi")} options={[["MALE", t("Male", "Namiji")], ["FEMALE", t("Female", "Mace")]]} required />
            <div className="two">
              <TextField name="phone" label={t("Phone", "Waya")} type="tel" autoComplete="tel" maxLength={30} required />
              <TextField name="email" label={t("Email", "Imel")} type="email" autoComplete="email" maxLength={254} />
            </div>
            <SelectField name="field" label={t("Your field", "Fanninka")} options={FIELDS.map(([v, en, ha]) => [v, t(en, ha)])} required />
            <TextField name="occupation" label={t("Your work, and where", "Aikinka, da inda kake yi")} maxLength={160} required />
            <TextArea name="about" label={t("What can you help with?", "Da me za ka iya taimakawa?")} maxLength={1000} />
            <SelectField name="capacity" label={t("How many students at once?", "Ɗalibai nawa a lokaci guda?")} options={["1", "2", "3", "4", "5"].map((n) => [n, n])} defaultValue="2" required />
            <CheckField name="consent" label={t("YAKSA may keep these details, and give my name, work and phone number to a student it matches with me, or to their guardian.", "YAKSA za ta iya adana waɗannan bayanan, ta kuma ba da sunana, aikina da lambar wayata ga ɗalibin da ta haɗa da ni, ko mai kula da shi.")} required />
            <p className="hint"><Link href={`/${lang}/privacy`}>{t("Privacy policy", "Manufar sirri")}</Link></p>
          </ActionForm>
        </div>
      </section>
    </>
  );
}

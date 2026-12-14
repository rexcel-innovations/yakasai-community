import type { Metadata } from "next";
import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { PageHead } from "@/components/content";
import { ActionForm, TextField } from "@/components/form";
import { isLang, tr } from "@/lib/i18n";
import { memberLogin } from "@/server/actions/public";
import { currentMember } from "@/server/member-auth";

export const metadata: Metadata = { title: "Member sign-in" };

export default async function LoginPage({ params }: PageProps<"/[lang]/yaksa/login">) {
  const { lang } = await params;
  if (!isLang(lang)) notFound();
  if (await currentMember()) redirect(`/${lang}/yaksa/member`);
  const t = tr(lang);
  return (
    <>
      <PageHead title={t("Member sign-in", "Shigar memba")} summary={t("For school pupils, the parent or guardian signs in.", "Ga 'yan makaranta, iyaye ko mai kula ne zai shiga.")} />
      <section className="band">
        <div>
          <ActionForm action={memberLogin} lang={lang} submit={t("Sign in", "Shiga")}>
            <TextField name="memberNo" label={t("Member ID", "Lambar memba")} placeholder="YAKSA-27-00001" autoCapitalize="characters" autoComplete="username" required />
            <TextField name="password" label={t("Password", "Kalmar sirri")} type="password" autoComplete="current-password" required />
          </ActionForm>
          <p style={{ marginTop: 28 }}><Link href={`/${lang}/yaksa/activate`}>{t("First time here? Use your activation code", "Karon farko? Yi amfani da lambar buɗe asusu")}</Link></p>
          <p>{t("Forgot the password? Ask the YAKSA Secretary for a new activation code.", "Ka manta kalmar sirri? Nemi sabuwar lamba daga Sakataren YAKSA.")}</p>
        </div>
      </section>
    </>
  );
}

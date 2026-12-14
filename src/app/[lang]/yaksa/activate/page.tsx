import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { PageHead } from "@/components/content";
import { ActionForm, TextField } from "@/components/form";
import { isLang, tr } from "@/lib/i18n";
import { activate } from "@/server/actions/public";

export const metadata: Metadata = { title: "Open a member account" };

export default async function ActivatePage({ params }: PageProps<"/[lang]/yaksa/activate">) {
  const { lang } = await params;
  if (!isLang(lang)) notFound();
  const t = tr(lang);
  return (
    <>
      <PageHead title={t("Open your member account", "Buɗe asusun memba")} summary={t("Use the code from the YAKSA officer. It works once, within 14 days.", "Yi amfani da lambar da jami'in YAKSA ya bayar. Tana aiki sau ɗaya, cikin kwana 14.")} />
      <section className="band">
        <div>
          <ActionForm action={activate} lang={lang} submit={t("Open account", "Buɗe asusu")}>
            <TextField name="memberNo" label={t("Member ID", "Lambar memba")} placeholder="YAKSA-27-00001" autoCapitalize="characters" autoComplete="username" required />
            <TextField name="code" label={t("Activation code", "Lambar buɗe asusu")} autoCapitalize="characters" autoComplete="one-time-code" required />
            <TextField name="password" label={t("New password", "Sabuwar kalmar sirri")} hint={t("At least 10 characters.", "Haruffa 10 ko fiye.")} type="password" autoComplete="new-password" required />
            <TextField name="confirm" label={t("New password again", "Sake rubuta kalmar sirri")} type="password" autoComplete="new-password" required />
          </ActionForm>
        </div>
      </section>
    </>
  );
}

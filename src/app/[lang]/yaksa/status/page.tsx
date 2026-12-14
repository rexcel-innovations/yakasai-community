import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { PageHead } from "@/components/content";
import { ActionForm, TextField } from "@/components/form";
import { isLang, tr } from "@/lib/i18n";
import { lookupStatus } from "@/server/actions/public";

export const metadata: Metadata = { title: "Check a registration" };

export default async function StatusPage({ params }: PageProps<"/[lang]/yaksa/status">) {
  const { lang } = await params;
  if (!isLang(lang)) notFound();
  const t = tr(lang);
  return (
    <>
      <PageHead title={t("Check a registration", "Duba rajista")} />
      <section className="band">
        <div>
          <ActionForm action={lookupStatus} lang={lang} submit={t("Check", "Duba")}>
            <TextField name="reference" label={t("Reference number", "Lambar rajista")} hint={t("It looks like YK-7F3K-92QD.", "Tana kama da YK-7F3K-92QD.")} autoCapitalize="characters" autoComplete="off" required />
            <TextField name="dateOfBirth" label={t("Student's date of birth", "Ranar haihuwar ɗalibi")} type="date" required />
          </ActionForm>
          <p style={{ marginTop: 28 }}><Link href={`/${lang}/yaksa/activate`}>{t("I have an activation code", "Ina da lambar buɗe asusu")}</Link></p>
        </div>
      </section>
    </>
  );
}

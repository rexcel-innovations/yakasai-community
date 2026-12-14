import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { PageHead, Soon } from "@/components/content";
import { RegistrationForm } from "@/components/registration-form";
import { isLang, tr } from "@/lib/i18n";
import { lagosToday } from "@/lib/study";
import { registrationOpen } from "@/server/content";

export const metadata: Metadata = { title: "YAKSA registration" };

export default async function RegisterPage({ params }: PageProps<"/[lang]/yaksa/register">) {
  const { lang } = await params;
  if (!isLang(lang)) notFound();
  const t = tr(lang);
  return (
    <>
      <PageHead title={t("Join YAKSA", "Shiga YAKSA")} summary={t("For students born in Yakasai who live there now. One form per student.", "Ga ɗaliban da aka haifa a Yakasai kuma suke zaune a can. Fom ɗaya ga kowane ɗalibi.")} />
      <section className="band">
        {(await registrationOpen()) ? <div><RegistrationForm lang={lang} today={lagosToday()} /></div> : <Soon lang={lang} en="Registration has not opened yet." ha="Ba a buɗe rajista ba tukuna." />}
      </section>
    </>
  );
}

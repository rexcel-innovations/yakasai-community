import type { Metadata } from "next";
import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { PageHead, Prose } from "@/components/content";
import { formatDate, formatTime, isLang, tr } from "@/lib/i18n";
import { getElections } from "@/server/elections";
import { currentMember } from "@/server/member-auth";

export const metadata: Metadata = { title: "YAKSA elections" };

export default async function Elections({ params }: PageProps<"/[lang]/yaksa/elections">) {
  const { lang } = await params;
  if (!isLang(lang)) notFound();
  if (!(await currentMember())) redirect(`/${lang}/yaksa/login`);
  const t = tr(lang);
  const elections = await getElections();
  const when = (d: Date) => `${formatDate(d, lang)}, ${formatTime(d)}`;
  return (
    <>
      <PageHead title={t("YAKSA elections", "Zaɓukan YAKSA")} summary={t("Notices, candidates and results, for members.", "Sanarwa, 'yan takara da sakamako, domin mambobi.")} />
      <section className="band">
        <p><Link href={`/${lang}/yaksa/member`}>{t("My membership", "Shafina")}</Link></p>
        {elections.length === 0 && <p>{t("No election has been announced.", "Ba a sanar da wani zaɓe ba.")}</p>}
        {elections.map((e) => (
          <article className="group" key={e.id}>
            <h2>{t(e.titleEn, e.titleHa)}</h2>
            <p className="when">
              {t("Election:", "Ranar zaɓe:")} {when(e.heldAt)}{e.location && ` · ${e.location}`}
              {e.nominationsClose && <><br />{t("Nominations close:", "Rufe karɓar takara:")} {when(e.nominationsClose)}</>}
            </p>
            <Prose>{t(e.noticeEn, e.noticeHa)}</Prose>
            {e.offices.length > 0 && <h3 style={{ margin: "32px 0 12px" }}>{e.stage === "RESULTS" ? t("Results", "Sakamako") : t("Candidates", "'Yan takara")}</h3>}
            <ul className="list">
              {e.offices.map((standing) => (
                <li key={standing[0].officeEn}>
                  <h4>{t(standing[0].officeEn, standing[0].officeHa)}</h4>
                  <ul className="standing">
                    {standing.map((c) => (
                      <li key={c.id}>
                        <strong>{c.name}</strong>
                        {c.elected && <> <span className="tag good">{t("Elected", "An zaɓa")}</span></>}
                        {c.votes !== null && <p className="when">{t("Votes:", "Ƙuri'u:")} {c.votes.toLocaleString("en-NG")}</p>}
                        {(c.statementEn || c.statementHa) && <p>{t(c.statementEn || c.statementHa!, c.statementHa || c.statementEn!)}</p>}
                      </li>
                    ))}
                  </ul>
                </li>
              ))}
            </ul>
          </article>
        ))}
      </section>
    </>
  );
}

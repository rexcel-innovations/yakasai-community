import type { Metadata } from "next";
import { notFound } from "next/navigation";
import type { ReactNode } from "react";
import { DraftNote, LeadPhoto, Leaders, NotReady, PageFoot, PageHead, PostList, Projects, Prose, Soon } from "@/components/content";
import { isLang, tr, type Lang } from "@/lib/i18n";
import { YAKSA_NAV } from "@/lib/nav";
import { getPage, getPosts } from "@/server/content";

const SECTIONS: Record<string, (lang: Lang) => ReactNode> = {
  leadership: (lang) => <Leaders lang={lang} organisation="YAKSA" />,
  "past-leaders": (lang) => <Leaders lang={lang} organisation="YAKSA" past />,
  trustees: (lang) => <Leaders lang={lang} organisation="YAKSA_BOT" />,
  projects: (lang) => <Projects lang={lang} organisations={["YAKSA"]} />,
};

export async function generateMetadata({ params }: PageProps<"/[lang]/yaksa/[slug]">): Promise<Metadata> {
  const { lang, slug } = await params;
  const item = YAKSA_NAV.find(([p]) => p === `yaksa/${slug}`);
  return item && isLang(lang) ? { title: `${tr(lang)(item[1], item[2])} | YAKSA` } : {};
}

export default async function PortalPage({ params }: PageProps<"/[lang]/yaksa/[slug]">) {
  const { lang, slug } = await params;
  if (!isLang(lang)) notFound();
  const t = tr(lang);

  if (slug === "news" || slug === "opportunities") {
    const opportunities = slug === "opportunities";
    const posts = await getPosts(opportunities ? { kinds: ["OPPORTUNITY"] } : { yaksa: true });
    return (
      <>
        <PageHead
          title={opportunities ? t("Opportunities", "Damammaki") : t("YAKSA news and events", "Labarai da tarukan YAKSA")}
          summary={opportunities ? t("Scholarships, internships, competitions and admission deadlines.", "Tallafin karatu, horo, gasa da wa'adin shiga makaranta.") : undefined}
        />
        <section className="band">{posts.length ? <PostList lang={lang} posts={posts} /> : <Soon lang={lang} en="Nothing has been posted yet." ha="Ba a saka komai ba tukuna." />}</section>
      </>
    );
  }

  const page = await getPage(`yaksa/${slug}`);
  if (!page) {
    const item = YAKSA_NAV.find(([p]) => p === `yaksa/${slug}`);
    if (!item) notFound();
    return <NotReady lang={lang} title={t(item[1], item[2])} />;
  }
  const body = t(page.bodyEn, page.bodyHa);
  return (
    <>
      {page.status === "DRAFT" && <DraftNote lang={lang} />}
      <PageHead title={t(page.titleEn, page.titleHa)} summary={t(page.summaryEn, page.summaryHa)} />
      <section className="band">
        <LeadPhoto lang={lang} photo={page.photo} />
        <Prose>{body}</Prose>
        {!body && !SECTIONS[slug] && <Soon lang={lang} en="YAKSA is gathering the records for this page." ha="YAKSA tana tattara bayanan wannan shafi." />}
        {SECTIONS[slug] && <div style={{ marginTop: body ? 36 : 0 }}>{SECTIONS[slug](lang)}</div>}
        <div style={{ marginTop: 48 }}><PageFoot lang={lang} page={page} /></div>
      </section>
    </>
  );
}

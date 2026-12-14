import type { Metadata } from "next";
import { notFound } from "next/navigation";
import type { ReactNode } from "react";
import { CommunityMap } from "@/components/community-map";
import { DraftNote, Institutions, LeadPhoto, Leaders, NotReady, PageFoot, PageHead, PostList, Profiles, Projects, Prose, Soon } from "@/components/content";
import { ActionForm, TextArea, TextField, Trap } from "@/components/form";
import { Gallery } from "@/components/gallery";
import { isLang, tr, type Lang } from "@/lib/i18n";
import { COMMUNITY_NAV } from "@/lib/nav";
import { sendMessage } from "@/server/actions/public";
import { getPage, getPhotos, getPosts } from "@/server/content";

async function GallerySection({ lang }: { lang: Lang }) {
  const photos = await getPhotos();
  if (!photos.length) return <Soon lang={lang} en="Photos appear here once the people in them agree." ha="Hotuna za su bayyana a nan da zarar mutanen da ke ciki sun amince." />;
  return (
    <Gallery
      lang={lang}
      items={photos.map((p) => ({ id: p.id, caption: tr(lang)(p.captionEn, p.captionHa), detail: [p.taken, p.credit && `${tr(lang)("Photo:", "Hoto:")} ${p.credit}`].filter(Boolean).join(" · "), videoUrl: p.videoUrl, width: p.width, height: p.height }))}
    />
  );
}

/** The live lists each page shows under its text. */
const SECTIONS: Record<string, (lang: Lang) => ReactNode> = {
  geography: (lang) => <CommunityMap lang={lang} />,
  gallery: (lang) => <GallerySection lang={lang} />,
  governance: (lang) => <Profiles lang={lang} groups={[{ group: "WARD_HEAD", en: "Ward Heads", ha: "Masu Unguwa" }]} />,
  titles: (lang) => <Profiles lang={lang} groups={[{ group: "TITLE_HOLDER", en: "Title holders", ha: "Masu sarauta" }]} />,
  "notable-people": (lang) => (
    <Profiles
      lang={lang}
      groups={[
        { group: "BUSINESS", en: "Business leaders", ha: "'Yan kasuwa" },
        { group: "SCHOLAR", en: "Scholars", ha: "Malamai" },
        { group: "PROFESSIONAL", en: "Professionals", ha: "Ƙwararru" },
        { group: "PUBLIC_OFFICE", en: "Public office holders", ha: "Masu muƙamin gwamnati" },
      ]}
    />
  ),
  "islamic-scholarship": (lang) => (
    <Institutions lang={lang} groups={[{ kind: "QURANIC_SCHOOL", en: "Qur'anic schools, past and present", ha: "Makarantun Allo, na da da na yanzu" }, { kind: "ISLAMIYYA", en: "Islamiyya schools", ha: "Makarantun Islamiyya" }]} />
  ),
  mosques: (lang) => <Institutions lang={lang} groups={[{ kind: "MOSQUE", en: "Mosques of Yakasai", ha: "Masallatan Yakasai" }]} />,
  education: (lang) => (
    <Institutions
      lang={lang}
      groups={[
        { kind: "SCHOOL", schoolType: "COMMUNITY", en: "Community and voluntary schools", ha: "Makarantun al'umma da na sa kai" },
        { kind: "SCHOOL", schoolType: "PUBLIC", en: "Public schools", ha: "Makarantun gwamnati" },
        { kind: "SCHOOL", schoolType: "PRIVATE", en: "Private schools", ha: "Makarantu masu zaman kansu" },
      ]}
    />
  ),
  health: (lang) => <Institutions lang={lang} groups={[{ kind: "CLINIC", en: "Clinics", ha: "Asibitoci" }]} />,
  development: (lang) => (
    <>
      <section className="group"><h2>{tr(lang)("Officers", "Jami'ai")}</h2><Leaders lang={lang} organisation="ZUMUNTA" /></section>
      <section className="group"><h2>{tr(lang)("Projects", "Ayyuka")}</h2><Projects lang={lang} organisations={["COMMUNITY", "ZUMUNTA", "Y_GIGA"]} /></section>
    </>
  ),
};

export async function generateMetadata({ params }: PageProps<"/[lang]/[slug]">): Promise<Metadata> {
  const { lang, slug } = await params;
  if (!isLang(lang)) return {};
  const t = tr(lang);
  const languages = { en: `/en/${slug}`, ha: `/ha/${slug}` };
  if (slug === "news") return { title: t("News and events", "Labarai da taruka"), alternates: { languages } };
  const page = await getPage(slug);
  return page ? { title: t(page.titleEn, page.titleHa), description: t(page.summaryEn, page.summaryHa), alternates: { languages } } : {};
}

export default async function CommunityPage({ params, searchParams }: PageProps<"/[lang]/[slug]">) {
  const { lang, slug } = await params;
  if (!isLang(lang)) notFound();
  const t = tr(lang);

  if (slug === "news") {
    const posts = await getPosts({});
    return (
      <>
        <PageHead title={t("News and events", "Labarai da taruka")} summary={t("Announcements, events, opportunities and condolences.", "Sanarwa, taruka, damammaki da ta'aziyya.")} />
        <section className="band">{posts.length ? <PostList lang={lang} posts={posts} /> : <Soon lang={lang} en="No news has been posted yet." ha="Ba a saka wani labari ba tukuna." />}</section>
      </>
    );
  }

  const page = await getPage(slug);
  if (!page) {
    const item = [...COMMUNITY_NAV, ["privacy", "Privacy policy", "Manufar sirri"] as const].find(([p]) => p === slug);
    if (!item) notFound();
    return <NotReady lang={lang} title={t(item[1], item[2])} />;
  }
  const about = (await searchParams).page;
  const aboutPage = typeof about === "string" ? about.slice(0, 80) : undefined;

  return (
    <>
      {page.status === "DRAFT" && <DraftNote lang={lang} />}
      <PageHead title={t(page.titleEn, page.titleHa)} summary={t(page.summaryEn, page.summaryHa)} />
      <section className="band">
        <LeadPhoto lang={lang} photo={page.photo} />
        <Prose>{t(page.bodyEn, page.bodyHa)}</Prose>
        {SECTIONS[slug] && <div style={{ marginTop: 44 }}>{SECTIONS[slug](lang)}</div>}
        {slug === "contact" && (
          <div style={{ marginTop: 32 }}>
            <ActionForm action={sendMessage} lang={lang} submit={t("Send message", "Aika saƙo")}>
              <Trap />
              {aboutPage && <input type="hidden" name="page" value={aboutPage} />}
              <TextField name="name" label={t("Your name", "Sunanka")} autoComplete="name" maxLength={120} required />
              <TextField name="contact" label={t("Phone or email, so we can reply", "Waya ko imel, domin mu ba da amsa")} maxLength={254} required />
              <TextArea
                name="body"
                label={aboutPage ? t("What should be corrected?", "Me ya kamata a gyara?") : t("Message", "Saƙo")}
                hint={aboutPage ? t(`About the page "${aboutPage}". Tell us your source if you can.`, `Game da shafin "${aboutPage}". Faɗa mana inda ka samo bayanin idan zai yiwu.`) : undefined}
                maxLength={3000}
                required
              />
            </ActionForm>
          </div>
        )}
        <div style={{ marginTop: 48 }}><PageFoot lang={lang} page={page} /></div>
      </section>
    </>
  );
}

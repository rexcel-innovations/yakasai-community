import Link from "next/link";
import { notFound } from "next/navigation";
import { PostList, ProjectView } from "@/components/content";
import { Skyline } from "@/components/skyline";
import { isLang, tr } from "@/lib/i18n";
import { COMMUNITY_NAV } from "@/lib/nav";
import { countInstitutions, getBanner, getFeaturedProject, getPosts } from "@/server/content";

const ABOUT: Record<string, [en: string, ha: string]> = {
  history: ["Three accounts of the name, and how one ward became two", "Labarai uku na asalin sunan, da yadda unguwa ta zama biyu"],
  geography: ["Wards, sub-areas and landmarks", "Unguwanni, ƙananan wurare da muhimman wurare"],
  governance: ["Ward Heads and the elected councillor", "Masu Unguwa da zaɓaɓɓen kansila"],
  titles: ["Holders of titles in the Kano Emirate", "Masu riƙe da sarauta a Masarautar Kano"],
  "notable-people": ["Business, scholarship and public service", "Kasuwanci, ilimi da hidimar jama'a"],
  "islamic-scholarship": ["Makarantun Allo and Islamiyya schools", "Makarantun Allo da na Islamiyya"],
  mosques: ["Where Yakasai prays", "Wuraren sallah a Yakasai"],
  education: ["Schools, and two full scholarship programmes", "Makarantu, da shirye-shiryen cikakken tallafi biyu"],
  health: ["Two community clinics and emergency help", "Asibitocin al'umma biyu da taimakon gaggawa"],
  economy: ["The market, tailoring, adire and building", "Kasuwa, ɗinki, adire da gini"],
  development: ["The Zumunta Association and its projects", "Ƙungiyar Zumunta da ayyukanta"],
  news: ["Announcements, events and condolences", "Sanarwa, taruka da ta'aziyya"],
  gallery: ["Yakasai in pictures, old and new", "Yakasai a hotuna, na da da na yanzu"],
  contact: ["Write to us", "Rubuto mana"],
};

export default async function Home({ params }: PageProps<"/[lang]">) {
  const { lang } = await params;
  if (!isLang(lang)) notFound();
  const t = tr(lang);
  const at = (p: string) => `/${lang}/${p}`;
  const [count, news, events, project, banner] = await Promise.all([
    countInstitutions(),
    getPosts({ kinds: ["NEWS", "OPPORTUNITY", "CONDOLENCE"], take: 3 }),
    getPosts({ kinds: ["EVENT"], upcoming: true, take: 3 }),
    getFeaturedProject(),
    getBanner(),
  ]);
  const facts: [number | string | undefined, string, string][] = [
    ["3,000+", t("homes", "gidaje"), "geography"],
    [2, t("wards, Yakasai A and B", "unguwanni, Yakasai A da B"), "governance"],
    [8, t("sub-areas", "ƙananan wurare"), "geography"],
    [count.SCHOOL, t("schools", "makarantu"), "education"],
    [count.MOSQUE, t("mosques listed so far", "masallatai da aka jera"), "mosques"],
    [count.CLINIC, t("community clinics", "asibitocin al'umma"), "health"],
  ];

  return (
    <>
      <section className={banner ? "hero photo" : "hero"}>
        {!banner && <Skyline />}
        <div>
          <h1>{t("Welcome to Yakasai", "Barka da zuwa Yakasai")}</h1>
          <p className="other" lang={lang === "en" ? "ha" : "en"}>{t("Barka da zuwa Yakasai, a cikin birnin Kano.", "Welcome to Yakasai, in the city of Kano.")}</p>
          <div className="row">
            <Link className="btn" href={at("history")}>{t("Discover Yakasai", "San Yakasai")}</Link>
            <Link className="btn line" href={at("yaksa/register")}>{t("Join YAKSA", "Shiga YAKSA")}</Link>
          </div>
        </div>
        {/* eslint-disable-next-line @next/next/no-img-element */}
        {banner && <img src={`/media/${banner.id}/large`} alt={t(banner.captionEn, banner.captionHa)} width={banner.width} height={banner.height} />}
      </section>

      <section className="band pale">
        <h2 className="vh">{t("Yakasai at a glance", "Yakasai a taƙaice")}</h2>
        <ul className="facts">
          {facts.filter(([n]) => n).map(([n, label, href]) => (
            <li key={label}><Link href={at(href)}><b>{n}</b><span>{label}</span></Link></li>
          ))}
        </ul>
      </section>

      {news.length > 0 && (
        <section className="band">
          <div className="band-head"><h2>{t("Latest news", "Sababbin labarai")}</h2><Link href={at("news")}>{t("All news", "Dukkan labarai")}</Link></div>
          <PostList lang={lang} posts={news} />
        </section>
      )}
      {events.length > 0 && (
        <section className="band pale">
          <div className="band-head"><h2>{t("Upcoming events", "Taruka masu zuwa")}</h2></div>
          <PostList lang={lang} posts={events} />
        </section>
      )}
      {project && (
        <section className="band tint">
          <div>
            <h2>{t(project.titleEn, project.titleHa)}</h2>
            <ProjectView lang={lang} project={project} />
            <Link className="btn" href={at("contact")}>{t("Support this project", "Tallafa wa wannan aiki")}</Link>
          </div>
        </section>
      )}

      <section className="band">
        <div className="band-head"><h2>{t("Know Yakasai", "San Yakasai")}</h2></div>
        <ul className="index">
          {COMMUNITY_NAV.map(([p, en, ha]) => (
            <li key={p}><Link href={at(p)} prefetch={false}><strong>{t(en, ha)}</strong><span>{t(...ABOUT[p])}</span></Link></li>
          ))}
        </ul>
      </section>

      <section className="band tint">
        <div className="split">
          <h2>{t("Every Yakasai student, from pre-school to PhD, belongs in YAKSA", "Kowane ɗalibin Yakasai, daga nazare zuwa digiri na uku, ya cancanci shiga YAKSA")}</h2>
          <div>
            <p>{t("Parents register school pupils. Older students register themselves.", "Iyaye ne ke yi wa 'yan makaranta rajista. Manyan ɗalibai suna yi wa kansu.")}</p>
            <div className="row">
              <Link className="btn" href={at("yaksa/register")}>{t("Register a student", "Yi wa ɗalibi rajista")}</Link>
              <Link className="btn line" href={at("yaksa")}>{t("About the portal", "Game da shafin YAKSA")}</Link>
            </div>
          </div>
        </div>
      </section>
    </>
  );
}

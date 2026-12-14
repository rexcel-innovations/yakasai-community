import Link from "next/link";
import Markdown from "react-markdown";
import type { GalleryPhoto, Institution, Page, Post, Project } from "@/generated/prisma/client";
import type { InstitutionKind, Organisation, ProfileGroup } from "@/generated/prisma/enums";
import { formatDate, formatTime, naira, tr, type Lang } from "@/lib/i18n";
import { getInstitutions, getLeaders, getProfiles, getProjects } from "@/server/content";

type L = { lang: Lang };
const pick = (lang: Lang, en: string | null, ha: string | null) => (lang === "ha" ? ha || en : en || ha) ?? "";

export const Prose = ({ children }: { children: string }) => (children ? <div className="prose"><Markdown>{children}</Markdown></div> : null);

type PhotoRef = Pick<GalleryPhoto, "id" | "status" | "captionEn" | "captionHa" | "taken" | "credit" | "width" | "height">;
type WithPhoto = { photo: PhotoRef | null };

/** The photo chosen for a person, place or project in a list. */
function Thumb({ lang, photo: p, face }: L & WithPhoto & { face?: boolean }) {
  if (p?.status !== "PUBLISHED") return null;
  // eslint-disable-next-line @next/next/no-img-element
  return <img className={face ? "thumb face" : "thumb"} src={`/media/${p.id}/small`} alt={pick(lang, p.captionEn, p.captionHa)} loading="lazy" width={p.width} height={p.height} />;
}

/** The photo at the top of a page or post, with its caption. */
export function LeadPhoto({ lang, photo: p }: L & WithPhoto) {
  if (p?.status !== "PUBLISHED") return null;
  const caption = pick(lang, p.captionEn, p.captionHa);
  const small = Math.round(p.width * Math.min(1, 480 / Math.max(p.width, p.height)));
  return (
    <figure className="lead">
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img src={`/media/${p.id}/large`} srcSet={`/media/${p.id}/small ${small}w, /media/${p.id}/large ${p.width}w`} sizes="(max-width: 800px) 100vw, 760px" alt={caption} width={p.width} height={p.height} />
      <figcaption>{[caption, p.taken, p.credit && `${tr(lang)("Photo:", "Hoto:")} ${p.credit}`].filter(Boolean).join(" · ")}</figcaption>
    </figure>
  );
}

export function PageHead({ title, summary }: { title: string; summary?: string }) {
  return (
    <div className="page-head">
      <h1>{title}</h1>
      {summary && <p>{summary}</p>}
    </div>
  );
}

export const DraftNote = ({ lang }: L) => (
  <p className="draft" style={{ margin: 0, maxWidth: "none" }}>{tr(lang)("Draft. Not yet approved.", "Daftari ne. Ba a amince da shi ba tukuna.")}</p>
);

export function PageFoot({ lang, page }: L & { page: Pick<Page, "slug" | "lastReviewedAt"> }) {
  const t = tr(lang);
  return (
    <p className="foot-note" style={{ maxWidth: "none" }}>
      {page.lastReviewedAt && <span>{t("Last reviewed", "An duba a")} {formatDate(page.lastReviewedAt, lang)}</span>}
      <Link href={`/${lang}/contact?page=${encodeURIComponent(page.slug)}`}>{t("Suggest a correction", "Ba da shawarar gyara")}</Link>
    </p>
  );
}

export const Soon = ({ lang, en, ha }: L & { en: string; ha: string }) => <p className="hint">{tr(lang)(en, ha)}</p>;

/** Shown for a real page the editorial board has not approved yet, so menus never lead to an error. */
export function NotReady({ lang, title }: L & { title: string }) {
  return (
    <>
      <meta name="robots" content="noindex" />
      <PageHead title={title} />
      <section className="band"><p>{tr(lang)("This page is being prepared. Please come back soon.", "Ana shirya wannan shafi. Da fatan za a dawo nan ba da jimawa ba.")}</p></section>
    </>
  );
}

function InstitutionItem({ lang, item }: L & { item: Institution & WithPhoto }) {
  const text = pick(lang, item.descriptionEn, item.descriptionHa);
  return (
    <li>
      <Thumb lang={lang} photo={item.photo} />
      <h3>{item.name}</h3>
      {text && <p>{text}</p>}
      {item.location && <p>{item.location}</p>}
      {item.contact && <p>{item.contact}</p>}
      {item.latitude !== null && item.longitude !== null && (
        <p><a href={`https://www.openstreetmap.org/?mlat=${item.latitude}&mlon=${item.longitude}#map=18/${item.latitude}/${item.longitude}`}>{tr(lang)("Open on a map", "Buɗe a taswira")}</a></p>
      )}
    </li>
  );
}

export async function Institutions({ lang, groups }: L & { groups: { kind: InstitutionKind; schoolType?: Institution["schoolType"]; en: string; ha: string }[] }) {
  const all = await getInstitutions([...new Set(groups.map((g) => g.kind))]);
  return groups.map((g) => {
    const items = all.filter((i) => i.kind === g.kind && (!g.schoolType || i.schoolType === g.schoolType));
    if (!items.length) return null;
    return (
      <section className="group" key={g.en}>
        <h2>{tr(lang)(g.en, g.ha)}</h2>
        <ul className="list">{items.map((i) => <InstitutionItem key={i.id} lang={lang} item={i} />)}</ul>
      </section>
    );
  });
}

export async function Profiles({ lang, groups }: L & { groups: { group: ProfileGroup; en: string; ha: string }[] }) {
  const all = await getProfiles(groups.map((g) => g.group));
  if (!all.length) return <Soon lang={lang} en="Profiles are added as each person, or their family, agrees." ha="Ana ƙara bayanan mutane yayin da kowannensu, ko iyalansa, suka amince." />;
  return groups.map((g) => {
    const people = all.filter((p) => p.group === g.group);
    if (!people.length) return null;
    return (
      <section className="group" key={g.group}>
        <h2>{tr(lang)(g.en, g.ha)}</h2>
        <ul className="list">
          {people.map((p) => (
            <li key={p.id}>
              <Thumb lang={lang} photo={p.photo} face />
              <h3>{p.deceased && tr(lang)("Late ", "Marigayi ")}{p.name}</h3>
              <p>{pick(lang, p.roleEn, p.roleHa)}</p>
              <Prose>{pick(lang, p.bioEn, p.bioHa)}</Prose>
            </li>
          ))}
        </ul>
      </section>
    );
  });
}

export async function Leaders({ lang, organisation, past = false }: L & { organisation: Organisation; past?: boolean }) {
  const leaders = await getLeaders(organisation, past);
  if (!leaders.length) return <Soon lang={lang} en="Names are added as each person agrees." ha="Ana ƙara sunaye yayin da kowa ya amince." />;
  return (
    <ul className="list">
      {leaders.map((l) => (
        <li key={l.id}>
          <Thumb lang={lang} photo={l.photo} face />
          <h3>{l.holder}</h3>
          <p>{pick(lang, l.officeEn, l.officeHa)}{l.startYear && `, ${l.startYear}${l.endYear ? `–${l.endYear}` : ""}`}</p>
          {(l.noteEn || l.noteHa) && <p>{pick(lang, l.noteEn, l.noteHa)}</p>}
        </li>
      ))}
    </ul>
  );
}

export function ProjectView({ lang, project: p }: L & { project: Project & WithPhoto }) {
  const t = tr(lang);
  return (
    <>
      <Thumb lang={lang} photo={p.photo} />
      <p>{pick(lang, p.summaryEn, p.summaryHa)}</p>
      <div className="bar" role="img" aria-label={t(`${p.progress}% complete`, `An kammala kashi ${p.progress}%`)}><i style={{ width: `${p.progress}%` }} /></div>
      <p className="when">
        {t(`${p.progress}% complete`, `An kammala kashi ${p.progress}%`)}
        {p.costNaira !== null && ` · ${t("Cost", "Kuɗi")} ${naira(p.costNaira)}`}
        {p.raisedNaira !== null && ` · ${t("Raised", "An tara")} ${naira(p.raisedNaira)}`}
      </p>
      {p.funders && <p>{t("Funded by", "Masu tallafi:")} {p.funders}</p>}
      {p.beneficiaries && <p>{t("Who benefits:", "Masu amfana:")} {p.beneficiaries}</p>}
    </>
  );
}

export async function Projects({ lang, organisations }: L & { organisations: Organisation[] }) {
  const projects = await getProjects(organisations);
  if (!projects.length) return <Soon lang={lang} en="Projects appear here once their records are confirmed." ha="Ayyuka za su bayyana a nan da zarar an tabbatar da bayanansu." />;
  return (
    <ul className="list">
      {projects.map((p) => (
        <li key={p.id}>
          <h3>{pick(lang, p.titleEn, p.titleHa)}{p.year && `, ${p.year}`}</h3>
          <ProjectView lang={lang} project={p} />
        </li>
      ))}
    </ul>
  );
}

export const postTitle = (p: Post, lang: Lang) => pick(lang, p.titleEn, p.titleHa);
export const postBody = (p: Post, lang: Lang) => pick(lang, p.bodyEn, p.bodyHa);

export function PostWhen({ lang, post }: L & { post: Post }) {
  const t = tr(lang);
  const kind = { NEWS: t("News", "Labari"), EVENT: t("Event", "Taro"), OPPORTUNITY: t("Opportunity", "Dama"), CONDOLENCE: t("Condolence", "Ta'aziyya") }[post.kind];
  const deadline = post.kind === "OPPORTUNITY";
  const date = post.happensAt ?? post.publishedAt;
  return (
    <p className="when">
      {kind}
      {date && ` · ${deadline && post.happensAt ? t("closes ", "za a rufe ") : ""}${formatDate(date, lang)}`}
      {post.kind === "EVENT" && post.happensAt && `, ${formatTime(post.happensAt)}`}
      {post.location && ` · ${post.location}`}
    </p>
  );
}

export function PostList({ lang, posts }: L & { posts: Post[] }) {
  return (
    <ul className="news">
      {posts.map((p) => (
        <li key={p.id}>
          <PostWhen lang={lang} post={p} />
          <h3><Link href={`/${lang}/news/${p.id}`}>{postTitle(p, lang)}</Link></h3>
        </li>
      ))}
    </ul>
  );
}

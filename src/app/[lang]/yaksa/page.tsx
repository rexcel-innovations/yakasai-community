import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { PostList } from "@/components/content";
import { MemberCard } from "@/components/member-card";
import { isLang, tr } from "@/lib/i18n";
import { YAKSA_NAV } from "@/lib/nav";
import { getPosts } from "@/server/content";

export const metadata: Metadata = { title: "YAKSA" };

export default async function PortalHome({ params }: PageProps<"/[lang]/yaksa">) {
  const { lang } = await params;
  if (!isLang(lang)) notFound();
  const t = tr(lang);
  const posts = await getPosts({ yaksa: true, take: 3 });
  return (
    <>
      <section className="portal-hero">
        <div>
          <div>
            <h1>{t("Yakasai Students Association", "Ƙungiyar Ɗaliban Yakasai")}</h1>
            <p>{t("One association for every student born and living in Yakasai, from pre-school to PhD.", "Ƙungiya ɗaya ga kowane ɗalibi da aka haifa kuma yake zaune a Yakasai, daga nazare zuwa digiri na uku.")}</p>
            <div className="row">
              <Link className="btn" href={`/${lang}/yaksa/register`}>{t("Register a student", "Yi wa ɗalibi rajista")}</Link>
              <Link className="btn line" href={`/${lang}/yaksa/status`}>{t("Check a registration", "Duba rajista")}</Link>
            </div>
          </div>
          <div>
            <MemberCard lang={lang} name={t("Your name here", "Sunanka a nan")} memberNo="YAKSA-00-00000" line={t("Sample card", "Samfurin kati")} qrText="https://yakasai.org" />
          </div>
        </div>
      </section>
      <section className="band">
        <h2 style={{ marginBottom: 28 }}>{t("How registration works", "Yadda ake yin rajista")}</h2>
        <ol className="steps">
          <li><h3>{t("Fill in the form", "Cike fom")}</h3><p>{t("A parent or guardian does this for school pupils and anyone under 18.", "Iyaye ko mai kula ne ke yi wa 'yan makaranta da wanda bai kai shekara 18 ba.")}</p></li>
          <li><h3>{t("Copy the reference number", "Rubuta lambar rajista")}</h3><p>{t("You need it to check the result.", "Za ku buƙace ta domin duba sakamako.")}</p></li>
          <li><h3>{t("A YAKSA officer verifies", "Jami'in YAKSA ya tantance")}</h3><p>{t("They confirm in person that the student was born in Yakasai and lives there.", "Zai tabbatar kai tsaye cewa an haifi ɗalibin a Yakasai kuma yana zaune a can.")}</p></li>
          <li><h3>{t("Get the ID and card", "Karɓi lamba da kati")}</h3><p>{t("The officer gives you a code to open the account and print the card.", "Jami'in zai ba ku lambar buɗe asusu domin buga katin.")}</p></li>
        </ol>
      </section>
      {posts.length > 0 && <section className="band pale"><h2 style={{ marginBottom: 24 }}>{t("From YAKSA", "Daga YAKSA")}</h2><PostList lang={lang} posts={posts} /></section>}
      <section className="band pale">
        <ul className="index">
          {YAKSA_NAV.map(([p, en, ha]) => <li key={p}><Link href={`/${lang}/${p}`} prefetch={false}><strong>{t(en, ha)}</strong></Link></li>)}
        </ul>
      </section>
    </>
  );
}

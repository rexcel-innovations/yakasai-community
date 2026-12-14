import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { PageHead } from "@/components/content";
import { isLang, tr } from "@/lib/i18n";
import { db } from "@/server/db";
import { allow, clientKey } from "@/server/rate-limit";

export const metadata: Metadata = { title: "Card check" };

/** Opened by scanning a card. Shows no name or school, because most members are children. */
export default async function CardPage({ params }: PageProps<"/[lang]/yaksa/card/[token]">) {
  const { lang, token } = await params;
  if (!isLang(lang)) notFound();
  const t = tr(lang);
  const checked = await allow(`card:${await clientKey()}`, 300, 900);
  const m = checked ? await db.membership.findFirst({ where: { cardToken: token.slice(0, 40), status: "VERIFIED" }, select: { memberNo: true, session: true } }) : null;
  return (
    <>
      <PageHead title={m ? t("Valid YAKSA card", "Katin YAKSA yana aiki") : t("Card not recognised", "Ba a gane katin ba")} />
      <section className="band">
        {m ? (
          <dl className="dl">
            <dt>{t("Member ID", "Lambar memba")}</dt><dd><strong>{m.memberNo}</strong></dd>
            <dt>{t("Session", "Zango")}</dt><dd>{m.session}</dd>
          </dl>
        ) : (
          <p>{t("This code does not match a current YAKSA member.", "Wannan lamba ba ta dace da wani memban YAKSA na yanzu ba.")}</p>
        )}
        <p style={{ marginTop: 24 }}>{t("Check that the member ID printed on the card is the same.", "Tabbatar cewa lambar da ke kan katin iri ɗaya ce.")}</p>
      </section>
    </>
  );
}

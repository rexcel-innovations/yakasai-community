import type { Metadata } from "next";
import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { PageHead, postBody, postTitle, PostWhen, Prose } from "@/components/content";
import { ActionForm, SelectField, TextArea } from "@/components/form";
import { MemberCard } from "@/components/member-card";
import { PrintButton } from "@/components/print-button";
import { UpdateStudyForm } from "@/components/registration-form";
import { formatDate, isLang, naira, tr } from "@/lib/i18n";
import { FIELDS, fieldLabel } from "@/lib/mentorship";
import { ageOn, currentSession, lagosToday, LEVEL_LABELS } from "@/lib/study";
import { askForMentor, memberLogout, setMessages } from "@/server/actions/public";
import { getMemberNotices } from "@/server/content";
import { db } from "@/server/db";
import { getElections } from "@/server/elections";
import { currentMember } from "@/server/member-auth";

export const metadata: Metadata = { title: "My membership" };

export default async function MemberPage({ params }: PageProps<"/[lang]/yaksa/member">) {
  const { lang } = await params;
  if (!isLang(lang)) notFound();
  const me = await currentMember();
  if (!me) redirect(`/${lang}/yaksa/login`);
  const t = tr(lang);
  const [notices, [election]] = await Promise.all([getMemberNotices(), getElections()]);
  const [places, request] = await Promise.all([
    db.eventRegistration.findMany({ where: { membershipId: me.id, cancelledAt: null, post: { status: "PUBLISHED", happensAt: { gt: new Date() } } }, include: { post: true }, orderBy: { post: { happensAt: "asc" } } }),
    db.mentorRequest.findFirst({ where: { membershipId: me.id, status: { not: "CLOSED" } }, include: { mentor: true }, orderBy: { createdAt: "desc" } }),
  ]);
  const minor = ageOn(me.person.dateOfBirth.toISOString().slice(0, 10), lagosToday()) < 18;
  const session = currentSession(lagosToday());
  const stale = me.session !== session;
  return (
    <>
      <PageHead title={me.person.fullName} summary={`${me.memberNo} · ${t(...LEVEL_LABELS[me.level])}`} />
      <section className="band">
        <div className="split">
          <div>
            <MemberCard
              lang={lang}
              name={me.person.fullName}
              memberNo={me.memberNo!}
              line={`${t("Session", "Zangon")} ${me.session}`}
              qrText={`${process.env.SITE_URL ?? "http://localhost:3000"}/${lang}/yaksa/card/${me.cardToken}`}
            />
            <div className="row no-print" style={{ marginTop: 18 }}>
              <PrintButton label={t("Print or save the card", "Buga ko adana katin")} />
              <form action={memberLogout}>
                <input type="hidden" name="lang" value={lang} />
                <button className="btn line">{t("Sign out", "Fita")}</button>
              </form>
            </div>
          </div>
          <div className="no-print">
            <h2 style={{ marginBottom: 16 }}>{t("School and class", "Makaranta da aji")}</h2>
            {stale && <p className="note">{t(`These details are from ${me.session}. Update them for ${session}.`, `Waɗannan bayanan na ${me.session} ne. Sabunta su na ${session}.`)}</p>}
            <UpdateStudyForm lang={lang} initial={{ level: me.level, school: me.school, className: me.className, details: me.details as Record<string, unknown> }} />
          </div>
        </div>
      </section>
      <section className="band tint no-print">
        <div className="split">
          <div>
            <h2 style={{ marginBottom: 16 }}>{t("Find a mentor", "Nemi jagora")}</h2>
            {request?.mentor ? (
              <>
                <p>{t("Your mentor is", "Jagoranka shi ne")} <strong>{request.mentor.fullName}</strong>, {request.mentor.occupation}.</p>
                {/* Children never get a stranger's number directly. Officers connect the mentor with the guardian. */}
                <p>{minor ? t("YAKSA will give your parent or guardian the mentor's phone number. Meet only with them present.", "YAKSA za ta ba iyayenka ko mai kula da kai lambar jagoran. Ku gana ne kawai suna nan.") : <>{t("Phone:", "Waya:")} <a href={`tel:${request.mentor.phone}`}>{request.mentor.phone}</a></>}</p>
              </>
            ) : request ? (
              <p>{t("YAKSA is looking for a mentor for you in", "YAKSA tana nema maka jagora a fannin")} {fieldLabel(request.field, lang === "ha").toLowerCase()}.</p>
            ) : (
              <ActionForm action={askForMentor} lang={lang} submit={t("Ask for a mentor", "Nemi jagora")}>
                <SelectField name="field" label={t("Field", "Fanni")} options={FIELDS.map(([v, en, ha]) => [v, t(en, ha)])} required />
                <TextArea name="goal" label={t("What do you want help with?", "Da me kake son taimako?")} maxLength={1000} required />
              </ActionForm>
            )}
          </div>
          <div>
            <h2 style={{ marginBottom: 16 }}>{t("My events", "Tarukana")}</h2>
            {places.length === 0 && <p>{t("You have not registered for any event.", "Ba ka yi rajistar wani taro ba.")} <Link href={`/${lang}/yaksa/news`}>{t("See events", "Duba taruka")}</Link></p>}
            {places.map((r) => <article key={r.id}><h3><Link href={`/${lang}/news/${r.post.id}`}>{postTitle(r.post, lang)}</Link></h3><PostWhen lang={lang} post={r.post} /></article>)}
          </div>
        </div>
      </section>
      <section className="band pale no-print">
        <div className="split">
          <div>
            <h2 style={{ marginBottom: 16 }}>{t("Notices", "Sanarwa")}</h2>
            {election && (
              <article>
                <h3><Link href={`/${lang}/yaksa/elections`}>{t(election.titleEn, election.titleHa)}</Link></h3>
                <p className="when">{{ NOTICE: t("Election notice", "Sanarwar zaɓe"), CANDIDATES: t("The candidates are out", "An fitar da 'yan takara"), RESULTS: t("The results are out", "Sakamako ya fito") }[election.stage]} · {formatDate(election.heldAt, lang)}</p>
              </article>
            )}
            {notices.length === 0 && !election && <p>{t("No notices.", "Babu sanarwa.")}</p>}
            {notices.map((n) => <article key={n.id}><h3>{postTitle(n, lang)}</h3><PostWhen lang={lang} post={n} /><Prose>{postBody(n, lang)}</Prose></article>)}
            <h3 style={{ margin: "24px 0 8px" }}>{t("Messages to your phone or email", "Saƙonni zuwa waya ko imel")}</h3>
            <p>{me.messagesOff ? t("YAKSA does not send you group messages.", "YAKSA ba ta aika maka saƙonnin ƙungiya.") : t("YAKSA may send news to you, or to your parent or guardian if you are in school or under 18.", "YAKSA na iya aika maka labarai, ko ta aika wa iyayenka ko mai kula da kai idan kana makaranta ko ba ka kai shekara 18 ba.")}</p>
            <ActionForm action={setMessages} lang={lang}>
              <div><button className="btn line small" name="intent" value={me.messagesOff ? "start" : "stop"}>{me.messagesOff ? t("Restart messages", "Dawo da saƙonni") : t("Stop messages", "Dakatar da saƙonni")}</button></div>
            </ActionForm>
          </div>
          <div>
            <h2 style={{ marginBottom: 16 }}>{t("Union dues", "Kuɗin ƙungiya")}</h2>
            <p>{t("Dues are paid offline. The Secretary records each payment here.", "Ana biyan kuɗi kai tsaye. Sakatare ne ke rubuta kowane biya a nan.")}</p>
            {me.dues.length > 0 && (
              <div className="scroll">
                <table>
                  <thead><tr><th>{t("Session", "Zango")}</th><th>{t("Paid on", "Ranar biya")}</th><th>{t("Receipt", "Rasiti")}</th><th className="num">{t("Amount", "Kuɗi")}</th></tr></thead>
                  <tbody>{me.dues.map((d) => <tr key={d.id}><td>{d.session}</td><td>{formatDate(d.paidOn, lang, "UTC")}</td><td>{d.receiptNo}</td><td className="num">{naira(d.amountNaira)}</td></tr>)}</tbody>
                </table>
              </div>
            )}
          </div>
        </div>
      </section>
    </>
  );
}

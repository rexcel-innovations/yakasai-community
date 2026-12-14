import Link from "next/link";
import type { Post } from "@/generated/prisma/client";
import { tr, type Lang } from "@/lib/i18n";
import { eventPlace } from "@/server/actions/public";
import { db } from "@/server/db";
import { currentMember } from "@/server/member-auth";
import { ActionForm } from "./form";

export async function EventPlace({ lang, post }: { lang: Lang; post: Post }) {
  if (post.kind !== "EVENT" || !post.registration || post.status !== "PUBLISHED" || !post.happensAt) return null;
  const t = tr(lang);
  const me = await currentMember();
  const [taken, mine] = await Promise.all([
    db.eventRegistration.count({ where: { postId: post.id, cancelledAt: null } }),
    me && db.eventRegistration.findFirst({ where: { postId: post.id, membershipId: me.id, cancelledAt: null } }),
  ]);
  const left = post.capacity === null ? null : Math.max(0, post.capacity - taken);
  const over = post.happensAt <= new Date();
  const invite = t("Open to YAKSA members.", "A buɗe yake ga mambobin YAKSA.");
  return (
    <section style={{ marginTop: 32 }}>
      <h2 style={{ marginBottom: 12 }}>{t("Registration", "Rajista")}</h2>
      {over ? <p>{t("This event has started or is over.", "An fara wannan taro ko an gama shi.")}</p> : (
        <>
          <p>{mine ? t("You have a place. Bring your member card.", "Kana da wuri. Ka zo da katin memba.") : left === null ? invite : `${invite} ${t(`Places left: ${left}.`, `Wuraren da suka rage: ${left}.`)}`}</p>
          {!me ? <Link className="btn" href={`/${lang}/yaksa/login`}>{t("Sign in to register", "Shiga domin yin rajista")}</Link> : (mine || left !== 0) && (
            <ActionForm action={eventPlace} lang={lang}>
              <input type="hidden" name="postId" value={post.id} />
              <div><button className={mine ? "btn line" : "btn"} name="intent" value={mine ? "leave" : "join"}>{mine ? t("Cancel my place", "Soke wurina") : t("Register", "Yi rajista")}</button></div>
            </ActionForm>
          )}
        </>
      )}
    </section>
  );
}

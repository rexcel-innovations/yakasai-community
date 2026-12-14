import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { z } from "zod";
import { DraftNote, LeadPhoto, PageHead, postBody, postTitle, PostWhen, Prose } from "@/components/content";
import { EventPlace } from "@/components/event-place";
import { isLang, tr } from "@/lib/i18n";
import { getPost } from "@/server/content";

const load = async (id: string) => (z.uuid().safeParse(id).success ? getPost(id) : null);

export async function generateMetadata({ params }: PageProps<"/[lang]/news/[id]">): Promise<Metadata> {
  const { lang, id } = await params;
  const post = await load(id);
  return post && isLang(lang) ? { title: postTitle(post, lang) } : {};
}

export default async function PostPage({ params }: PageProps<"/[lang]/news/[id]">) {
  const { lang, id } = await params;
  const post = await load(id);
  if (!post || !isLang(lang)) notFound();
  return (
    <>
      {post.status === "DRAFT" && <DraftNote lang={lang} />}
      <PageHead title={postTitle(post, lang)} />
      <article className="band">
        <PostWhen lang={lang} post={post} />
        <LeadPhoto lang={lang} photo={post.photo} />
        <Prose>{postBody(post, lang)}</Prose>
        <EventPlace lang={lang} post={post} />
        <p style={{ marginTop: 32 }}><Link href={`/${lang}/news`}>{tr(lang)("All news and events", "Dukkan labarai da taruka")}</Link></p>
      </article>
    </>
  );
}

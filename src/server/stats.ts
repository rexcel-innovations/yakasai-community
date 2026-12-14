import "server-only";
import { buckets, countedPage, pageName, postId, rangeStart } from "@/lib/stats";
import { lagosToday } from "@/lib/study";
import { db } from "./db";

const date = (day: string) => new Date(`${day}T00:00:00Z`);

/** Adds one view to today's total. Returns false for an address that is not a public page. */
export async function countView(pathname: string, startsVisit: boolean) {
  const page = countedPage(pathname);
  if (!page) return false;
  const post = postId(page.path);
  if (post && !(await db.post.count({ where: { id: post, status: "PUBLISHED", membersOnly: false } }))) return false;
  const visit = startsVisit ? 1 : 0;
  await db.$executeRaw`
    INSERT INTO "PageView" ("day", "path", "lang", "views", "visits") VALUES (${lagosToday()}::date, ${page.path}, ${page.lang}, 1, ${visit})
    ON CONFLICT ("day", "path", "lang") DO UPDATE SET "views" = "PageView"."views" + 1, "visits" = "PageView"."visits" + ${visit}`;
  return true;
}

export async function visitorStats(days: number, today = lagosToday()) {
  const from = rangeStart(today, days);
  const before = rangeStart(today, days * 2);
  const inRange = { day: { gte: date(from), lte: date(today) } };
  const [byDay, byPage, earlier, first] = await Promise.all([
    db.pageView.groupBy({ by: ["day"], where: inRange, _sum: { views: true, visits: true } }),
    db.pageView.groupBy({ by: ["path", "lang"], where: inRange, _sum: { views: true } }),
    db.pageView.aggregate({ where: { day: { gte: date(before), lt: date(from) } }, _sum: { views: true, visits: true } }),
    db.pageView.aggregate({ _min: { day: true } }),
  ]);
  const bars = buckets(byDay.map((r) => ({ day: r.day.toISOString().slice(0, 10), views: r._sum.views ?? 0, visits: r._sum.visits ?? 0 })), today, days);

  const pages = new Map<string, { path: string; en: number; ha: number }>();
  for (const r of byPage) {
    const p = pages.get(r.path) ?? { path: r.path, en: 0, ha: 0 };
    p[r.lang === "ha" ? "ha" : "en"] += r._sum.views ?? 0;
    pages.set(r.path, p);
  }
  const all = [...pages.values()].sort((a, b) => b.en + b.ha - a.en - a.ha || a.path.localeCompare(b.path));
  const top = all.slice(0, 30);
  const posts = await db.post.findMany({ where: { id: { in: top.map((p) => postId(p.path)).filter((id) => id !== undefined) } }, select: { id: true, titleEn: true } });
  const title = (path: string) => pageName(path) ?? posts.find((p) => p.id === postId(path))?.titleEn ?? "A deleted post";

  const sum = (f: (b: (typeof bars)[number]) => number) => bars.reduce((n, b) => n + f(b), 0);
  return {
    bars,
    views: sum((b) => b.views),
    visits: sum((b) => b.visits),
    hausa: all.reduce((n, p) => n + p.ha, 0),
    pages: top.map((p) => ({ ...p, title: title(p.path), total: p.en + p.ha })),
    pageCount: all.length,
    since: first._min.day,
    // Compared only when counting had begun before the whole earlier period.
    earlier: first._min.day && first._min.day <= date(before) ? { views: earlier._sum.views ?? 0, visits: earlier._sum.visits ?? 0 } : null,
  };
}

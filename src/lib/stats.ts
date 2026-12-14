import { COMMUNITY_NAV, YAKSA_NAV } from "./nav";

/** Public pages that are counted, with the name shown to admins. Members' own pages are never counted. */
const PAGES = new Map<string, string>([
  ["", "Home page"],
  ["privacy", "Privacy policy"],
  ["yaksa", "YAKSA home"],
  ["yaksa/register", "YAKSA: registration form"],
  ["yaksa/status", "YAKSA: check a registration"],
  ["yaksa/mentor", "YAKSA: become a mentor"],
  ...COMMUNITY_NAV.map(([p, en]) => [p, en] as const),
  ...YAKSA_NAV.map(([p, en]) => [p, `YAKSA: ${en}`] as const),
]);
const POST = /^news\/([0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12})$/;

export const pageName = (path: string) => PAGES.get(path);
export const postId = (path: string) => POST.exec(path)?.[1];

/** Splits "/ha/history" into its language and page. Null for anything that is not counted. */
export function countedPage(pathname: string) {
  const m = /^\/(en|ha)(?:\/(.*?))?\/?$/.exec(pathname);
  const path = m?.[2] ?? "";
  return m && (PAGES.has(path) || POST.test(path)) ? { lang: m[1], path } : null;
}

export const isBot = (userAgent: string | null) => !userAgent || /bot|crawl|spider|slurp|headless|preview|monitor|facebookexternalhit|whatsapp\/|curl|wget|python|lighthouse/i.test(userAgent);

export const RANGES = [7, 30, 90, 365] as const;
export type Bucket = { label: string; short: string; views: number; visits: number };

const addDays = (day: string, n: number) => new Date(Date.parse(`${day}T00:00:00Z`) + n * 864e5).toISOString().slice(0, 10);
export const rangeStart = (today: string, days: number) => addDays(today, 1 - days);

/** One bar per day, or per month for a year. Days without visitors are zero, not missing. */
export function buckets(rows: { day: string; views: number; visits: number }[], today: string, days: number): Bucket[] {
  const monthly = days > 100;
  const out = new Map<string, Bucket>();
  const format = (day: string, options: Intl.DateTimeFormatOptions) => new Intl.DateTimeFormat("en-GB", { ...options, timeZone: "UTC" }).format(new Date(`${day}T00:00:00Z`));
  for (let i = 0; i < days; i++) {
    const day = addDays(rangeStart(today, days), i);
    const key = monthly ? day.slice(0, 7) : day;
    if (!out.has(key)) {
      out.set(key, {
        label: format(day, monthly ? { month: "long", year: "numeric" } : { weekday: "short", day: "numeric", month: "long" }),
        short: format(day, monthly ? { month: "short" } : { day: "numeric", month: "short" }),
        views: 0,
        visits: 0,
      });
    }
  }
  for (const r of rows) {
    const b = out.get(monthly ? r.day.slice(0, 7) : r.day);
    if (!b) continue;
    b.views += r.views;
    b.visits += r.visits;
  }
  return [...out.values()];
}

/** A whole percentage that says 0 or 100 only when that is exact. */
export const share = (part: number, whole: number) => (part === 0 ? 0 : part === whole ? 100 : Math.min(99, Math.max(1, Math.round((part / whole) * 100))));

/** A round top for the axis whose half is also a whole number. */
export function axisTop(max: number) {
  for (let unit = 1; ; unit *= 10) for (const n of [2, 4, 10]) if (n * unit >= max) return n * unit;
}

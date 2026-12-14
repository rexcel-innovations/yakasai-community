export const LANGS = ["en", "ha"] as const;
export type Lang = (typeof LANGS)[number];
export const isLang = (v: string): v is Lang => (LANGS as readonly string[]).includes(v);

export type T = (en: string, ha: string) => string;
/** English and Hausa sit side by side in the code, so neither is updated without the other. */
export const tr = (lang: Lang): T => (en, ha) => (lang === "ha" ? ha : en);

const MONTHS_HA = ["Janairu", "Fabrairu", "Maris", "Afrilu", "Mayu", "Yuni", "Yuli", "Agusta", "Satumba", "Oktoba", "Nuwamba", "Disamba"];

export function formatDate(date: Date, lang: Lang, timeZone = "Africa/Lagos") {
  if (lang === "en") return new Intl.DateTimeFormat("en-GB", { day: "numeric", month: "long", year: "numeric", timeZone }).format(date);
  const [y, m, d] = new Intl.DateTimeFormat("en-CA", { timeZone }).format(date).split("-").map(Number);
  return `${d} ga ${MONTHS_HA[m - 1]}, ${y}`;
}

export const formatTime = (date: Date) =>
  new Intl.DateTimeFormat("en-GB", { hour: "2-digit", minute: "2-digit", timeZone: "Africa/Lagos" }).format(date);
export const naira = (n: number | bigint) => `₦${n.toLocaleString("en-NG")}`;

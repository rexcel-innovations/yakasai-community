// How long records are kept. Shared by the admin page and the daily clean-up.

export const KINDS = ["MEMBER", "UNVERIFIED", "MESSAGE"] as const;
export type Kind = (typeof KINDS)[number];

/** Days between choosing a period and the first deletion, and how far ahead the page warns. */
export const GRACE_DAYS = 30;
export const AHEAD_DAYS = 90;

type About = { title: string; what: string; months: readonly number[]; en: (time: string) => string; ha: (time: string) => string };

export const RETENTION: Record<Kind, About> = {
  MEMBER: {
    title: "Members who have finished",
    what: "Counted from 1 September after the member's last updated session, or after the graduation year they gave if that is later. The count starts again whenever a member updates their class. Their photo, login, event places and message log go too. Dues stay in the accounts without the name.",
    months: [12, 24, 36, 60, 84, 120],
    en: (t) => `We delete a member's record ${t} after they finish their studies or stop updating it.`,
    ha: (t) => `Muna goge bayanan memba ${t} bayan ya kammala karatu ko ya daina sabunta su.`,
  },
  UNVERIFIED: {
    title: "Registrations that were never verified",
    what: "Counted from the day an officer turned it down or, if nobody reviewed it, the day it was sent.",
    months: [3, 6, 12, 24],
    en: (t) => `We delete a registration that was not verified after ${t}.`,
    ha: (t) => `Muna goge rajistar da ba a tantance ba bayan ${t}.`,
  },
  MESSAGE: {
    title: "Messages from the public",
    what: "Counted from the day it was sent. Only messages marked as handled are deleted.",
    months: [6, 12, 24, 36],
    en: (t) => `We delete messages people send us ${t} after they were sent, once they are answered.`,
    ha: (t) => `Muna goge saƙonnin da aka aiko mana ${t} bayan an aiko su, idan an amsa su.`,
  },
};

export const periodEn = (months: number) => (months % 12 ? `${months} months` : months === 12 ? "1 year" : `${months / 12} years`);
export const periodHa = (months: number) => (months % 12 ? `watanni ${months}` : months === 12 ? "shekara 1" : `shekaru ${months / 12}`);

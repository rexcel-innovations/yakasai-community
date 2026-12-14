import { needsGuardian, type Level } from "./study";

// Rules for the messages we send, shared by the browser and the server.

export const CHANNELS = ["SMS", "WHATSAPP", "EMAIL"] as const;
export type Channel = (typeof CHANNELS)[number];
export const CHANNEL_LABELS: Record<Channel, string> = { SMS: "SMS", WHATSAPP: "WhatsApp", EMAIL: "Email" };
export const BODY_MAX: Record<Channel, number> = { SMS: 600, WHATSAPP: 900, EMAIL: 5000 };

const PLAIN: Record<string, string> = {
  ɓ: "b", Ɓ: "B", ɗ: "d", Ɗ: "D", ƙ: "k", Ƙ: "K", ƴ: "y", Ƴ: "Y",
  "‘": "'", "’": "'", ʼ: "'", "“": '"', "”": '"', "–": "-", "—": "-", "…": "...", "₦": "N", " ": " ", "\t": " ",
};

/** Hausa hooked letters and curly quotes do not fit a basic SMS, so use the plain letters people text with. */
export const smsText = (body: string) => body.replace(/\r\n?/g, "\n").replace(/[^\n -~]/g, (c) => PLAIN[c] ?? c).trim();

/** Characters an SMS cannot carry, such as emoji and Arabic script. */
export const smsProblems = (body: string) => [...new Set([...smsText(body)].filter((c) => !/[\n -~]/.test(c)))];

/** How many SMS each person is charged for. Termii fits 160 characters, or 70 once any of these appear. */
export function smsPages(body: string) {
  const text = smsText(body);
  const size = /[;^{}\\[\]~|'"`]|\/\//.test(text) ? 70 : 160;
  // Longer texts give up a few characters on each page to join the pages together.
  return text.length <= size ? Math.min(text.length, 1) : Math.ceil(text.length / (size === 70 ? 67 : 153));
}

type Contact = { dateOfBirth: Date; phone: string | null; email: string | null; guardianPhone: string | null; guardianEmail: string | null };

/** School pupils and anyone under 18 are reached only through the guardian. */
export function addressFor(channel: Channel, level: Level, p: Contact, today: string): string | null {
  const dob = p.dateOfBirth.toISOString().slice(0, 10);
  const [own, guardian] = channel === "EMAIL" ? [p.email, p.guardianEmail] : [p.phone, p.guardianPhone];
  if (needsGuardian(level, dob, today)) return guardian;
  return own ?? guardian;
}

/** MTN holds back messages on Termii's ordinary route from 8pm to 8am. */
export const quietHours = (now: Date) => {
  const hour = Number(new Intl.DateTimeFormat("en-GB", { hour: "2-digit", hourCycle: "h23", timeZone: "Africa/Lagos" }).format(now));
  return hour >= 20 || hour < 8;
};

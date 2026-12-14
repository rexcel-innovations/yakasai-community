import "server-only";
import { createTransport, type Transporter } from "nodemailer";
import { smsText, type Channel } from "@/lib/messages";

/**
 * `failed` was certainly not sent. `unknown` may have been.
 * `stop` means the next message would fail the same way, so the rest should wait.
 */
export type Outcome = { status: "sent" } | { status: "failed" | "unknown"; error: string; stop?: boolean };
type Mail = { to: string; subject: string | null; body: string };

const env = (k: string) => process.env[k]?.trim() || undefined;
const TIMEOUT = 20_000;

/** The API key travels in the request body, so plain http is only for a test server on this machine. */
function termiiUrl() {
  const url = env("TERMII_URL")?.replace(/\/+$/, "");
  return url && (url.startsWith("https://") || /^http:\/\/(localhost|127\.0\.0\.1)(:|$)/.test(url)) ? url : undefined;
}

/** A channel is off until its settings are in the environment. */
export function ready(channel: Channel): boolean {
  if (channel === "EMAIL") return !!(env("SMTP_URL") && env("MAIL_FROM"));
  if (!termiiUrl() || !env("TERMII_API_KEY")) return false;
  return channel === "SMS" ? !!env("TERMII_SENDER") : !!(env("TERMII_WHATSAPP_DEVICE") && env("TERMII_WHATSAPP_TEMPLATE"));
}

export const smsRoute = () => (env("TERMII_ROUTE") === "dnd" ? "dnd" : "generic");

// Problems with the account rather than with one number.
const ACCOUNT = /balance|sender ?id|unauthori[sz]ed|api.?key|not active|not set up|device|subscription|daily limit|unavailable/i;

async function termii(path: string, body: object): Promise<Outcome> {
  let res: Response;
  try {
    res = await fetch(`${termiiUrl()}${path}`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ api_key: env("TERMII_API_KEY"), ...body }),
      signal: AbortSignal.timeout(TIMEOUT),
      redirect: "error",
    });
  } catch (e) {
    const code = (e as { cause?: { code?: string } }).cause?.code;
    if (code === "ECONNREFUSED" || code === "ENOTFOUND" || code === "EAI_AGAIN") return { status: "failed", error: "Could not reach Termii.", stop: true };
    return { status: "unknown", error: "Termii did not answer.", stop: true };
  }
  const reply = (await res.json().catch(() => null)) as { code?: unknown; message?: unknown } | null;
  if (res.ok && reply?.code === "ok") return { status: "sent" };
  const error = typeof reply?.message === "string" && reply.message ? reply.message.slice(0, 250) : `Termii answered with error ${res.status}.`;
  // A server error, or a 200 we cannot read, may still have sent the message.
  if (res.status >= 500 || (res.ok && !reply)) return { status: "unknown", error, stop: true };
  return { status: "failed", error, stop: [401, 403, 404, 405, 429].includes(res.status) || ACCOUNT.test(error) };
}

let mailer: Transporter | undefined;

async function email({ to, subject, body }: Mail): Promise<Outcome> {
  mailer ??= createTransport(env("SMTP_URL")!, { from: env("MAIL_FROM") });
  try {
    await mailer.sendMail({ to: { name: "", address: to }, subject: subject ?? "YAKSA", text: body });
    return { status: "sent" };
  } catch (e) {
    const { code, responseCode, command } = e as { code?: string; responseCode?: number; command?: string };
    // The server turned down this one address.
    if (code === "EENVELOPE" && responseCode && responseCode >= 500) return { status: "failed", error: `The mail server refused this address (${responseCode}).` };
    if (responseCode) return { status: "failed", error: `The mail server answered with error ${responseCode}.`, stop: true };
    if (command === "CONN" || code === "EAUTH" || code === "EDNS") return { status: "failed", error: "Could not connect to the mail server.", stop: true };
    return { status: "unknown", error: "The mail server did not answer.", stop: true };
  }
}

const digits = (phone: string) => phone.replace(/\D/g, "");

export async function send(channel: Channel, mail: Mail): Promise<Outcome> {
  if (!ready(channel)) return { status: "failed", error: "This channel is not set up.", stop: true };
  if (channel === "EMAIL") return email(mail);
  if (channel === "SMS") return termii("/api/sms/send", { to: digits(mail.to), from: env("TERMII_SENDER"), sms: smsText(mail.body), type: "plain", channel: smsRoute() });
  // WhatsApp only lets a business start a conversation with an approved template. Ours has one blank, {{1}}, which cannot hold line breaks.
  return termii("/api/send/template", {
    phone_number: digits(mail.to),
    device_id: env("TERMII_WHATSAPP_DEVICE"),
    template_id: env("TERMII_WHATSAPP_TEMPLATE"),
    data: { "1": mail.body.replace(/\s+/g, " ").trim() },
  });
}

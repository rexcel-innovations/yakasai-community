import { NextResponse, type NextRequest } from "next/server";

const COOKIE = "yk_lang";

function preferred(req: NextRequest) {
  const saved = req.cookies.get(COOKIE)?.value;
  if (saved === "en" || saved === "ha") return saved;
  return /^ha\b/i.test(req.headers.get("accept-language") ?? "") ? "ha" : "en";
}

/** Adds the language to bare addresses, and opens the portal at yaksa.<domain>. */
export function proxy(req: NextRequest) {
  const { pathname } = req.nextUrl;
  const first = pathname.split("/")[1];
  const lang = first === "en" || first === "ha" ? first : null;
  const isPortalHost = (req.headers.get("host") ?? "").startsWith("yaksa.");

  const url = req.nextUrl.clone();
  if (!lang) url.pathname = `/${preferred(req)}${pathname === "/" ? "" : pathname}`;
  if (isPortalHost && /^\/(en|ha)\/?$/.test(url.pathname)) url.pathname = `${url.pathname.replace(/\/$/, "")}/yaksa`;
  if (url.pathname !== pathname) return NextResponse.redirect(url);

  const res = NextResponse.next();
  if (lang && req.cookies.get(COOKIE)?.value !== lang) res.cookies.set(COOKIE, lang, { maxAge: 31_536_000, sameSite: "lax", path: "/" });
  // A review copy shows unapproved drafts, so search engines must not keep it.
  if (process.env.CONTENT_PREVIEW === "1") res.headers.set("X-Robots-Tag", "noindex, nofollow, noarchive");
  return res;
}

export const config = { matcher: ["/((?!_next/|api/|media/|admin|.*\\..*).*)"] };

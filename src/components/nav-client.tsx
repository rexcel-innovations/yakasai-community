"use client";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useState } from "react";
import { tr, type Lang } from "@/lib/i18n";
import { COMMUNITY_NAV, YAKSA_NAV, type NavItem } from "@/lib/nav";

/** A link that marks itself when it is the open page. */
export function NavLink({ href, children }: { href: string; children: React.ReactNode }) {
  const here = usePathname() === href;
  return <Link href={href} prefetch={false} aria-current={here ? "page" : undefined}>{children}</Link>;
}

export function LanguageSwitch({ lang }: { lang: Lang }) {
  const rest = usePathname().replace(/^\/(en|ha)(?=\/|$)/, "");
  return (
    <div className="lang" role="group" aria-label="Harshe / Language">
      {/* Plain links: the whole document changes language. */}
      <a href={`/ha${rest}`} hrefLang="ha" lang="ha" aria-current={lang === "ha" ? "true" : undefined}>Hausa</a>
      <a href={`/en${rest}`} hrefLang="en" lang="en" aria-current={lang === "en" ? "true" : undefined}>English</a>
    </div>
  );
}

export function Menu({ lang }: { lang: Lang }) {
  const path = usePathname();
  // Remembering which page it was opened on closes the menu as soon as the page changes.
  const [openOn, setOpenOn] = useState<string | null>(null);
  const open = openOn === path;
  const t = tr(lang);
  useEffect(() => {
    if (!open) return;
    const close = (e: KeyboardEvent) => e.key === "Escape" && setOpenOn(null);
    window.addEventListener("keydown", close);
    return () => window.removeEventListener("keydown", close);
  }, [open]);
  const list = (items: NavItem[]) => (
    <ul>
      {items.map(([p, en, ha]) => <li key={p}><NavLink href={`/${lang}/${p}`}>{t(en, ha)}</NavLink></li>)}
    </ul>
  );
  return (
    <>
      <button className="btn line" aria-expanded={open} aria-controls="menu" onClick={() => setOpenOn(open ? null : path)}>
        {open ? t("Close", "Rufe") : t("Menu", "Menu")}
      </button>
      {open && (
        <nav id="menu" className="menu-panel" aria-label={t("All pages", "Dukkan shafuka")}>
          <div><h2>Yakasai</h2>{list(COMMUNITY_NAV)}</div>
          <div><h2>YAKSA</h2>{list([["yaksa/register", "Join YAKSA", "Shiga YAKSA"], ["yaksa/login", "Member sign-in", "Shigar memba"], ["yaksa/mentor", "Become a mentor", "Zama jagora"], ...YAKSA_NAV])}</div>
        </nav>
      )}
    </>
  );
}

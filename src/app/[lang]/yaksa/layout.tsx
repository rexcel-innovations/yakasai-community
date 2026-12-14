import { Lockup } from "@/components/lockup";
import { NavLink } from "@/components/nav-client";
import { isLang, tr } from "@/lib/i18n";
import { YAKSA_NAV } from "@/lib/nav";

export default async function PortalLayout({ children, params }: LayoutProps<"/[lang]/yaksa">) {
  const { lang: raw } = await params;
  const lang = isLang(raw) ? raw : "en";
  const t = tr(lang);
  return (
    <>
      <div className="org-bar"><Lockup href={`/${lang}/yaksa`} seal="yaksa" name={t("Yakasai Students Association", "Ƙungiyar Ɗaliban Yakasai")} /></div>
      <nav className="subnav" aria-label="YAKSA">
        <NavLink href={`/${lang}/yaksa`}>YAKSA</NavLink>
        {YAKSA_NAV.map(([p, en, ha]) => <NavLink key={p} href={`/${lang}/${p}`}>{t(en, ha)}</NavLink>)}
        <NavLink href={`/${lang}/yaksa/login`}>{t("Sign in", "Shiga")}</NavLink>
      </nav>
      {children}
    </>
  );
}

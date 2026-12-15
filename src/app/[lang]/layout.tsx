import type { Metadata } from "next";
import Link from "next/link";
import { LanguageSwitch, Menu, NavLink } from "@/components/nav-client";
import { Lockup } from "@/components/lockup";
import { ViewCounter } from "@/components/view-counter";
import { inter } from "@/lib/font";
import { isLang, tr } from "@/lib/i18n";
import "../globals.css";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  metadataBase: new URL(process.env.SITE_URL ?? "http://localhost:3000"),
  title: { default: "Yakasai, Kano", template: "%s | Yakasai" },
  description: "The official record of Yakasai, Kano, and the home of the Yakasai Students Association (YAKSA).",
};

export default async function SiteLayout({ children, params }: LayoutProps<"/[lang]">) {
  const { lang: raw } = await params;
  const lang = isLang(raw) ? raw : "en";
  const t = tr(lang);
  const at = (p: string) => `/${lang}${p}`;
  return (
    <html lang={lang} className={inter.variable}>
      <body>
        <a className="skip" href="#content">{t("Skip to content", "Tsallake zuwa bayani")}</a>
        <header className="top">
          <Lockup href={at("")} seal="zumunta" name={t("Yakasai Community", "Al'ummar Yakasai")} />
          <nav className="main" aria-label={t("Main", "Babba")}>
            <NavLink href={at("/history")}>{t("History", "Tarihi")}</NavLink>
            <NavLink href={at("/education")}>{t("Education", "Ilimi")}</NavLink>
            <NavLink href={at("/health")}>{t("Health", "Lafiya")}</NavLink>
            <NavLink href={at("/economy")}>Kasuwar Rimi</NavLink>
            <NavLink href={at("/news")}>{t("News", "Labarai")}</NavLink>
            <NavLink href={at("/yaksa")}>YAKSA</NavLink>
          </nav>
          <div className="row tools">
            <LanguageSwitch lang={lang} />
            <Menu lang={lang} />
          </div>
        </header>
        <main id="content">{children}</main>
        <footer className="site">
          <div className="foot-links">
            <ul>
              <li><Link href={at("/contact")}>{t("Contact", "Tuntuɓe mu")}</Link></li>
              <li><Link href={at("/privacy")}>{t("Privacy policy", "Manufar sirri")}</Link></li>
              <li><Link href={at("/yaksa/login")}>{t("YAKSA member sign-in", "Shigar memban YAKSA")}</Link></li>
            </ul>
            <p>{t("Emergency: call", "Gaggawa: kira")} <a href="tel:112"><strong>112</strong></a></p>
          </div>
          <div className="partners">
            <div>
              <p>{t("This site is run jointly by", "Masu kula da wannan shafi tare su ne")}</p>
              <div className="row">
                <Lockup href={at("/development")} seal="zumunta" name={t("Yakasai Zumunta Development Association", "Ƙungiyar Ci Gaban Yakasai Zumunta")} />
                <Lockup href={at("/yaksa")} seal="yaksa" name={t("Yakasai Students Association", "Ƙungiyar Ɗaliban Yakasai")} />
              </div>
            </div>
            <div>
              <p>{t("Technical partner", "Abokin aikin fasaha")}</p>
              <Lockup href="https://rexcel.ng" seal="rexcel" name="Rexcel Innovations LTD" />
            </div>
          </div>
        </footer>
        <ViewCounter />
      </body>
    </html>
  );
}

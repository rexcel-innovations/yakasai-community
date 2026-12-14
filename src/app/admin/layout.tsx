import type { Metadata } from "next";
import { inter } from "@/lib/font";
import "../globals.css";

export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: { default: "Yakasai admin", template: "%s | Yakasai admin" }, robots: { index: false, follow: false } };

export default function AdminLayout({ children }: { children: React.ReactNode }) {
  return <html lang="en" className={inter.variable}><body>{children}</body></html>;
}

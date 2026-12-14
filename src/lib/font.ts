import { Inter } from "next/font/google";

// Inter is the typeface of the Nigerian Design System. It has every Hausa letter (ɓ ɗ ƙ ƴ).
// Next.js downloads it at build time and serves it from our own server.
export const inter = Inter({ subsets: ["latin", "latin-ext"], variable: "--font-inter", display: "swap" });

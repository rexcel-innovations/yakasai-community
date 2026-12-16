import localFont from "next/font/local";

// Inter v4.1 from https://github.com/rsms/inter/tree/v4.1 (SIL Open Font License).
export const inter = localFont({
  src: "../app/fonts/InterVariable.woff2",
  weight: "100 900",
  variable: "--font-inter",
  display: "swap",
});

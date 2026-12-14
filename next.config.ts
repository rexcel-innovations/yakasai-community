import type { NextConfig } from "next";

const isDev = process.env.NODE_ENV === "development";
// Read at build time: set SITE_URL before running `next build`.
const isHttps = (process.env.SITE_URL ?? "").startsWith("https://");

const csp = [
  "default-src 'self'",
  `script-src 'self' 'unsafe-inline'${isDev ? " 'unsafe-eval'" : ""}`,
  "style-src 'self' 'unsafe-inline'",
  "img-src 'self' blob: data: https://tile.openstreetmap.org",
  "font-src 'self'",
  "connect-src 'self'",
  "object-src 'none'",
  "base-uri 'self'",
  "form-action 'self'",
  "frame-ancestors 'none'",
  ...(isHttps ? ["upgrade-insecure-requests"] : []),
].join("; ");

const noIndex = { key: "X-Robots-Tag", value: "noindex, nofollow, noarchive" };
const privatePages = [noIndex, { key: "Cache-Control", value: "private, no-store" }];

const nextConfig: NextConfig = {
  poweredByHeader: false,
  serverExternalPackages: ["@node-rs/argon2", "sharp"],
  // Room for several gallery photos at once (20 MB in total).
  experimental: { serverActions: { bodySizeLimit: "20mb" } },
  async headers() {
    return [
      {
        source: "/:path*",
        headers: [
          { key: "Content-Security-Policy", value: csp },
          { key: "X-Content-Type-Options", value: "nosniff" },
          { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
          { key: "Permissions-Policy", value: "camera=(), microphone=(), geolocation=(), payment=()" },
          ...(isHttps ? [{ key: "Strict-Transport-Security", value: "max-age=63072000; includeSubDomains" }] : []),
        ],
      },
      { source: "/admin/:path*", headers: privatePages },
      { source: "/:lang/yaksa/member", headers: privatePages },
      { source: "/:lang/yaksa/elections", headers: privatePages },
      { source: "/:lang/yaksa/card/:path*", headers: privatePages },
    ];
  },
};

export default nextConfig;

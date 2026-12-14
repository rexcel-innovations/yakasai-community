// Draws design/*.svg and writes the web sizes to public/brand. Run after editing a logo: node scripts/render-logos.mjs
import { readFileSync } from "node:fs";
import { chromium } from "@playwright/test";
import sharp from "sharp";

const browser = await chromium.launch();
for (const name of ["zumunta", "yaksa"]) {
  const page = await browser.newPage({ viewport: { width: 1400, height: 1400 } });
  const svg = readFileSync(`design/${name}.svg`, "utf8").replace("<svg ", '<svg width="1200" ');
  await page.setContent(`<body style="margin:0;background:transparent">${svg}</body>`);
  const png = await page.locator("svg").screenshot({ omitBackground: true });
  await sharp(png).toFile(`public/brand/${name}-1200.png`);
  for (const height of [160, 480]) await sharp(png).resize({ height }).webp({ quality: 88 }).toFile(`public/brand/${name}-${height}.webp`);
}
await browser.close();

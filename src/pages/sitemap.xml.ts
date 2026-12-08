import type { APIRoute } from "astro";
import { galleryImages } from "../data/gallery";
import { getLocalizedRoutePaths } from "../i18n/translations";
import { parseGalleryDate } from "../utils/galleryMedia";

function formatLastMod(dateStr?: string): string {
  if (!dateStr) return new Date().toISOString().slice(0, 10);
  const { year, month, day } = parseGalleryDate(dateStr);
  if (year && month && day) {
    return `${year}-${String(month).padStart(2, "0")}-${String(day).padStart(2, "0")}`;
  }
  return new Date().toISOString().slice(0, 10);
}

export const GET: APIRoute = ({ site }) => {
  const origin = site ? site.toString().replace(/\/$/, "") : "https://redfire29.github.io";
  const base = import.meta.env.BASE_URL;
  const lastmod = formatLastMod(galleryImages[0]?.date);

  const homePaths = getLocalizedRoutePaths(base, "home");
  const yearlyPaths = getLocalizedRoutePaths(base, "yearly");

  const entries = [
    { path: homePaths.zhUrl, zh: homePaths.zhUrl, ja: homePaths.jaUrl, priority: "1.0" },
    { path: homePaths.jaUrl, zh: homePaths.zhUrl, ja: homePaths.jaUrl, priority: "0.9" },
    { path: yearlyPaths.zhUrl, zh: yearlyPaths.zhUrl, ja: yearlyPaths.jaUrl, priority: "0.8" },
    { path: yearlyPaths.jaUrl, zh: yearlyPaths.zhUrl, ja: yearlyPaths.jaUrl, priority: "0.8" },
  ];

  const urlsXml = entries
    .map(
      ({ path, zh, ja, priority }) => `  <url>
    <loc>${origin}${path}</loc>
    <xhtml:link rel="alternate" hreflang="zh-TW" href="${origin}${zh}" />
    <xhtml:link rel="alternate" hreflang="ja" href="${origin}${ja}" />
    <xhtml:link rel="alternate" hreflang="x-default" href="${origin}${zh}" />
    <lastmod>${lastmod}</lastmod>
    <priority>${priority}</priority>
  </url>`
    )
    .join("\n");

  const xml = `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9" xmlns:xhtml="http://www.w3.org/1999/xhtml">
${urlsXml}
</urlset>
`;

  return new Response(xml, {
    headers: {
      "Content-Type": "application/xml; charset=utf-8",
    },
  });
};

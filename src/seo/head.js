// <head> and document wrapper for the static pages: title, description,
// self-canonical, Open Graph / Twitter, JSON-LD, inlined CSS. No scripts other
// than JSON-LD data blocks.
import { SITE } from './derive.js';

export const esc = (s) =>
  String(s ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');

// JSON inside <script>: escape anything that could close the tag or start a comment.
const jsonForScript = (obj) =>
  JSON.stringify(obj).replace(/</g, '\\u003c').replace(/>/g, '\\u003e').replace(/&/g, '\\u0026');

// Svelte's SSR hydration markers (<!--[-->, <!--]-->, <!--[0-->, <!---->) mean
// nothing on a page that never hydrates.
const stripMarkers = (html) => html.replace(/<!--(?:\[-?\d*|\[!|\])?-->/g, '');

export function breadcrumbLd(crumbs) {
  return {
    '@type': 'BreadcrumbList',
    itemListElement: crumbs.map((c, i) => ({ '@type': 'ListItem', position: i + 1, name: c.name, item: SITE + c.href }))
  };
}

// noindex adds <meta name="robots" content="noindex"> (such a page is also kept out of every sitemap);
// ogImage is a site path (e.g. "/og/city/lisbon.png") for a per-page share image, default /og.png;
// ogAlt is that card's alt text (og:image:alt and twitter:image:alt).
export function documentHtml({ path, title, description, ogType = 'website', jsonLd, css, body, cityCount, noindex = false, ogImage = null, ogAlt = null }) {
  const url = SITE + path;
  const img = SITE + (ogImage ?? '/og.png');
  // Pages on a per-page card describe that card; the rest keep the site line.
  const alt = ogAlt ?? `Monsoon — follow the good months. ${cityCount} cities scored month by month.`;
  const ld = jsonLd ? { '@context': 'https://schema.org', '@graph': jsonLd } : null;
  return `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover">
<script defer src="https://stats.meseeks.xyz/kit.js" data-website-id="8bb031ec-615a-45cf-abb7-362db4d20367"></script>
<title>${esc(title)}</title>
<meta name="description" content="${esc(description)}">
<link rel="canonical" href="${esc(url)}">
<meta name="color-scheme" content="light dark">
<meta name="theme-color" media="(prefers-color-scheme: light)" content="#f6f1e6">
<meta name="theme-color" media="(prefers-color-scheme: dark)" content="#191b16">
<link rel="preload" href="/fonts/fraunces-v1-latin.woff2" as="font" type="font/woff2" crossorigin>
<link rel="preload" href="/fonts/schibsted-v1-latin.woff2" as="font" type="font/woff2" crossorigin>
<link rel="icon" href="/favicon.ico" sizes="32x32">
<link rel="icon" href="/favicon.svg" type="image/svg+xml">
<link rel="apple-touch-icon" href="/apple-touch-icon.png">
${noindex ? '<meta name="robots" content="noindex">\n' : ''}<meta property="og:type" content="${ogType}">
<meta property="og:site_name" content="Monsoon">
<meta property="og:url" content="${esc(url)}">
<meta property="og:title" content="${esc(title)}">
<meta property="og:description" content="${esc(description)}">
<meta property="og:image" content="${esc(img)}">
<meta property="og:image:width" content="1200">
<meta property="og:image:height" content="630">
<meta property="og:image:alt" content="${esc(alt)}">
<meta name="twitter:card" content="summary_large_image">
<meta name="twitter:title" content="${esc(title)}">
<meta name="twitter:description" content="${esc(description)}">
<meta name="twitter:image" content="${esc(img)}">
<meta name="twitter:image:alt" content="${esc(alt)}">
<style>${css}</style>
${ld ? `<script type="application/ld+json">${jsonForScript(ld)}</script>\n` : ''}</head>
<body>
${stripMarkers(body)}
</body>
</html>
`;
}

// Everything search engines, link previews and home screens are told about the site.
// The server fills it in for each request, build.ts once for the static copy.
// `base` is the public address without a trailing slash; "" when nobody told the static build what it is.

export const TITLE = "Windows XP Simulator: the XP desktop in your browser";
export const DESCRIPTION =
  "Boot Windows XP in your browser, from the BIOS to the desktop. Chat on MSN Messenger, play Minesweeper and Solitaire, draw in Paint. Free, nothing to install.";
const NAME = "XP Desktop";
const SOURCE = "https://github.com/MihrimatriX/xp-clone-react";
const THEME = "#245edb";
const FEATURES = [
  "BIOS screen, boot screen and Welcome screen",
  "MSN Messenger 7.5 with contacts, nudges and Tic-Tac-Toe",
  "Minesweeper and Solitaire",
  "Paint, Notepad, WordPad and Calculator",
  "Internet Explorer 7 and Outlook Express",
  "Windows Media Player with visualizations",
  "Command Prompt, Task Manager and Control Panel",
  "3D Pipes and the other screen savers",
];
const PREVIEW = {
  file: "og.png",
  width: 1200,
  height: 630,
  alt: "A Windows XP desktop with MSN Messenger, Minesweeper and the Start menu open",
};
const ICONS = [
  { src: "icon-192.png", sizes: "192x192", type: "image/png" },
  { src: "icon-512.png", sizes: "512x512", type: "image/png" },
  { src: "icon-maskable-512.png", sizes: "512x512", type: "image/png", purpose: "maskable" },
];
/** Files in public/ that are served as they are. */
export const PUBLIC_FILES = [PREVIEW.file, "favicon.ico", "apple-touch-icon.png", ...ICONS.map((i) => i.src)];

const escape = (s: string) => s.replace(/[&<>"]/g, (c) => `&#${c.charCodeAt(0)};`);
const tag = (name: string, attrs: Record<string, string>) =>
  `<${name} ${Object.entries(attrs)
    .map(([k, v]) => `${k}="${escape(v)}"`)
    .join(" ")} />`;
const meta = (name: string, content: string) => tag("meta", { name, content });
const og = (property: string, content: string | number) => tag("meta", { property, content: String(content) });

function headTags(base: string) {
  const image = `${base}/${PREVIEW.file}`;
  return [
    `<title>${escape(TITLE)}</title>`,
    meta("description", DESCRIPTION),
    meta("robots", "index, follow, max-image-preview:large"),
    meta("application-name", NAME),
    meta("apple-mobile-web-app-title", NAME),
    meta("theme-color", THEME),
    // Relative, because GitHub Pages serves the site from a folder.
    tag("link", { rel: "icon", href: "favicon.ico", sizes: "16x16 32x32 48x48" }),
    tag("link", { rel: "apple-touch-icon", href: "apple-touch-icon.png" }),
    tag("link", { rel: "manifest", href: "site.webmanifest" }),
    og("og:type", "website"),
    og("og:site_name", NAME),
    og("og:locale", "en_US"),
    og("og:title", TITLE),
    og("og:description", DESCRIPTION),
    meta("twitter:card", "summary_large_image"),
    meta("twitter:title", TITLE),
    meta("twitter:description", DESCRIPTION),
    // Crawlers ignore relative addresses in these, so without a base there is nothing useful to say.
    ...(base
      ? [
          tag("link", { rel: "canonical", href: `${base}/` }),
          og("og:url", `${base}/`),
          og("og:image", image),
          og("og:image:type", "image/png"),
          og("og:image:width", PREVIEW.width),
          og("og:image:height", PREVIEW.height),
          og("og:image:alt", PREVIEW.alt),
          meta("twitter:image", image),
          meta("twitter:image:alt", PREVIEW.alt),
          `<script type="application/ld+json">${JSON.stringify(structuredData(base)).replaceAll("<", "\\u003c")}</script>`,
        ]
      : []),
  ].join("\n    ");
}

const structuredData = (base: string) => ({
  "@context": "https://schema.org",
  "@type": "WebApplication",
  name: NAME,
  alternateName: ["Windows XP Simulator", "Windows XP in the browser"],
  description: DESCRIPTION,
  url: `${base}/`,
  image: `${base}/${PREVIEW.file}`,
  screenshot: `${base}/${PREVIEW.file}`,
  applicationCategory: "EntertainmentApplication",
  operatingSystem: "Any",
  browserRequirements: "Requires JavaScript",
  featureList: FEATURES,
  inLanguage: "en",
  isAccessibleForFree: true,
  offers: { "@type": "Offer", price: "0", priceCurrency: "USD" },
  sameAs: SOURCE,
});

/** What a visitor or a crawler without JavaScript gets to read. */
const about = () => `<noscript>
      <p>${escape(DESCRIPTION)}</p>
      <ul>${FEATURES.map((f) => `<li>${escape(f)}</li>`).join("")}</ul>
      <p>This page needs JavaScript. It is an unofficial fan project; <a href="${SOURCE}">the source is on GitHub</a>.</p>
    </noscript>`;

/** Fills in the two empty tags of index.html. */
export function fillPage(html: string, base: string) {
  const parts: [RegExp, string][] = [
    [/<meta name="site-head"\s*\/?>/, headTags(base)],
    [/<noscript>\s*<\/noscript>/, about()],
  ];
  for (const [slot, text] of parts) {
    if (!slot.test(html)) throw new Error(`index.html has no ${slot.source}`);
    html = html.replace(slot, () => text);
  }
  return html;
}

export const manifest = () =>
  JSON.stringify({
    name: TITLE,
    short_name: NAME,
    description: DESCRIPTION,
    lang: "en",
    id: "./",
    start_url: "./",
    scope: "./",
    display: "fullscreen",
    background_color: "#000000",
    theme_color: THEME,
    categories: ["entertainment", "games"],
    icons: ICONS,
    screenshots: [
      {
        src: PREVIEW.file,
        sizes: `${PREVIEW.width}x${PREVIEW.height}`,
        type: "image/png",
        form_factor: "wide",
        label: PREVIEW.alt,
      },
    ],
  });

export const robots = (base: string) =>
  `User-agent: *\nDisallow: /_index\n${base && `\nSitemap: ${base}/sitemap.xml\n`}`;

export const sitemap = (base: string, changed?: Date) => `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9" xmlns:image="http://www.google.com/schemas/sitemap-image/1.1">
  <url>
    <loc>${escape(base)}/</loc>${changed ? `\n    <lastmod>${changed.toISOString().slice(0, 10)}</lastmod>` : ""}
    <image:image>
      <image:loc>${escape(base)}/${PREVIEW.file}</image:loc>
    </image:image>
  </url>
</urlset>
`;

/** The 404 page of Internet Explorer in those days. It can be shown for an address of any depth, so its links start at the root. */
export function notFound(base: string) {
  const home = base ? new URL(`${base}/`).pathname : "/";
  return `<!doctype html>
<html lang="en">
  <head>
    <meta charset="UTF-8" />
    <meta name="viewport" content="width=device-width, initial-scale=1" />
    <meta name="robots" content="noindex" />
    <title>The page cannot be found</title>
    <link rel="icon" href="${escape(home)}favicon.ico" />
    <style>
      body { margin: 15px; max-width: 410px; color: #000; background: #fff; font: 8pt/11pt Verdana, sans-serif; }
      h1 { margin: 0 0 14px; font: 13pt/15pt Verdana, sans-serif; }
      h2 { margin: 24px 0 0; font: inherit; }
      hr { height: 1px; margin: 16px 0; border: 0; background: #c0c0c0; }
      li { margin-bottom: 11px; }
      a { color: #00f; }
      a:hover { color: #f00; }
    </style>
  </head>
  <body>
    <h1>The page cannot be found</h1>
    <p>The page you are looking for might have been removed, had its name changed, or is temporarily unavailable.</p>
    <hr />
    <p>Please try the following:</p>
    <ul>
      <li>If you typed the page address in the Address bar, make sure that it is spelled correctly.</li>
      <li>Open the <a href="${escape(home)}">${NAME}</a> home page, and then look for links to the information you want.</li>
      <li>Click the <a href="javascript:history.back()">Back</a> button to try another link.</li>
    </ul>
    <h2>HTTP 404 - File not found<br />Internet Explorer</h2>
  </body>
</html>
`;
}

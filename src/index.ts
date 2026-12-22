import { ownSound, ownWallpaper } from "./drop-ins";
import index from "./index.html";
import { fillPage, manifest, notFound, PUBLIC_FILES, robots, sitemap } from "./site";

const PUBLIC = `${import.meta.dir}/../public`;
const NO_CACHE = { "Cache-Control": "no-cache" };

// Public address for canonical, Open Graph and sitemap links; crawlers ignore relative URLs there.
// SITE_URL wins; otherwise the request's own origin, honouring a reverse proxy's X-Forwarded-* headers.
function siteUrl(req: Request) {
  if (process.env.SITE_URL) return process.env.SITE_URL.replace(/\/+$/, "");
  const url = new URL(req.url);
  const proto = req.headers.get("x-forwarded-proto")?.split(",")[0]?.trim() || url.protocol.slice(0, -1);
  const host = req.headers.get("x-forwarded-host")?.split(",")[0]?.trim() || url.host;
  return `${proto}://${host}`;
}

const text = (type: string, body: string, status = 200) =>
  new Response(body, {
    status,
    headers: { "Content-Type": `${type};charset=utf-8`, "X-Content-Type-Options": "nosniff", ...NO_CACHE },
  });

const server = Bun.serve({
  port: process.env.PORT ?? 3000,
  routes: {
    // The bundled page sits at a hidden path so every page request can fetch it and fill in its head.
    // ponytail: one loopback fetch per page view; cache the text if traffic ever makes that measurable.
    "/_index": index,
    "/": async (req): Promise<Response> =>
      text("text/html", fillPage(await (await fetch(new URL("/_index", server.url))).text(), siteUrl(req))),
    "/*": (req) => text("text/html", notFound(siteUrl(req)), 404),
    "/site.webmanifest": () => text("application/manifest+json", manifest()),
    "/robots.txt": (req) => text("text/plain", robots(siteUrl(req))),
    "/sitemap.xml": (req) => text("application/xml", sitemap(siteUrl(req))),
    ...Object.fromEntries(
      PUBLIC_FILES.map((f) => [
        `/${f}`,
        new Response(Bun.file(`${PUBLIC}/${f}`), { headers: { "Cache-Control": "public, max-age=86400" } }),
      ]),
    ),
    // The original Bliss photo is copyrighted, so it isn't shipped. Your own copy at
    // public/wallpapers/bliss.(jpg|png|bmp|webp) replaces the drawn look-alike.
    "/wallpapers/bliss": async () =>
      new Response((await ownWallpaper()) ?? Bun.file(`${import.meta.dir}/assets/wallpapers/hill.svg`), {
        headers: NO_CACHE,
      }),
    // Optional sound files; 204 (not 404) when missing keeps the browser console clean.
    "/sounds/:name": async (req) => {
      const file = await ownSound(req.params.name);
      return file ? new Response(file, { headers: NO_CACHE }) : new Response(null, { status: 204 });
    },
  },
  development: process.env.NODE_ENV !== "production" && { hmr: true, console: true },
});

console.log(`XP clone running at ${server.url}`);

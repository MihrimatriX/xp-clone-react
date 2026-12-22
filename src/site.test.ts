import { expect, test } from "bun:test";
import { DESCRIPTION, PUBLIC_FILES, TITLE, fillPage, manifest, notFound, robots, sitemap } from "./site";

const PAGES = "https://mihrimatrix.github.io/xp-clone-react";
const page = await Bun.file(`${import.meta.dir}/index.html`).text();
const attr = (html: string, start: string) => html.match(new RegExp(`<${start} (?:content|href)="([^"]*)"`))?.[1];

test("the title and description fit in a search result", () => {
  expect(TITLE.length).toBeLessThanOrEqual(60);
  expect(DESCRIPTION.length).toBeLessThanOrEqual(160);
});

test("the head names the public address wherever crawlers need an absolute one", () => {
  const html = fillPage(page, PAGES);
  expect(attr(html, 'link rel="canonical"')).toBe(`${PAGES}/`);
  expect(attr(html, 'meta property="og:url"')).toBe(`${PAGES}/`);
  expect(attr(html, 'meta property="og:image"')).toBe(`${PAGES}/og.png`);
  expect(attr(html, 'meta name="twitter:image"')).toBe(`${PAGES}/og.png`);
  const data = JSON.parse(html.match(/<script type="application\/ld\+json">(.*?)<\/script>/)![1]!);
  expect(data).toMatchObject({ "@type": "WebApplication", url: `${PAGES}/`, description: DESCRIPTION });
});

test("files next to the page are linked relatively, so a project page finds them", () => {
  const html = fillPage(page, PAGES);
  for (const rel of ["apple-touch-icon", "manifest"]) expect(attr(html, `link rel="${rel}"`)).toMatch(/^[a-z]/);
  expect(attr(html, 'link rel="icon"')).toBe("favicon.ico");
});

test("a build that doesn't know its address leaves out what would be wrong", () => {
  const html = fillPage(page, "");
  expect(html).toContain(TITLE);
  expect(html).not.toMatch(/canonical|og:url|og:image|ld\+json/);
  expect(robots("")).not.toContain("Sitemap");
});

test("a page without its slots is an error, not a page without a title", () => {
  expect(() => fillPage("<html></html>", PAGES)).toThrow("site-head");
});

test("an address is escaped before it goes into a tag", () => {
  expect(fillPage(page, 'https://x.test/"><script>')).not.toContain('"><script>');
  expect(sitemap("https://x.test/a&b")).toContain("https://x.test/a&#38;b/");
});

test("robots.txt and the sitemap agree on the address", () => {
  expect(robots(PAGES)).toContain(`Sitemap: ${PAGES}/sitemap.xml`);
  const map = sitemap(PAGES, new Date("2026-12-22T10:00:00Z"));
  expect(map).toContain(`<loc>${PAGES}/</loc>`);
  expect(map).toContain("<lastmod>2026-12-22</lastmod>");
});

test("the 404 page leads back to the site from an address of any depth", () => {
  expect(notFound(PAGES)).toContain('href="/xp-clone-react/"');
  expect(notFound("http://localhost:3000")).toContain('href="/"');
  expect(notFound(PAGES)).toContain("noindex");
});

/** Width and height from a PNG's header. */
const pngSize = async (file: string) => {
  const head = new DataView(
    await Bun.file(`${import.meta.dir}/../public/${file}`)
      .slice(0, 24)
      .arrayBuffer(),
  );
  return `${head.getUint32(16)}x${head.getUint32(20)}`;
};
test("every picture is there, in the size the manifest and the head promise", async () => {
  const { icons, screenshots } = JSON.parse(manifest());
  for (const i of [...icons, ...screenshots]) expect(await pngSize(i.src)).toBe(i.sizes);
  expect(await pngSize("apple-touch-icon.png")).toBe("180x180");
  for (const f of PUBLIC_FILES) expect(await Bun.file(`${import.meta.dir}/../public/${f}`).exists()).toBe(true);
});

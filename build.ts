// `bun build` on the CLI can't take plugins, so the static build goes through the API.
import { rmSync } from "fs";
import { ownSound, ownWallpaper, SOUNDS } from "./src/drop-ins";
import { fillPage, manifest, notFound, PUBLIC_FILES, robots, sitemap } from "./src/site";
import xpCssFix from "./xp-css-fix";

rmSync("dist", { recursive: true, force: true }); // not "./dist": Bun on Windows silently deletes nothing then

const result = await Bun.build({
  entrypoints: ["./src/index.html"],
  outdir: "./dist",
  target: "browser",
  minify: true,
  sourcemap: "linked",
  define: { "process.env.NODE_ENV": JSON.stringify("production") },
  plugins: [xpCssFix],
});
for (const log of result.logs) console.error(log);
if (!result.success) process.exit(1);

// The files and head tags the server makes for each request. They need the public address of the site.
const base = process.env.SITE_URL?.replace(/\/+$/, "") ?? "";
if (!base) console.warn("SITE_URL is not set: the build has no canonical link, preview picture or sitemap.");
await Bun.write("./dist/index.html", fillPage(await Bun.file("./dist/index.html").text(), base));
await Bun.write("./dist/404.html", notFound(base)); // GitHub Pages shows this one by itself
await Bun.write("./dist/site.webmanifest", manifest());
await Bun.write("./dist/robots.txt", robots(base));
if (base) await Bun.write("./dist/sitemap.xml", sitemap(base, new Date()));
for (const f of PUBLIC_FILES) await Bun.write(`./dist/${f}`, Bun.file(`./public/${f}`));
// Frozen copy of the server's /wallpapers/bliss route. Only a photo: an extensionless SVG wouldn't render on a static host.
const photo = await ownWallpaper();
if (photo) await Bun.write("./dist/wallpapers/bliss", photo);
// And of /sounds/*. A missing file would be a 404 in the visitor's console for each sound, so those are there but empty.
for (const name of SOUNDS) await Bun.write(`./dist/sounds/${name}`, (await ownSound(name)) ?? "");
console.log(result.outputs.map((o) => `${o.path.split(/[\\/]/).at(-1)}  ${(o.size / 1024).toFixed(1)} KB`).join("\n"));

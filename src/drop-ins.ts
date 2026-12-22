// Files the owner of the site may put in public/ to replace what is drawn or synthesized. Used by the server and by build.ts.
const PUBLIC = `${import.meta.dir}/../public`;

/** Every sound Windows makes; public/sounds/<name>.(wav|mp3|ogg) replaces one. */
export const SOUNDS = [
  "startup",
  "logon",
  "logoff",
  "shutdown",
  "error",
  "exclamation",
  "ding",
  "notify",
  "recycle",
  "navigate",
  "online",
  "message",
  "nudge",
  "beep",
] as const;

async function firstExisting(path: string, exts: string[]) {
  for (const ext of exts) {
    const file = Bun.file(`${PUBLIC}/${path}.${ext}`);
    if (await file.exists()) return file;
  }
}
export const ownWallpaper = () => firstExisting("wallpapers/bliss", ["jpg", "png", "bmp", "webp"]);
export const ownSound = async (name: string) =>
  SOUNDS.some((s) => s === name) ? firstExisting(`sounds/${name}`, ["wav", "mp3", "ogg"]) : undefined;

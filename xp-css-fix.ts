import type { BunPlugin } from "bun";

// xp.css 0.2.6 needs two repairs on load:
// - Selectors like `progress:not([value]):before:not([value])`, which Bun's spec-strict CSS parser rejects.
//   The trailing :not() is redundant, so it is dropped.
// - Its fonts: Windows 98's bitmap "MS Sans Serif" and Arial. Windows XP's interface is Tahoma throughout.
export default {
  name: "xp-css-fix",
  setup(build) {
    build.onLoad({ filter: /xp\.css[\\/]dist[\\/]XP\.css$/ }, async ({ path }) => {
      const css = (await Bun.file(path).text())
        .replace(/(:before|:after|::[\w-]+):not\(\[value\]\)/g, "$1")
        .replace(/@font-face\s*{[^}]*}/g, "")
        .replace(/font-family:\s*(?:"Pixelated MS Sans Serif",\s*)?Arial/g, "font-family:Tahoma,sans-serif")
        .replace(/\/\*# sourceMappingURL=.*?\*\//g, "");
      return { contents: css, loader: "css" };
    });
  },
} satisfies BunPlugin;

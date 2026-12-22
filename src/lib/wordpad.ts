// WordPad documents are stored as a small, allow-listed subset of HTML inside .rtf files.
// Files can come from anywhere on the virtual disk (Notepad can write one), so everything is filtered on load.

const TAGS = new Set("b strong i em u s strike sub sup font span div p br ul ol li h1 h2 h3 blockquote".split(" "));
const ATTRS = new Set(["style", "color", "face", "size", "align"]);
const STYLES = new Set([
  "color",
  "background-color",
  "font-family",
  "font-size",
  "font-weight",
  "font-style",
  "text-decoration",
  "text-decoration-line",
  "text-align",
  "text-indent",
  "margin-left",
  "margin-right",
]);

/** Keeps only the formatting properties WordPad itself writes; drops url(), expressions and the rest. */
export function cleanStyle(style: string) {
  return style
    .split(";")
    .map((d) => d.split(":"))
    .filter(([p, v]) => p && v !== undefined && STYLES.has(p.trim().toLowerCase()))
    .map(([p, ...v]) => [p!.trim().toLowerCase(), v.join(":").trim()] as const)
    .filter(([, v]) => v && !/url\(|expression|javascript:|[<>]/i.test(v))
    .map(([p, v]) => `${p}: ${v}`)
    .join("; ");
}

/** Plain text (a .txt opened in WordPad) as paragraphs. */
export const textToHtml = (text: string) =>
  text
    .split("\n")
    .map((l) => `<div>${l.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;") || "<br>"}</div>`)
    .join("");

/** The selection as offsets into the page's text, and back: what Find and Replace work with. */
export function selectedOffsets(root: HTMLElement): [from: number, to: number] {
  const s = getSelection();
  if (!s?.rangeCount || !root.contains(s.anchorNode)) return [0, 0];
  const r = s.getRangeAt(0),
    before = document.createRange();
  before.setStart(root, 0);
  before.setEnd(r.startContainer, r.startOffset);
  const from = before.toString().length;
  return [from, from + r.toString().length];
}
export function selectOffsets(root: HTMLElement, from: number, to: number) {
  const range = document.createRange(),
    texts = document.createTreeWalker(root, NodeFilter.SHOW_TEXT);
  let at = 0;
  for (let n = texts.nextNode(); n; n = texts.nextNode()) {
    const end = at + (n.nodeValue?.length ?? 0);
    if (from >= at && from < end) range.setStart(n, from - at);
    if (to > at && to <= end) {
      range.setEnd(n, to - at);
      break;
    }
    at = end;
  }
  getSelection()?.removeAllRanges();
  getSelection()?.addRange(range);
  range.startContainer.parentElement?.scrollIntoView({ block: "nearest" });
}

/** Parses `html` with the browser and rebuilds it from allowed tags and attributes only. */
export function sanitize(html: string, doc: Document = new DOMParser().parseFromString("", "text/html")) {
  const src = new DOMParser().parseFromString(html, "text/html").body;
  const copy = (from: Node, to: Node) => {
    for (const n of from.childNodes) {
      if (n.nodeType === Node.TEXT_NODE) to.appendChild(doc.createTextNode(n.textContent ?? ""));
      else if (n instanceof Element) {
        const tag = n.tagName.toLowerCase();
        // Unknown wrappers keep their text; script-like elements go entirely.
        if (["script", "style", "iframe", "object", "embed", "template", "svg", "math"].includes(tag)) continue;
        if (!TAGS.has(tag)) {
          copy(n, to);
          continue;
        }
        const el = doc.createElement(tag);
        for (const a of n.attributes) {
          const name = a.name.toLowerCase();
          if (!ATTRS.has(name)) continue;
          const v = name === "style" ? cleanStyle(a.value) : a.value;
          if (v && !/[<>"]|javascript:/i.test(v)) el.setAttribute(name, v);
        }
        copy(n, el);
        to.appendChild(el);
      }
    }
  };
  const out = doc.createElement("div");
  copy(src, out);
  return out.innerHTML;
}

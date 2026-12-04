/** Size of an SVG from its root tag: width/height, else the viewBox. */
export function svgSize(svg: string): { w: number; h: number } | null {
  const root = /<svg\b[^>]*>/i.exec(svg)?.[0];
  if (!root) return null;
  const attr = (n: string) => new RegExp(`\\s${n}\\s*=\\s*["']([^"']*)["']`, "i").exec(root)?.[1];
  const box = attr("viewBox")
    ?.trim()
    .split(/[\s,]+/)
    .map(Number);
  const num = (v?: string) => (v && /^\s*[\d.]+\s*(px)?\s*$/.test(v) ? parseFloat(v) : undefined);
  const w = num(attr("width")) ?? box?.[2],
    h = num(attr("height")) ?? box?.[3];
  return w && h && w > 0 && h > 0 ? { w, h } : null;
}

/**
 * Turns an SVG a quarter turn and stays vector: the original goes inside a new root that is
 * rotated and translated back into view, with width and height swapped.
 */
export function rotateSvg(svg: string, clockwise: boolean): string {
  const size = svgSize(svg);
  if (!size) throw new Error("SVG has no size");
  const { w, h } = size;
  const body = svg.replace(/^\s*<\?xml[^>]*\?>/i, "").replace(/<!DOCTYPE[^>]*>/i, "");
  const transform = clockwise ? `translate(${h} 0) rotate(90)` : `translate(0 ${w}) rotate(-90)`;
  // The inner svg gets an explicit size so percentages in it still resolve against the original box.
  const inner = body.replace(/<svg\b[^>]*>/i, (tag) =>
    tag
      .replace(/\s(?:width|height)\s*=\s*(?:"[^"]*"|'[^']*')/gi, "")
      .replace(/^<svg/i, `<svg width="${w}" height="${h}"`),
  );
  return `<svg xmlns="http://www.w3.org/2000/svg" xmlns:xlink="http://www.w3.org/1999/xlink" width="${h}" height="${w}" viewBox="0 0 ${h} ${w}"><g transform="${transform}">${inner}</g></svg>`;
}

const SVG_URL = /^data:image\/svg\+xml(;[^,]*)?,/i;
export const isSvgDataUrl = (url: string) => SVG_URL.test(url);
export function svgFromDataUrl(url: string): string {
  const [, params = ""] = SVG_URL.exec(url) ?? [];
  const data = url.slice(url.indexOf(",") + 1);
  return /;base64/i.test(params)
    ? new TextDecoder().decode(Uint8Array.from(atob(data), (c) => c.charCodeAt(0)))
    : decodeURIComponent(data);
}
export const svgToDataUrl = (svg: string) => `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg)}`;

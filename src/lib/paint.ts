// Pixel tools for Paint. Everything is drawn with fillRect stamps so edges stay hard,
// like XP's Paint, and flood fill doesn't leak through anti-aliased seams.
export type Tool =
  | "freeselect"
  | "select"
  | "eraser"
  | "fill"
  | "pick"
  | "zoom"
  | "pencil"
  | "brush"
  | "airbrush"
  | "text"
  | "line"
  | "curve"
  | "rect"
  | "polygon"
  | "ellipse"
  | "roundrect";
export type Point = readonly [x: number, y: number];
type Ctx = CanvasRenderingContext2D;

type Tip = "round" | "square" | "slash" | "backslash";
/** Paint's twelve brushes, in the order its option box shows them. */
export const BRUSHES: [Tip, number][] = [
  ["round", 7],
  ["round", 4],
  ["round", 1],
  ["square", 8],
  ["square", 5],
  ["square", 2],
  ["slash", 8],
  ["slash", 5],
  ["slash", 2],
  ["backslash", 8],
  ["backslash", 5],
  ["backslash", 2],
];

/** Bresenham: calls `at` for every pixel step from one point to the other. */
export function along(x0: number, y0: number, x1: number, y1: number, at: (x: number, y: number) => void) {
  const dx = Math.abs(x1 - x0),
    dy = -Math.abs(y1 - y0),
    sx = x0 < x1 ? 1 : -1,
    sy = y0 < y1 ? 1 : -1;
  for (let err = dx + dy; ;) {
    at(x0, y0);
    if (x0 === x1 && y0 === y1) return;
    const e2 = 2 * err;
    if (e2 >= dy) {
      err += dy;
      x0 += sx;
    }
    if (e2 <= dx) {
      err += dx;
      y0 += sy;
    }
  }
}

/** How far row `y` of a box `h` tall, with corners rounded by rx and ry, starts in from its side. */
function inset(y: number, h: number, rx: number, ry: number) {
  const d = ry - Math.min(y, h - 1 - y) - 0.5;
  return d <= 0 ? 0 : Math.round(rx * (1 - Math.sqrt(Math.max(0, 1 - (d / ry) ** 2))));
}

function stamp(g: Ctx, x: number, y: number, size: number, tip: Tip) {
  const l = x - (size >> 1),
    t = y - (size >> 1);
  if (tip === "square") return g.fillRect(l, t, size, size);
  for (let i = 0; i < size; i++) {
    const cut = inset(i, size, size / 2, size / 2);
    if (tip === "round") g.fillRect(l + cut, t + i, size - 2 * cut, 1);
    else g.fillRect(l + (tip === "slash" ? size - 1 - i : i), t + i, 2, 1); // 2 wide, or diagonal strokes get holes
  }
}

export function line(
  g: Ctx,
  x0: number,
  y0: number,
  x1: number,
  y1: number,
  size: number,
  color: string,
  tip: Tip = "square",
) {
  g.fillStyle = color;
  along(x0, y0, x1, y1, (x, y) => stamp(g, x, y, size, tip));
}

/** The Color Eraser (right button): only pixels of one color turn into the other. */
export function eraseColor(g: Ctx, x: number, y: number, size: number, from: string, to: string) {
  const l = x - (size >> 1),
    t = y - (size >> 1),
    img = g.getImageData(l, t, size, size),
    px = new Uint32Array(img.data.buffer),
    [a, b] = [toPixel(from), toPixel(to)];
  px.forEach((p, i) => {
    if (p === a) px[i] = b;
  });
  g.putImageData(img, l, t);
}

export function spray(g: Ctx, x: number, y: number, radius: number, color: string) {
  g.fillStyle = color;
  for (let i = 0; i < radius * 2; i++) {
    const a = Math.random() * Math.PI * 2,
      r = Math.random() * radius;
    g.fillRect(Math.round(x + Math.cos(a) * r), Math.round(y + Math.sin(a) * r), 1, 1);
  }
}

/** Shift held: squares, circles and lines at multiples of 45 degrees. */
export function constrain(tool: Tool, x0: number, y0: number, x: number, y: number): Point {
  const dx = x - x0,
    dy = y - y0,
    d = Math.max(Math.abs(dx), Math.abs(dy));
  if (tool === "line" && Math.abs(dx) > 2 * Math.abs(dy)) return [x, y0];
  if (tool === "line" && Math.abs(dy) > 2 * Math.abs(dx)) return [x0, y];
  return [x0 + (dx < 0 ? -d : d), y0 + (dy < 0 ? -d : d)];
}

/** fill: 0 outline only, 1 outline in `fg` filled with `bg`, 2 filled with `fg`. */
export function shape(
  g: Ctx,
  tool: Tool,
  x0: number,
  y0: number,
  x1: number,
  y1: number,
  fg: string,
  bg: string,
  fill: number,
  size: number,
) {
  if (tool === "line") return line(g, x0, y0, x1, y1, size, fg);
  const l = Math.min(x0, x1),
    t = Math.min(y0, y1),
    w = Math.abs(x1 - x0) + 1,
    h = Math.abs(y1 - y0) + 1;
  // Rectangle, rounded rectangle and ellipse only differ in how much of the corner is cut off.
  const corner = tool === "rect" ? 0 : tool === "roundrect" ? 8 : Infinity,
    rx = Math.min(corner, w / 2),
    ry = Math.min(corner, h / 2);
  const span = (color: string, from: number, y: number, n: number) => {
    g.fillStyle = color;
    g.fillRect(l + from, t + y, n, 1);
  };
  for (let y = 0; y < h; y++) {
    const a = inset(y, h, rx, ry),
      iy = y - size,
      ih = h - 2 * size;
    const b = size + inset(iy, ih, Math.max(0, rx - size), Math.max(0, ry - size)); // where the inside begins
    if (fill === 2 || iy < 0 || iy >= ih || w <= 2 * b) {
      span(fg, a, y, w - 2 * a);
      continue;
    }
    span(fg, a, y, b - a);
    span(fg, w - b, y, b - a);
    if (fill) span(bg, b, y, w - 2 * b);
  }
}

/** The stretches of scanline `y` that lie inside a polygon. */
export function spans(pts: readonly Point[], y: number): [from: number, to: number][] {
  const xs: number[] = [];
  pts.forEach(([x0, y0], i) => {
    const [x1, y1] = pts[(i + 1) % pts.length]!;
    if (y0 <= y !== y1 <= y) xs.push(x0 + ((y - y0) / (y1 - y0)) * (x1 - x0));
  });
  xs.sort((a, b) => a - b);
  return Array.from({ length: xs.length >> 1 }, (_, i) => [Math.ceil(xs[2 * i]!), Math.floor(xs[2 * i + 1]!)]);
}
export function bounds(pts: readonly Point[]) {
  const xs = pts.map((p) => p[0]),
    ys = pts.map((p) => p[1]),
    x = Math.min(...xs),
    y = Math.min(...ys);
  return { x, y, w: Math.max(...xs) - x + 1, h: Math.max(...ys) - y + 1 };
}
export function polygon(g: Ctx, pts: readonly Point[], fg: string, bg: string, fill: number, size: number) {
  const { y, h } = bounds(pts);
  g.fillStyle = fill === 2 ? fg : bg;
  if (fill)
    for (let row = y; row < y + h; row++) for (const [a, b] of spans(pts, row)) g.fillRect(a, row, b - a + 1, 1);
  pts.forEach(([x0, y0], i) => {
    const [x1, y1] = pts[(i + 1) % pts.length]!;
    line(g, x0, y0, x1, y1, fill === 2 ? 1 : size, fg);
  });
}
/** A line from `a` to `b`, pulled towards one or two more points. */
export function curve(g: Ctx, [a, b, c = a, d = c === a ? b : c]: readonly Point[], size: number, color: string) {
  if (!a || !b || !c || !d) return;
  const steps = 48;
  const at = (t: number, i: 0 | 1) =>
    Math.round((1 - t) ** 3 * a[i] + 3 * (1 - t) ** 2 * t * c[i] + 3 * (1 - t) * t ** 2 * d[i] + t ** 3 * b[i]);
  for (let i = 0; i < steps; i++)
    line(g, at(i / steps, 0), at(i / steps, 1), at((i + 1) / steps, 0), at((i + 1) / steps, 1), size, color);
}

const toPixel = (hex: string) => {
  const n = parseInt(hex.slice(1), 16);
  return ((255 << 24) | ((n & 0xff) << 16) | (((n >> 8) & 0xff) << 8) | (n >> 16)) >>> 0; // RGBA bytes read as little-endian uint32
};
export const toHex = (d: Uint8ClampedArray | number[]) =>
  "#" + [d[0], d[1], d[2]].map((v) => (v ?? 0).toString(16).padStart(2, "0")).join("");
export const toRgb = (hex: string) =>
  [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16)) as [number, number, number];

/** Hue, saturation and luminosity on the 0-240 scale of Windows' color dialog. */
export function toHsl(hex: string): [number, number, number] {
  const [r, g, b] = toRgb(hex).map((v) => v / 255) as [number, number, number];
  const max = Math.max(r, g, b),
    min = Math.min(r, g, b),
    d = max - min,
    l = (max + min) / 2;
  if (!d) return [160, 0, Math.round(l * 240)];
  const h = max === r ? ((g - b) / d + 6) % 6 : max === g ? (b - r) / d + 2 : (r - g) / d + 4;
  return [Math.round(h * 40) % 240, Math.round((d / (1 - Math.abs(2 * l - 1))) * 240), Math.round(l * 240)];
}
export function fromHsl(h: number, s: number, l: number) {
  const L = l / 240,
    a = (s / 240) * Math.min(L, 1 - L);
  return toHex(
    [0, 8, 4].map((n) => {
      const k = (n + h / 20) % 12;
      return Math.round(255 * (L - a * Math.max(-1, Math.min(k - 3, 9 - k, 1))));
    }),
  );
}

/** Scanline flood fill on exact colour matches. */
export function floodFill(img: ImageData, x: number, y: number, hex: string) {
  const { width: w, height: h } = img,
    px = new Uint32Array(img.data.buffer);
  const target = px[y * w + x],
    color = toPixel(hex);
  if (target === undefined || target === color) return;
  const stack = [x, y];
  while (stack.length) {
    const cy = stack.pop()!;
    let cx = stack.pop()!;
    while (cx > 0 && px[cy * w + cx - 1] === target) cx--;
    let up = false,
      down = false;
    for (; cx < w && px[cy * w + cx] === target; cx++) {
      px[cy * w + cx] = color;
      const above = cy > 0 && px[(cy - 1) * w + cx] === target,
        below = cy < h - 1 && px[(cy + 1) * w + cx] === target;
      if (above && !up) stack.push(cx, cy - 1);
      if (below && !down) stack.push(cx, cy + 1);
      up = above;
      down = below;
    }
  }
}

// ---- Whole pictures: each takes a canvas and returns a new one. ----
type Picture = HTMLCanvasElement;
export const context = (c: Picture) => c.getContext("2d", { willReadFrequently: true })!;
export function picture(w: number, h: number, draw?: (g: Ctx) => void): Picture {
  const c = document.createElement("canvas");
  [c.width, c.height] = [Math.max(1, Math.round(w)), Math.max(1, Math.round(h))];
  const g = context(c);
  g.imageSmoothingEnabled = false;
  draw?.(g);
  return c;
}
export const fromPixels = (img: ImageData) => picture(img.width, img.height, (g) => g.putImageData(img, 0, 0));
/** Image > Attributes: a new size, with `bg` where the picture grew. */
export const resized = (p: Picture, w: number, h: number, bg: string) =>
  picture(w, h, (g) => {
    g.fillStyle = bg;
    g.fillRect(0, 0, w, h);
    g.drawImage(p, 0, 0);
  });
export const flipped = (p: Picture, how: "horizontal" | "vertical") =>
  picture(p.width, p.height, (g) => {
    if (how === "horizontal") g.setTransform(-1, 0, 0, 1, p.width, 0);
    else g.setTransform(1, 0, 0, -1, 0, p.height);
    g.drawImage(p, 0, 0);
  });
export const rotated = (p: Picture, degrees: 90 | 180 | 270) => {
  const [w, h] = degrees === 180 ? [p.width, p.height] : [p.height, p.width];
  return picture(w, h, (g) => {
    g.translate(w / 2, h / 2);
    g.rotate((degrees * Math.PI) / 180);
    g.drawImage(p, -p.width / 2, -p.height / 2);
  });
};
/** Image > Stretch/Skew: percentages first, then degrees. */
export function stretched(p: Picture, sx: number, sy: number, skewX: number, skewY: number, bg: string) {
  const [w, h] = [(p.width * sx) / 100, (p.height * sy) / 100],
    [kx, ky] = [Math.tan((skewX * Math.PI) / 180), Math.tan((skewY * Math.PI) / 180)],
    [W, H] = [w + h * Math.abs(kx), h + w * Math.abs(ky)];
  return picture(W, H, (g) => {
    g.fillStyle = bg;
    g.fillRect(0, 0, W, H);
    g.setTransform(1, ky, kx, 1, kx < 0 ? -h * kx : 0, ky < 0 ? -w * ky : 0);
    g.drawImage(p, 0, 0, w, h);
  });
}
const recolored = (p: Picture, change: (px: Uint32Array) => void) => {
  const img = context(p).getImageData(0, 0, p.width, p.height);
  change(new Uint32Array(img.data.buffer));
  return fromPixels(img);
};
export const inverted = (p: Picture) =>
  recolored(p, (px) => px.forEach((v, i) => (px[i] = v >>> 24 ? (v ^ 0xffffff) >>> 0 : 0)));
/** Transparent selections: the background color lets the picture underneath show through. */
export const without = (p: Picture, color: string) =>
  recolored(p, (px) => {
    const c = toPixel(color);
    px.forEach((v, i) => {
      if (v === c) px[i] = 0;
    });
  });

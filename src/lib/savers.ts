// The screen savers, each drawing into whatever space it is given: the whole screen or Display Properties' monitor.
import { childrenOf, useFs, type FsNode } from "../store/fs";
import { scene, type Scene } from "./gl";
import { hasOptions, optionsOf, type SavedOptions, type SaverName, type SaverOptions } from "./saver-options";
import { flowerBox, flyingObjects, pipes3d, text3d, type Frame } from "./savers3d";

interface Flat extends Frame {
  /** Slideshow only: moves to another picture. */
  step?: (by: number) => void;
}
type Setup<N extends SaverName> = (g: CanvasRenderingContext2D, o: SaverOptions[N]) => Flat;

const black = (g: CanvasRenderingContext2D, w: number, h: number) => {
  g.fillStyle = "#000";
  g.fillRect(0, 0, w, h);
};

const starfield: Setup<"Starfield"> = (g, o) => {
  const spawn = () => ({ x: Math.random() * 2 - 1, y: Math.random() * 2 - 1, z: Math.random() });
  const stars = Array.from({ length: o.stars }, spawn);
  return (w, h, dt) => {
    const cx = w / 2,
      cy = h / 2,
      scale = Math.max(0.5, w / 1000);
    black(g, w, h);
    for (const s of stars) {
      s.z -= dt * (0.06 + (o.speed / 100) * 0.6);
      // Past the edge of the screen, it starts again far away.
      if (s.z <= Math.max(0.02, Math.abs(s.x), Math.abs(s.y))) Object.assign(s, spawn(), { z: 1 });
      const size = (1.2 + (1 - s.z) * 3.8) * scale;
      g.fillStyle = `rgb(255 255 255 / ${Math.min(1, 1.35 - s.z)})`;
      g.fillRect(cx + (s.x / s.z) * cx, cy + (s.y / s.z) * cy, size, size);
    }
  };
};

const marquee: Setup<"Marquee"> = (g, o) => {
  let x = 1,
    y = 0.5;
  return (w, h, dt) => {
    g.fillStyle = o.background;
    g.fillRect(0, 0, w, h);
    // Sizes are meant for a 768-line screen, so the little monitor shows the same picture.
    const px = Math.max(8, (o.font.size * (4 / 3) * h) / 768);
    g.font = `${o.font.italic ? "italic " : ""}${o.font.bold ? "bold " : ""}${px}px "${o.font.name}"`;
    g.textBaseline = "middle";
    g.fillStyle = o.color;
    const low = px / h;
    g.fillText(o.text, x * w, (o.random ? low / 2 + y * (1 - low) : 0.5) * h);
    x -= dt * (0.03 + (o.speed / 100) * 0.3);
    if (x * w > -g.measureText(o.text).width) return;
    x = 1;
    y = Math.random();
  };
};

interface Dot {
  x: number;
  y: number;
  vx: number;
  vy: number;
}
const speedOf = (slow: number, fast: number) => (slow + Math.random() * (fast - slow)) * (Math.random() < 0.5 ? -1 : 1);
const dot = (slow: number, fast: number): Dot => ({
  x: Math.random(),
  y: Math.random(),
  vx: speedOf(slow, fast),
  vy: speedOf(slow, fast),
});
const fly = (p: Dot, dt: number) => {
  p.x += p.vx * dt;
  p.y += p.vy * dt;
  if (p.x < 0 || p.x > 1) p.vx = Math.abs(p.vx) * (p.x < 0 ? 1 : -1);
  if (p.y < 0 || p.y > 1) p.vy = Math.abs(p.vy) * (p.y < 0 ? 1 : -1);
};
/** Remembers where some points were at even steps of time, newest first. */
function trail(points: Dot[], gap: number) {
  let past: [x: number, y: number][][] = [],
    due = 0;
  return (dt: number, length: number) => {
    points.forEach((p) => fly(p, dt));
    const now = points.map((p): [number, number] => [p.x, p.y]);
    due -= dt;
    if (due <= 0) {
      past = [now, ...past].slice(0, length);
      due = gap;
    }
    return [now, ...past.slice(1)];
  };
}

/** Outlines with four corners bouncing around, each dragging a fan of older copies behind it. */
const mystify: Setup<"Mystify"> = (g, o) => {
  const shapes = o.shapes
    .filter((s) => s.on)
    .map((s) => ({
      ...s,
      hue: Math.random() * 360,
      follow: trail(
        Array.from({ length: 4 }, () => dot(0.12, 0.36)),
        0.07,
      ),
    }));
  return (w, h, dt) => {
    black(g, w, h);
    g.lineWidth = Math.max(0.6, w / 1000);
    for (const s of shapes) {
      s.hue += dt * 15;
      s.follow(dt, s.lines).forEach((corners, i) => {
        g.strokeStyle = s.random
          ? `hsl(${s.hue} 100% 55%)`
          : `color-mix(in srgb, ${s.from}, ${s.to} ${(i / Math.max(1, s.lines - 1)) * 100}%)`;
        g.beginPath();
        for (const [x, y] of corners) g.lineTo(x * w, y * h);
        g.closePath();
        g.stroke();
      });
    }
  };
};

/** Closed loops of smoothly joined Bézier curves, trailing older copies. */
const beziers: Setup<"Beziers"> = (g, o) => {
  const pace = 0.2 + (o.speed / 100) * 1.6;
  const loops = Array.from({ length: o.curves }, () => ({
    hue: Math.random() * 360,
    follow: trail(
      Array.from({ length: 5 }, () => dot(0.12, 0.34)),
      0.045 / pace,
    ),
  }));
  return (w, h, dt) => {
    black(g, w, h);
    g.lineWidth = Math.max(0.6, (o.width * w) / 1000);
    for (const loop of loops) {
      loop.hue += dt * 12;
      loop.follow(dt * pace, o.lines).forEach((points, copy) => {
        g.strokeStyle = `hsl(${loop.hue + copy * 6} 100% ${58 - (copy / o.lines) * 26}%)`;
        g.beginPath();
        const n = points.length,
          at = (i: number) => points[(i + n) % n]!;
        g.moveTo(at(0)[0] * w, at(0)[1] * h);
        // Each point's handles run along the line between its neighbors, which joins the curves without a kink.
        for (let i = 0; i < n; i++) {
          const [p, q] = [at(i), at(i + 1)],
            [before, after] = [at(i - 1), at(i + 2)];
          g.bezierCurveTo(
            (p[0] + (q[0] - before[0]) * 0.45) * w,
            (p[1] + (q[1] - before[1]) * 0.45) * h,
            (q[0] - (after[0] - p[0]) * 0.45) * w,
            (q[1] - (after[1] - p[1]) * 0.45) * h,
            q[0] * w,
            q[1] * h,
          );
        }
        g.stroke();
      });
    }
  };
};

/** Ways to bring in the next picture: each clips it to the part that shows so far, `t` from 0 to 1. */
const EFFECTS: ((g: CanvasRenderingContext2D, w: number, h: number, t: number) => void)[] = [
  (g, _w, _h, t) => (g.globalAlpha = t),
  (g, w, h, t) => g.rect(0, 0, w * t, h),
  (g, w, h, t) => g.rect(0, h * (1 - t), w, h * t),
  (g, w, h, t) => g.rect((w * (1 - t)) / 2, (h * (1 - t)) / 2, w * t, h * t),
  (g, w, h, t) => g.arc(w / 2, h / 2, (Math.hypot(w, h) / 2) * t, 0, Math.PI * 2),
  (g, w, h, t) => {
    for (let i = 0; i < 12; i++) g.rect(0, (i * h) / 12, w, (h / 12) * t); // blinds
  },
  (g, w, h, t) => {
    for (let i = 0; i < 80; i++)
      if ((i * 37) % 80 < t * 80) g.rect(((i % 10) * w) / 10, (((i / 10) | 0) * h) / 8, w / 10 + 1, h / 8 + 1);
  },
];
const isPicture = (n: FsNode) => n.type === "file" && n.content.startsWith("data:image/");
/** The pictures of a folder and the folders in it. */
const picturesIn = (folder: string): FsNode[] => {
  const { nodes } = useFs.getState();
  return childrenOf(nodes, folder).flatMap((n) => (n.type === "folder" ? picturesIn(n.id) : isPicture(n) ? [n] : []));
};
const slideshow: Setup<"My Pictures Slideshow"> = (g, o) => {
  const pictures = picturesIn(o.folder).map((n) => {
    const image = new Image();
    image.src = n.content;
    return { name: n.name, image };
  });
  let index = Math.floor(Math.random() * pictures.length),
    before = -1, // the picture being replaced
    since = 0,
    effect = 0;
  const step = (by: number) => {
    if (pictures.length < 2) return;
    before = index;
    index = (index + by + pictures.length) % pictures.length;
    since = 0;
    effect = Math.floor(Math.random() * EFFECTS.length);
  };
  const show = (i: number, w: number, h: number) => {
    const { image, name } = pictures[i]!;
    black(g, w, h);
    if (!image.complete || !image.naturalWidth) return;
    const fit = Math.min(w / image.naturalWidth, h / image.naturalHeight) * (o.size / 100);
    const k = o.stretch ? fit : Math.min(fit, 1);
    const [iw, ih] = [image.naturalWidth * k, image.naturalHeight * k];
    g.drawImage(image, (w - iw) / 2, (h - ih) / 2, iw, ih);
    if (!o.names) return;
    g.font = `${Math.max(8, h / 55)}px Tahoma, sans-serif`;
    g.textBaseline = "top";
    g.fillStyle = "#fff";
    g.fillText(name, h / 60, h / 60);
  };
  const frame: Flat = (w, h, dt) => {
    if (!pictures.length) {
      black(g, w, h);
      g.font = `${Math.max(7, h / 45)}px Tahoma, sans-serif`;
      g.textAlign = "center";
      g.fillStyle = "#fff";
      g.fillText("There are no pictures in the folder that this screen saver uses.", w / 2, h / 2, w * 0.95);
      return;
    }
    since += dt;
    if (since > o.seconds) step(1);
    const t = o.effects ? Math.min(1, since / 1.2) : 1;
    if (before >= 0 && t < 1) show(before, w, h);
    g.save();
    g.beginPath();
    if (before >= 0 && t < 1) {
      EFFECTS[effect]!(g, w, h, t);
      if (effect) g.clip();
    }
    show(index, w, h);
    g.restore();
  };
  frame.step = step;
  return frame;
};

const FLAT: { [N in SaverName]?: Setup<N> } = {
  Beziers: beziers,
  Marquee: marquee,
  "My Pictures Slideshow": slideshow,
  Mystify: mystify,
  Starfield: starfield,
};
const SOLID: { [N in SaverName]?: (scene: Scene, o: SaverOptions[N]) => Frame } = {
  "3D FlowerBox": flowerBox,
  "3D Flying Objects": flyingObjects,
  "3D Pipes": pipes3d,
  "3D Text": text3d,
};

/**
 * Starts a screen saver inside an element and returns the function that stops it. Blank just stays black.
 * `keys`: this is the real thing, not the little monitor, so the slideshow may listen to the arrow keys.
 */
export function runSaver(name: string, host: HTMLElement, saved: SavedOptions, keys = false) {
  if (!hasOptions(name)) return () => {};
  return start(name, host, optionsOf(name, saved), keys);
}
function start<N extends SaverName>(name: N, host: HTMLElement, o: SaverOptions[N], keys: boolean) {
  const canvas = document.createElement("canvas");
  host.append(canvas);
  const solid = SOLID[name] && scene(canvas, { keep: name === "3D Pipes" });
  const g = solid ? null : canvas.getContext("2d");
  const draw: Flat | undefined = solid ? SOLID[name]!(solid, o) : g ? FLAT[name]?.(g, o) : undefined;

  const stop = new AbortController();
  if (keys && draw?.step && "keys" in o && o.keys)
    addEventListener(
      "keydown",
      (e: KeyboardEvent) => {
        const by = ({ ArrowRight: 1, ArrowDown: 1, ArrowLeft: -1, ArrowUp: -1 } as Record<string, number>)[e.key];
        if (!by) return;
        draw.step!(by);
        e.stopImmediatePropagation(); // or it would end the screen saver
      },
      { capture: true, signal: stop.signal },
    );

  let raf = 0,
    last = performance.now();
  const frame = (now: number) => {
    raf = requestAnimationFrame(frame);
    const sharp = Math.min(2, devicePixelRatio),
      w = Math.round(host.clientWidth * sharp),
      h = Math.round(host.clientHeight * sharp);
    if (!w || !h) return;
    if (canvas.width !== w || canvas.height !== h) {
      canvas.width = w;
      canvas.height = h;
    }
    const dt = Math.min(0.1, Math.max(0, now - last) / 1000); // no leaps after a pause
    last = now;
    if (draw) return draw(w, h, dt);
    if (!g) return;
    black(g, w, h);
    g.font = `${Math.max(7, h / 45)}px Tahoma, sans-serif`;
    g.textAlign = "center";
    g.fillStyle = "#fff";
    g.fillText(`${name} needs 3-D graphics (WebGL), which are turned off in this browser.`, w / 2, h / 2, w * 0.95);
  };
  raf = requestAnimationFrame(frame);
  return () => {
    stop.abort();
    cancelAnimationFrame(raf);
    solid?.end();
    canvas.remove();
  };
}

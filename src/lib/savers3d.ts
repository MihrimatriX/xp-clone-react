// Windows XP's four 3-D screen savers. Each returns a function that draws the next frame.
import wallpaper from "../assets/wallpapers/windows-xp.svg";
import { clockText, systemTime } from "./clock";
import {
  add,
  mix,
  move,
  multiply,
  perspective,
  rainbow,
  rgb,
  scale,
  sheet,
  turn,
  unit,
  type M4,
  type Scene,
  type V3,
} from "./gl";
import { pipeWall, plumbing, type Pipe } from "./pipes";
import type { FlowerShape, FlyingStyle, Motion, SaverOptions } from "./saver-options";
import { TEAPOT } from "./teapot";

/** Draws one frame, `w` × `h` pixels big and `dt` seconds after the last one. */
export type Frame = (w: number, h: number, dt: number) => void;
type Setup<N extends keyof SaverOptions> = (scene: Scene, o: SaverOptions[N]) => Frame;

const TAU = Math.PI * 2;
const chance = (from: number, to: number) => from + Math.random() * (to - from);

// ---------- Things that float over the screen ----------
const HALF = 0.36; // tangent of half the camera's angle
const AWAY = 1 / HALF; // from here the screen is 2 units high
const lens = (aspect: number) => perspective(HALF, aspect, 0.2, 10);

/** A spot that drifts over the screen and turns back at the edges; `reach` is how far from the middle it may go. */
function drift(speed = 0.28) {
  const at = [0, 0],
    going = [Math.random() < 0.5 ? -speed : speed, (Math.random() < 0.5 ? -speed : speed) * 0.7];
  return (dt: number, ...reach: [x: number, y: number]): M4 => {
    for (const i of [0, 1] as const) {
      const limit = Math.max(0, reach[i]);
      at[i]! += going[i]! * dt;
      if (Math.abs(at[i]!) > limit) {
        at[i] = Math.sign(at[i]!) * limit;
        going[i] = -Math.sign(at[i]!) * Math.abs(going[i]!);
      }
    }
    return move(at[0]!, at[1]!, -AWAY);
  };
}

// ---------- 3D FlowerBox ----------
const triangle =
  (a: V3, b: V3, c: V3) =>
  (u: number, v: number): V3 =>
    mix(a, mix(b, c, v), u);
const fromCorners = (corners: V3[], faces: string[]) =>
  faces.map((f) => triangle(...([...f].map((i) => corners[+i]!) as [V3, V3, V3])));
/** The sides of each solid, how near its center they come, and how far the blossom opens. */
const SOLIDS: Record<FlowerShape, { sides: ((u: number, v: number) => V3)[]; near: number; open: number }> = {
  Cube: {
    sides: [0, 1, 2].flatMap((axis) =>
      [1, -1].map((side) => (u: number, v: number) => {
        const p: V3 = [0, 0, 0];
        p[axis] = side;
        p[(axis + 1) % 3] = u * 2 - 1;
        p[(axis + 2) % 3] = v * 2 - 1;
        return p;
      }),
    ),
    near: 1,
    open: 5.1,
  },
  Tetrahedron: {
    sides: fromCorners(
      [
        [1.6, 1.6, 1.6],
        [1.6, -1.6, -1.6],
        [-1.6, 1.6, -1.6],
        [-1.6, -1.6, 1.6],
      ],
      ["012", "031", "023", "132"],
    ),
    near: 0.92,
    open: 3,
  },
  Pyramids: {
    sides: fromCorners(
      [
        [1.4, 0, 0],
        [0, 1.4, 0],
        [0, 0, 1.4],
        [-1.4, 0, 0],
        [0, -1.4, 0],
        [0, 0, -1.4],
      ],
      ["102", "123", "135", "150", "402", "423", "435", "450"],
    ),
    near: 0.81,
    open: 5.1,
  },
};
const CLOSED = -1.1;

export const flowerBox: Setup<"3D FlowerBox"> = (scene, o) => {
  const { sides, near, open } = SOLIDS[o.shape];
  const shape = scene.shape(),
    float = drift(),
    tiles = 2 * Math.round(2 + (o.detail / 100) * 6),
    size = 0.13 + (o.size / 100) * 0.24;
  const axis: V3 = [chance(-1, 1), 1, chance(-1, 1)];
  let t = 0,
    angle = 0;
  return (w, h, dt) => {
    t += dt;
    if (o.spin) angle += dt * 1.1;
    // From a spiked star through the plain solid and a ball to a blossom, and back again.
    const phase = (t / 4.5) % 2,
      bloom = o.bloom ? CLOSED + (open - CLOSED) * (phase < 1 ? phase : 2 - phase) : 0;
    const corners: number[] = [];
    sides.forEach((side, i) => {
      const hue = i / sides.length + (o.cycle ? t / 14 : 0);
      const colors = [rainbow(hue), rainbow(hue + 1 / 3)] as const;
      sheet(
        corners,
        tiles,
        tiles,
        (u, v) => {
          const p = side(u, v);
          return add([0, 0, 0], p, 1 - bloom + (bloom * near) / Math.hypot(...p));
        },
        (r, c) => colors[o.checker ? ((r + c) & 1 ? 1 : 0) : 0],
        { smooth: o.smooth },
      );
    });
    shape.set(corners);
    const aspect = w / h;
    scene.begin(w, h, lens(aspect));
    shape.draw(multiply(float(dt, aspect - size * 1.6, 1 - size * 1.6), turn(axis, angle), scale(size)));
  };
};

// ---------- 3D Flying Objects ----------
type Sculpt = (out: number[], t: number, o: SaverOptions["3D Flying Objects"], fine: number) => void;
const wave = ([x, y, z]: V3, t: number): V3 => {
  const phase = x * 2.7 - t * 4.2,
    loose = 0.45 + (x + 1) * 0.35; // the pole side moves least
  return [x + y * 0.12, y + 0.09 * loose * Math.sin(phase + 0.8), z + 0.2 * loose * Math.sin(phase)];
};
const PANES: [x: number, y: number, color: V3][] = [
  [-0.97, 0.04, rgb("#ea5b22")],
  [0.04, 0.04, rgb("#7fba1c")],
  [-0.97, -0.76, rgb("#3f6ee6")],
  [0.04, -0.76, rgb("#f5bc1b")],
];
/** A band along a looping course, turning over as it goes. */
const ribbon = (out: number[], t: number, o: { smooth: boolean }, fine: number, shift: number, hue: number) =>
  sheet(
    out,
    fine * 5,
    2,
    (u, v) => {
      const s = t * 1.3 + u * 3.4 + shift;
      const middle: V3 = [Math.sin(s) * 0.95, Math.sin(s * 1.7 + shift) * 0.6, Math.cos(s * 1.3) * 0.6];
      return add(middle, unit([Math.cos(s * 0.9), Math.sin(s * 1.1), Math.cos(s * 0.7 + 1)]), (v - 0.5) * 0.42);
    },
    (r) => rainbow(hue + r / (fine * 9)),
    o,
  );

/** The twenty triangles of an icosahedron, each cut into four `times` over: nearly a ball. */
function ball(times: number) {
  const g = (1 + Math.sqrt(5)) / 2;
  const corners = [-1, 1].flatMap((a) =>
    [-g, g].flatMap((b): V3[] => [
      [0, a, b],
      [a, b, 0],
      [b, 0, a],
    ]),
  );
  const near = (a: V3, b: V3) => Math.hypot(...add(a, b, -1)) < 2.1;
  let faces: [V3, V3, V3][] = [];
  corners.forEach((a, i) =>
    corners.forEach((b, j) =>
      corners.forEach((c, k) => {
        if (i < j && j < k && near(a, b) && near(b, c) && near(a, c)) faces.push([unit(a), unit(b), unit(c)]);
      }),
    ),
  );
  for (let n = 0; n < times; n++)
    faces = faces.flatMap(([a, b, c]) => {
      const [x, y, z] = [unit(add(a, b)), unit(add(b, c)), unit(add(c, a))];
      return [
        [a, x, z],
        [x, b, y],
        [z, y, c],
        [x, y, z],
      ];
    });
  return faces;
}

const SCULPTS: Record<FlyingStyle, () => Sculpt> = {
  "Windows Logo": () => (out, t, o, fine) => {
    for (const [x, y, color] of PANES) {
      const [w, h, d] = [0.93, 0.72, 0.07];
      const at = (u: number, v: number, z: number) => wave([x + u * w, y + v * h, z], t);
      for (const z of [d, -d]) sheet(out, fine, fine, (u, v) => at(u, v, z), color, o);
      for (const end of [0, 1]) {
        sheet(out, fine, 1, (u, v) => at(u, end, (v * 2 - 1) * d), color, o);
        sheet(out, fine, 1, (u, v) => at(end, u, (v * 2 - 1) * d), color, o);
      }
    }
  },
  "Textured Flag": () => (out, t, o, fine) =>
    sheet(out, fine * 2, fine, (u, v) => wave([u * 2 - 1, (v * 2 - 1) * 0.75, 0], t), [1, 1, 1], o),
  Explode: () => {
    let times = 0,
      faces: [V3, V3, V3][] = [];
    return (out, t, o, fine) => {
      const wanted = fine < 9 ? 1 : fine < 16 ? 2 : 3;
      if (wanted !== times) faces = ball((times = wanted));
      const phase = (t % 7) / 7,
        apart = phase < 0.2 ? 0 : Math.sin(((phase - 0.2) / 0.8) * Math.PI);
      faces.forEach((face, i) => {
        const middle = unit(add(add(face[0], face[1]), face[2]));
        const m = turn([middle[1], middle[2], middle[0]], apart * (3 + (i % 5)));
        const spin = ([x, y, z]: V3): V3 => [
          m[0]! * x + m[4]! * y + m[8]! * z,
          m[1]! * x + m[5]! * y + m[9]! * z,
          m[2]! * x + m[6]! * y + m[10]! * z,
        ];
        const color = rainbow(middle[1] * 0.3 + (o.cycle ? t / 9 : 0));
        for (const corner of face) {
          const p = add(add(middle, middle, apart * (0.9 + (i % 7) * 0.12)), spin(add(corner, middle, -1)));
          out.push(...add([0, 0, 0], p, 0.62), ...spin(o.smooth ? corner : middle), ...color, 0, 0);
        }
      });
    };
  },
  Ribbon: () => (out, t, o, fine) => ribbon(out, t, o, fine, 0, o.cycle ? t / 9 : 0.6),
  "2 Ribbons": () => (out, t, o, fine) => {
    ribbon(out, t, o, fine, 0, o.cycle ? t / 9 : 0.6);
    ribbon(out, t, o, fine, 2.4, (o.cycle ? t / 9 : 0.6) + 0.45);
  },
  Splash: () => (out, t, o, fine) => {
    const since = t % 5; // seconds after the last drop fell
    sheet(
      out,
      fine * 3,
      fine * 3,
      (u, v) => {
        const [x, z] = [u * 2 - 1, v * 2 - 1],
          r = Math.hypot(x, z),
          front = Math.min(1, Math.max(0, (since * 0.9 - r) * 4)); // the ring has not come any farther yet
        return [x, front * 0.42 * Math.cos(r * 9 - since * 7) * Math.exp(-r * 1.3 - since * 0.75), z];
      },
      (r, c) => rainbow(Math.hypot(r / fine / 1.5 - 1, c / fine / 1.5 - 1) * 0.35 + (o.cycle ? t / 9 : 0.5)),
      o,
    );
  },
  Twist: () => (out, t, o, fine) => {
    const amount = Math.sin(t * 0.9) * 3.6;
    for (let side = 0; side < 4; side++)
      sheet(
        out,
        fine * 3,
        2,
        (u, v) => {
          const a = (side * TAU) / 4 + (u - 0.5) * amount,
            across = v - 0.5;
          return [
            u * 2 - 1,
            0.28 * (Math.cos(a) - 2 * across * Math.sin(a)),
            0.28 * (Math.sin(a) + 2 * across * Math.cos(a)),
          ];
        },
        (r) => rainbow(side / 4 + r / (fine * 12) + (o.cycle ? t / 9 : 0)),
        o,
      );
  },
};

export const flyingObjects: Setup<"3D Flying Objects"> = (scene, o) => {
  const shape = scene.shape(),
    float = drift(),
    sculpt = SCULPTS[o.style](),
    fine = Math.round(4 + (o.detail / 100) * 16),
    size = 0.24 + (o.size / 100) * 0.5;
  let image: WebGLTexture | undefined,
    t = 0;
  if (o.style === "Textured Flag") {
    const picture = new Image();
    picture.onload = () => {
      const c = document.createElement("canvas");
      [c.width, c.height] = [1024, 768];
      c.getContext("2d")!.drawImage(picture, 0, 0, c.width, c.height);
      image = scene.image(c);
    };
    picture.src = wallpaper;
  }
  const flag = o.style === "Windows Logo" || o.style === "Textured Flag";
  return (w, h, dt) => {
    t += dt;
    const corners: number[] = [];
    sculpt(corners, t, o, fine);
    shape.set(corners);
    const aspect = w / h;
    const pose = flag
      ? turn([0, 1, 0], Math.sin(t * 0.6) * 0.75)
      : o.style === "Splash"
        ? multiply(turn([1, 0, 0], 0.75), turn([0, 1, 0], t * 0.25))
        : turn([0.25, 1, 0.1], t * 0.8);
    scene.begin(w, h, lens(aspect));
    shape.draw(multiply(float(dt, aspect - size * 1.2, 1 - size * 1.15), pose, scale(size)), { image });
  };
};

// ---------- 3D Text ----------
/**
 * Cuts a text out of a thick sheet: the stencil for its front and back, and the walls between them.
 * `fine` is how many pixels high the letters are drawn before their outline is traced.
 */
function carve(text: string, font: SaverOptions["3D Text"]["font"], color: V3, fine: number) {
  const c = document.createElement("canvas"),
    g = c.getContext("2d", { willReadFrequently: true })!;
  const style = (px: number) => `${font.italic ? "italic " : ""}${font.bold ? "bold " : ""}${px}px "${font.name}"`;
  g.font = style(fine);
  const wide = g.measureText(text).width + fine * 0.5; // room for slanted letters
  const px = fine * Math.min(1, 2048 / wide);
  const w = (c.width = Math.ceil((wide * px) / fine)),
    h = (c.height = Math.ceil(px * 1.4));
  g.fillRect(0, 0, w, h);
  g.font = style(px);
  g.fillStyle = "#fff";
  g.textAlign = "center";
  g.textBaseline = "middle";
  g.fillText(text, w / 2, h / 2);
  const pixels = g.getImageData(0, 0, w, h).data;
  const amount = new Float32Array(w * h).map((_, i) => pixels[i * 4]! / 255),
    solid = Uint8Array.from(amount, (k) => +(k > 0.5));
  const ink = (x: number, y: number) => (x < 0 || y < 0 || x >= w || y >= h ? 0 : amount[y * w + x]!);

  const DEPTH = 0.13,
    walls: number[] = [];
  /** Away from the ink around a point of the outline. */
  const outward = (x: number, y: number): V3 => {
    let nx = 0,
      ny = 0;
    const [cx, cy] = [Math.round(x), Math.round(y)];
    // Pixels count less toward the rim, so the direction does not jump as the circle moves along.
    for (let j = -5; j <= 5; j++)
      for (let i = -5; i <= 5; i++) {
        const near = 1 - ((cx + i - x) ** 2 + (cy + j - y) ** 2) / 20;
        if (near <= 0) continue;
        const k = ink(cx + i, cy + j) * near * near;
        nx -= (cx + i - x) * k;
        ny += (cy + j - y) * k;
      }
    return unit([nx, ny, 0]);
  };
  // Between every four neighboring pixels: where the outline crosses their square, if it does ("marching squares").
  for (let y = 0; y < h - 1; y++)
    for (let x = 0; x < w - 1; x++) {
      const i = y * w + x;
      const inside = solid[i]! + solid[i + 1]! + solid[i + w]! + solid[i + w + 1]!;
      if (inside === 0 || inside === 4) continue;
      const [a, b, d, e] = [ink(x, y), ink(x + 1, y), ink(x + 1, y + 1), ink(x, y + 1)];
      const cut = (p: number, q: number) => (0.5 - p) / (q - p);
      const ends: [number, number][] = [];
      if (a > 0.5 !== b > 0.5) ends.push([x + cut(a, b), y]);
      if (b > 0.5 !== d > 0.5) ends.push([x + 1, y + cut(b, d)]);
      if (d > 0.5 !== e > 0.5) ends.push([x + cut(e, d), y + 1]);
      if (e > 0.5 !== a > 0.5) ends.push([x, y + cut(a, e)]);
      for (let i = 0; i + 1 < ends.length; i += 2) {
        const [p, q] = [ends[i]!, ends[i + 1]!].map(([px, py]) => ({
          x: (px + 0.5 - w / 2) / h,
          y: (h / 2 - py - 0.5) / h,
          n: outward(px, py),
        })) as [Wall, Wall];
        for (const [at, z] of [
          [p, -DEPTH],
          [q, -DEPTH],
          [q, DEPTH],
          [p, -DEPTH],
          [q, DEPTH],
          [p, DEPTH],
        ] as const)
          walls.push(at.x, at.y, z, ...at.n, ...color, 0, 0);
      }
    }
  const half = w / h / 2;
  const faces: number[] = [];
  for (const z of [DEPTH, -DEPTH]) sheet(faces, 1, 1, (u, v) => [(u * 2 - 1) * half, v - 0.5, z], color);
  return { stencil: c, walls, faces, half };
}
interface Wall {
  x: number;
  y: number;
  n: V3;
}

const MOTIONS: Record<Motion, (t: number) => M4> = {
  None: () => scale(1),
  Spin: (t) => turn([0, 1, 0], t),
  "See-saw": (t) => turn([0, 1, 0], Math.sin(t) * 0.95),
  Wobble: (t) =>
    multiply(
      turn([1, 0, 0], Math.sin(t) * 0.45),
      turn([0, 1, 0], Math.cos(t) * 0.45),
      turn([0, 0, 1], Math.sin(t) / 6),
    ),
  Tumble: (t) => multiply(turn([1, 0, 0], t * 0.7), turn([0, 1, 0], t), turn([0, 0, 1], t * 0.4)),
};

export const text3d: Setup<"3D Text"> = (scene, o) => {
  const walls = scene.shape(),
    faces = scene.shape(),
    float = drift(0.2),
    color = rgb(o.color);
  let shown: string | undefined,
    half = 1,
    image: WebGLTexture | undefined,
    t = 0;
  const write = (text: string) => {
    if (text === shown) return;
    const cut = carve((shown = text), o.font, color, o.time ? 90 : 200);
    walls.set(cut.walls);
    faces.set(cut.faces);
    half = cut.half;
    image = scene.image(cut.stencil, image);
  };
  return (w, h, dt) => {
    t += dt * (0.3 + (o.speed / 100) * 2.2);
    write(o.time ? clockText(systemTime(), true) : o.text || " ");
    const aspect = w / h;
    // As big as asked, but never wider than the screen.
    const size = Math.min(0.35 + (o.size / 100) * 1.3, ((0.4 + (o.size / 100) * 0.55) * aspect) / half);
    const where = multiply(float(dt, aspect - half * size, 1 - size * 0.4), MOTIONS[o.motion](t), scale(size));
    const mirror = o.reflection ? 0.85 : 0;
    scene.begin(w, h, lens(aspect));
    walls.draw(where, { mirror });
    faces.draw(where, { mirror, image, cutout: true });
  };
};

// ---------- 3D Pipes ----------
const PIPE_COLORS = ["#d4d4d4", "#d81e1e", "#18a83a", "#2456e0", "#e6c619", "#c43cc4", "#18b8c4", "#e87a1c"].map(rgb);
const ROWS = 13; // grid cells from the bottom of the screen to the top
const PACE = 15; // cells a second
/** Diagonal stripes, for textured pipes. */
function stripes() {
  const c = document.createElement("canvas"),
    g = c.getContext("2d")!;
  c.width = c.height = 128;
  for (let y = 0; y < 128; y++)
    for (let x = 0; x < 128; x++) {
      g.fillStyle = ((x + y) >> 5) & 1 ? "#fff" : "#6a6a6a";
      g.fillRect(x, y, 1, 1);
    }
  return c;
}

export const pipes3d: Setup<"3D Pipes"> = (scene, o) => {
  const shape = scene.shape(),
    image = o.textured ? scene.image(stripes()) : undefined,
    around = Math.round(8 + (o.detail / 100) * 20),
    radius = o.flex ? 0.2 : 0.17;
  interface Growing {
    pipe: Pipe;
    t: number; // how far through its cell it has got
    bend: number;
    color: V3;
  }
  let growing: Growing[] = [],
    grid = plumbing([1, 1, 1]),
    view = scale(1),
    size = "",
    room = 0, // cells to fill before starting over
    last: V3 | undefined, // color
    joints = 0,
    rest = 0, // seconds since the last pipe was finished
    tiles: [x: number, y: number][] = [],
    painted = 0;

  const restart = (w: number, h: number) => {
    const columns = Math.round((ROWS * w) / h),
      n: V3 = [Math.max(6, columns), ROWS, ROWS];
    grid = plumbing(n);
    room = n[0] * n[1] * n[2] * 0.3;
    // Every picture looks at the grid from another side.
    view = multiply(
      move(0, 0, -(ROWS * 1.12 + Math.max(0, n[0] - ROWS) * 0.18)),
      turn([1, 0, 0], chance(-0.15, 0.15)),
      turn([0, 1, 0], chance(-0.6, 0.6)),
      move(...(n.map((k) => -(k - 1) / 2) as V3)),
    );
    growing = [];
    rest = 0;
    painted = 0;
    // The finished picture goes black in small squares, in no order.
    tiles = Array.from({ length: 40 * 30 }, (_, i) => [i % 40, Math.floor(i / 40)]);
    for (let i = tiles.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [tiles[i], tiles[j]] = [tiles[j]!, tiles[i]!];
    }
  };
  /** How the pipe gets through the cell it is in: a round bend, or 0 for a ball joint. */
  const bendOf = () => {
    if (o.flex) return 0.5;
    const elbow =
      o.joints === "Elbow" ||
      (o.joints === "Mixed" && Math.random() < 0.67) ||
      (o.joints === "Cycle" && Math.floor(joints++ / 12) % 2 === 0);
    return elbow ? radius * 1.1 : 0;
  };
  const knob = (out: number[], at: V3, color: V3, r = radius * 1.5) =>
    sheet(
      out,
      around >> 1,
      around,
      (u, v) => {
        const [a, b] = [u * Math.PI, v * TAU];
        return add(at, [Math.sin(a) * Math.cos(b), Math.cos(a), Math.sin(a) * Math.sin(b)], r);
      },
      color,
    );
  const joint = (out: number[], { pipe, color }: Growing) => {
    // One ball joint in a thousand is a teapot, as in Windows.
    if (o.joints !== "Ball" && Math.random() < 0.001)
      for (const patch of TEAPOT) sheet(out, 8, 8, (u, v) => add(pipe.cell, patch(u, v), 1.1), color);
    else knob(out, pipe.cell, color);
  };
  /** Draws the pipe from where it was up to `to`, a stretch at a time: before, in and after the bend. */
  const lay = (out: number[], g: Growing, to: number) => {
    const wall = pipeWall(g.pipe, radius, g.bend),
      turning = g.pipe.from !== g.pipe.to;
    const stops = [0.5 - g.bend, 0.5 + g.bend, 1].filter((s) => turning || s === 1);
    for (const stop of [...stops.filter((s) => s > g.t && s < to), to]) {
      if (stop - g.t <= 1e-6) continue;
      const curved = turning && g.t >= 0.5 - g.bend - 1e-6 && stop <= 0.5 + g.bend + 1e-6;
      // Straight stretches reach back into the one before, or the background shows through where they meet.
      const from = curved ? g.t : g.t - 0.03,
        length = stop - from;
      const rows = curved ? Math.ceil((length / (2 * g.bend)) * 8) : 1;
      sheet(out, rows, around, (u, v) => wall(from + u * length, v), g.color, { image: [from, length] });
      g.t = stop;
    }
  };

  return (w, h, dt) => {
    const wipe = size !== `${w}x${h}`; // a resized canvas is blank, so its picture starts over
    if (wipe) {
      size = `${w}x${h}`;
      restart(w, h);
    }
    scene.begin(w, h, perspective(0.52, w / h, 0.5, 80), wipe);
    const out: number[] = [];
    while (growing.length < (o.multiple ? 3 : 1) && grid.used() < room) {
      const pipe = grid.start();
      if (!pipe) break;
      const others = PIPE_COLORS.filter((c) => c !== last && growing.every((g) => g.color !== c));
      const color = (last = others[Math.floor(Math.random() * others.length)]!);
      growing.push({ pipe, t: 0.5, bend: 0, color });
      knob(out, pipe.cell, color);
    }
    for (const g of [...growing]) {
      let left = dt * PACE;
      while (left > 0) {
        const to = Math.min(1, g.t + left);
        left -= to - g.t;
        // A ball sits on the corner as soon as the pipe gets there.
        const ball = !g.bend && g.pipe.from !== g.pipe.to && g.t < 0.5 && to >= 0.5;
        lay(out, g, to);
        if (ball) joint(out, g);
        if (to < 1) break;
        g.t = 0;
        if (grid.advance(g.pipe) && grid.used() < room) {
          g.bend = g.pipe.from === g.pipe.to ? 0 : bendOf();
          continue;
        }
        // Stuck, or the picture is full: it ends in a ball in the middle of this cell.
        g.pipe.to = g.pipe.from;
        lay(out, g, 0.5);
        knob(out, g.pipe.cell, g.color);
        growing.splice(growing.indexOf(g), 1);
        break;
      }
    }
    if (out.length) {
      shape.set(out);
      shape.draw(view, { image });
    }
    if (growing.length) return;
    rest += dt;
    const until = Math.min(tiles.length, Math.floor(((rest - 1.5) / 1.3) * tiles.length));
    for (; painted < until; painted++) {
      const [x, y] = tiles[painted]!;
      const [left, low] = [Math.floor((x * w) / 40), Math.floor((y * h) / 30)];
      scene.blot(left, low, Math.ceil(w / 40) + 1, Math.ceil(h / 30) + 1);
    }
    if (rest > 3.2) size = ""; // and the next picture begins
  };
};

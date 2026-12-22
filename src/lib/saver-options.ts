import type { Font } from "../components/shell/FontBox";
import { PICS } from "../store/seed";

export type FlowerShape = "Cube" | "Tetrahedron" | "Pyramids";
export type FlyingStyle = "Windows Logo" | "Explode" | "Ribbon" | "2 Ribbons" | "Splash" | "Twist" | "Textured Flag";
export type Joints = "Elbow" | "Ball" | "Mixed" | "Cycle";
export type Motion = "None" | "Spin" | "See-saw" | "Wobble" | "Tumble";
/** One of Mystify's two shapes. */
export interface Polygon {
  on: boolean;
  lines: number;
  random: boolean; // colors that keep changing, instead of a blend between `from` and `to`
  from: string;
  to: string;
}

/** What the Settings button of each screen saver changes, as Windows XP sets it up. Sliders run from 0 to 100. */
const DEFAULTS = {
  "3D FlowerBox": {
    shape: "Cube" as FlowerShape,
    checker: true,
    smooth: true,
    cycle: true,
    spin: true,
    bloom: true,
    detail: 50,
    size: 50,
  },
  "3D Flying Objects": { style: "Windows Logo" as FlyingStyle, cycle: true, smooth: true, detail: 50, size: 50 },
  "3D Pipes": { multiple: true, flex: false, joints: "Mixed" as Joints, textured: false, detail: 50 },
  "3D Text": {
    time: false,
    text: "Windows XP",
    font: { name: "Tahoma", size: 72, bold: true, italic: false } as Font,
    motion: "See-saw" as Motion,
    speed: 40,
    reflection: false,
    color: "#3a6ee8",
    size: 60,
  },
  Beziers: { curves: 3, lines: 12, width: 1, speed: 50 },
  Marquee: {
    text: "Windows XP",
    random: false,
    speed: 50,
    background: "#000000",
    font: { name: "Times New Roman", size: 72, bold: false, italic: false } as Font,
    color: "#ffffff",
  },
  "My Pictures Slideshow": {
    seconds: 6,
    size: 90, // percent of the screen
    folder: PICS,
    stretch: false,
    names: false,
    effects: true,
    keys: true,
  },
  Mystify: {
    shapes: [
      { on: true, lines: 8, random: true, from: "#00ffff", to: "#0000ff" },
      { on: true, lines: 8, random: true, from: "#ffff00", to: "#ff0000" },
    ] as Polygon[],
  },
  Starfield: { speed: 50, stars: 100 },
};
export type SaverOptions = typeof DEFAULTS;
export type SaverName = keyof SaverOptions;
/** The changed ones only, as they are kept in the settings. */
export type SavedOptions = { [N in SaverName]?: Partial<SaverOptions[N]> };

/** Display Properties' list, in Windows' order. Blank and Windows XP have nothing to set. */
export const SAVERS = [
  "(None)",
  "3D FlowerBox",
  "3D Flying Objects",
  "3D Pipes",
  "3D Text",
  "Beziers",
  "Blank",
  "Marquee",
  "My Pictures Slideshow",
  "Mystify",
  "Starfield",
  "Windows XP",
];
export const hasOptions = (name: string): name is SaverName => name in DEFAULTS;
export const optionsOf = <N extends SaverName>(name: N, saved: SavedOptions): SaverOptions[N] => ({
  ...DEFAULTS[name],
  ...saved[name],
});

import {
  useEffect,
  useEffectEvent,
  useLayoutEffect,
  useRef,
  useState,
  type CSSProperties,
  type KeyboardEvent,
  type PointerEvent,
  type ReactNode,
} from "react";
import { aboutBox } from "../shell/AboutBox";
import { colorBox } from "../shell/ColorBox";
import type { MenuItem } from "../shell/ContextMenu";
import { fileDialog, type Filter } from "../shell/FileDialog";
import { MenuBar } from "../shell/MenuBar";
import { askBox, askSave, msgBox } from "../shell/MessageBox";
import { Icon, cls } from "../../lib/ui";
import { useCloseGuard, useTitle } from "../shell/Window";
import { Check } from "./PropertySheet";
import { PICS, extOf, useFs } from "../../store/fs";
import { useSettings, type SettingsData } from "../../store/settings";
import { useWindows } from "../../store/windows";
import type { AppProps } from "../../lib/registry";
import {
  BRUSHES,
  along,
  bounds,
  constrain,
  context,
  curve,
  eraseColor,
  flipped,
  floodFill,
  fromPixels,
  inverted,
  line,
  picture,
  polygon,
  resized,
  rotated,
  shape,
  spans,
  spray,
  stretched,
  toHex,
  without,
  type Point,
  type Tool,
} from "../../lib/paint";
import { printHtml } from "../../lib/print";
import "../../styles/paint.css";

// XP Paint's default 28-colour palette: top row, then bottom row.
const PALETTE = (
  "#000000 #808080 #800000 #808000 #008000 #008080 #000080 #800080 #808040 #004040 #0080ff #004080 #8000ff #804000 " +
  "#ffffff #c0c0c0 #ff0000 #ffff00 #00ff00 #00ffff #0000ff #ff00ff #ffff80 #00ff80 #80ffff #8080ff #ff0080 #ff8040"
).split(" ");
const TOOLS: [Tool, string, string][] = [
  ["freeselect", "Free-Form Select", "Selects a free-form part of the picture to move, copy, or edit."],
  ["select", "Select", "Selects a rectangular part of the picture to move, copy, or edit."],
  ["eraser", "Eraser/Color Eraser", "Erases a portion of the picture, using the selected eraser shape."],
  ["fill", "Fill With Color", "Fills an area with the current drawing color."],
  ["pick", "Pick Color", "Picks up a color from the picture for drawing."],
  ["zoom", "Magnifier", "Changes the magnification."],
  ["pencil", "Pencil", "Draws a free-form line one pixel wide."],
  ["brush", "Brush", "Draws using a brush with the selected shape and size."],
  ["airbrush", "Airbrush", "Draws using an airbrush of the selected size."],
  ["text", "Text", "Inserts text into the picture."],
  ["line", "Line", "Draws a straight line with the selected line width."],
  ["curve", "Curve", "Draws a curved line with the selected line width."],
  ["rect", "Rectangle", "Draws a rectangle with the selected fill style."],
  ["polygon", "Polygon", "Draws a polygon with the selected fill style."],
  ["ellipse", "Ellipse", "Draws an ellipse with the selected fill style."],
  ["roundrect", "Rounded Rectangle", "Draws a rounded rectangle with the selected fill style."],
];
// What the box under the tools offers. Tools that share a choice (line and curve, all closed shapes) share a key.
const OPTION: Partial<Record<Tool, string>> = {
  freeselect: "opaque",
  select: "opaque",
  text: "opaque",
  eraser: "eraser",
  zoom: "zoom",
  brush: "brush",
  airbrush: "airbrush",
  line: "line",
  curve: "line",
  rect: "fill",
  polygon: "fill",
  ellipse: "fill",
  roundrect: "fill",
};
const CHOICES: Record<string, number[]> = {
  opaque: [1, 0],
  eraser: [4, 6, 8, 10],
  zoom: [1, 2, 6, 8],
  brush: BRUSHES.map((_, i) => i),
  airbrush: [6, 10, 16],
  line: [1, 2, 3, 4, 5],
  fill: [0, 1, 2],
};
const DRAWN: Tool[] = ["line", "rect", "ellipse", "roundrect"]; // dragged out from corner to corner
const FILTERS: Filter[] = [
  { label: "24-bit Bitmap (*.bmp;*.dib)", exts: ["bmp"] },
  { label: "JPEG (*.JPG;*.JPEG;*.JPE;*.JFIF)", exts: ["jpg", "jpeg"] },
  { label: "GIF (*.GIF)", exts: ["gif"] },
  { label: "PNG (*.PNG)", exts: ["png"] },
  { label: "All Picture Files", exts: ["bmp", "jpg", "jpeg", "gif", "png"] },
];
const FONTS = ["Arial", "Comic Sans MS", "Courier New", "Tahoma", "Times New Roman", "Verdana"];
const HELP = "For Help, click Help Topics on the Help Menu.";
const fs = () => useFs.getState();
const download = (href: string, name: string) =>
  Object.assign(document.createElement("a"), { href, download: name }).click();

interface Selection {
  x: number;
  y: number;
  w: number;
  h: number;
  path?: Point[]; // the outline of a free-form selection, relative to x and y
  pixels?: HTMLCanvasElement; // set once lifted off the picture
}
interface TextBox {
  x: number;
  y: number;
  w: number;
  h: number;
  value: string;
}
/** What the pointer is doing between press and release. */
interface Gesture {
  move(x: number, y: number, shift: boolean): void;
  up?(x: number, y: number, shift: boolean): void;
}
let clip: HTMLCanvasElement | null = null; // pictures copied in any Paint window

export default function Paint({ win }: AppProps) {
  const canvas = useRef<HTMLCanvasElement>(null),
    overlay = useRef<HTMLCanvasElement>(null),
    area = useRef<HTMLDivElement>(null),
    posField = useRef<HTMLParagraphElement>(null),
    sizeField = useRef<HTMLParagraphElement>(null);
  const [tool, setTool] = useState<Tool>("pencil");
  const [beforePick, setBeforePick] = useState<Tool>("pencil");
  const [colors, setColors] = useState<[string, string]>(["#000000", "#ffffff"]);
  const [palette, setPalette] = useState(PALETTE);
  const [opts, setOpts] = useState<Record<string, number>>({
    brush: 1,
    airbrush: 6,
    eraser: 8,
    line: 1,
    fill: 0,
    opaque: 1,
  });
  const [size, setSize] = useState({ w: 640, h: 480 });
  const [zoom, setZoom] = useState(1);
  const [show, setShow] = useState({ tools: true, colors: true, status: true, fonts: true, grid: false });
  const [help, setHelp] = useState("");
  const [sel, setSel] = useState<Selection | null>(null);
  const [text, setText] = useState<TextBox | null>(null);
  const [font, setFont] = useState({ name: "Arial", size: 12, bold: false, italic: false, underline: false });
  const [stretch, setStretch] = useState<{ w: number; h: number } | null>(null); // dragging a canvas handle
  const [viewing, setViewing] = useState("");
  const [fileId, setFileId] = useState(win.props.fileId);
  const [dirty, setDirty] = useState(false);
  const history = useRef({ undo: [] as ImageData[], redo: [] as ImageData[] });
  const pending = useRef<CanvasImageSource | null>(null);
  const gesture = useRef<Gesture | null>(null);
  const unfinished = useRef<{ points: Point[]; commit(): void } | null>(null); // a curve or polygon between clicks
  const name = useFs((s) => s.nodes[fileId ?? ""]?.name) ?? "untitled";
  useTitle(win.id, `${name} - Paint`);

  const g = () => context(canvas.current!);
  const [fg, bg] = colors;
  const setField = (field: typeof posField, value: string) => {
    if (field.current) field.current.textContent = value;
  };
  // Resizing a canvas clears it, so the new picture is drawn once the new size is in place.
  useLayoutEffect(() => {
    const ctx = g();
    ctx.fillStyle = "#fff";
    ctx.fillRect(0, 0, size.w, size.h);
    if (pending.current) ctx.drawImage(pending.current, 0, 0);
    pending.current = null;
  }, [size]);
  const put = (next: CanvasImageSource | null, w: number, h: number) => {
    pending.current = next;
    setSize({ w, h });
  };
  // The lifted selection floats over the picture until it is put down.
  useLayoutEffect(() => {
    const o = overlay.current!.getContext("2d")!;
    o.clearRect(0, 0, size.w, size.h);
    if (sel?.pixels) o.drawImage(opts.opaque ? sel.pixels : without(sel.pixels, bg), sel.x, sel.y);
  }, [sel, size, opts.opaque, bg]);

  const reset = (id?: string, img?: HTMLImageElement) => {
    history.current = { undo: [], redo: [] };
    unfinished.current = null;
    setSel(null);
    setText(null);
    setFileId(id);
    setDirty(false);
    put(img ?? null, img?.width ?? 640, img?.height ?? 480);
  };
  const loadFile = (id: string) => {
    const content = fs().nodes[id]?.content;
    if (!content) return reset(id); // New > Bitmap Image leaves an empty file
    const img = new Image();
    img.onload = () => reset(id, img);
    img.onerror = () =>
      msgBox(
        "Paint cannot read this file.\nThis is not a valid bitmap file, or its format is not currently supported.",
        { title: "Paint", kind: "error" },
      );
    img.src = content;
  };
  // Only the file the window was opened with; later opens call loadFile themselves.
  const loadInitial = useEffectEvent(() => {
    if (win.props.fileId) loadFile(win.props.fileId);
  });
  useEffect(() => {
    loadInitial();
  }, []);

  const snapshot = () => {
    const h = history.current;
    h.undo = [...h.undo.slice(-19), g().getImageData(0, 0, size.w, size.h)]; // XP keeps 3 steps; 20 is kinder and still cheap
    h.redo = [];
    setDirty(true);
  };
  const step = (from: "undo" | "redo", to: "undo" | "redo") => {
    unfinished.current = null;
    setSel(null); // whatever was floating goes back to where the step before it had it
    setText(null);
    const img = history.current[from].pop();
    if (!img) return;
    history.current[to].push(g().getImageData(0, 0, size.w, size.h));
    put(fromPixels(img), img.width, img.height);
  };
  const undo = () => step("undo", "redo"),
    redo = () => step("redo", "undo");

  // ---- Selections ----
  const cutOut = (s: Selection) =>
    picture(s.w, s.h, (p) => {
      if (!s.path) return p.drawImage(canvas.current!, -s.x, -s.y);
      p.beginPath();
      for (let y = 0; y < s.h; y++) for (const [a, b] of spans(s.path, y)) p.rect(a, y, b - a + 1, 1);
      p.clip();
      p.drawImage(canvas.current!, -s.x, -s.y);
    });
  const blank = (s: Selection) => {
    const ctx = g();
    ctx.fillStyle = bg;
    if (!s.path) return ctx.fillRect(s.x, s.y, s.w, s.h);
    for (let y = 0; y < s.h; y++) for (const [a, b] of spans(s.path, y)) ctx.fillRect(s.x + a, s.y + y, b - a + 1, 1);
  };
  /** Takes the selected part off the picture, leaving the background color behind. */
  const lift = (s: Selection, leaveCopy = false): Selection & { pixels: HTMLCanvasElement } => {
    const pixels = s.pixels ?? cutOut(s);
    snapshot();
    if (!s.pixels && !leaveCopy) blank(s);
    if (s.pixels && leaveCopy) g().drawImage(opts.opaque ? pixels : without(pixels, bg), s.x, s.y);
    return { ...s, pixels };
  };
  /** Ends whatever is half done: a floating selection, a text box, a curve or a polygon. */
  const finish = () => {
    unfinished.current?.commit();
    unfinished.current = null;
    if (sel?.pixels) g().drawImage(opts.opaque ? sel.pixels : without(sel.pixels, bg), sel.x, sel.y);
    setSel(null);
    if (text) writeText(text);
    setText(null);
  };
  const css = `${font.italic ? "italic " : ""}${font.bold ? "bold " : ""}${Math.round((font.size * 4) / 3)}px "${font.name}"`,
    lineHeight = Math.round(font.size * 1.6);
  const writeText = (t: TextBox) => {
    if (!t.value.trim()) return;
    snapshot();
    const ctx = g();
    if (opts.opaque) {
      ctx.fillStyle = bg;
      ctx.fillRect(t.x, t.y, t.w, t.h);
    }
    ctx.save();
    ctx.beginPath();
    ctx.rect(t.x, t.y, t.w, t.h);
    ctx.clip();
    ctx.font = css;
    ctx.fillStyle = fg;
    ctx.textBaseline = "middle";
    // Break lines where the text box did.
    const rows = t.value.split("\n").flatMap((paragraph) => {
      const out = [""];
      for (const word of paragraph.split(/(?<=\s)/)) {
        if (out.at(-1) && ctx.measureText(out.at(-1) + word.trimEnd()).width > t.w - 4) out.push("");
        out[out.length - 1] += word;
      }
      return out;
    });
    rows.forEach((row, i) => {
      const y = t.y + 2 + lineHeight * (i + 0.5);
      ctx.fillText(row, t.x + 2, y);
      if (font.underline) ctx.fillRect(t.x + 2, Math.round(y + font.size * 0.55), ctx.measureText(row).width, 1);
    });
    ctx.restore();
  };

  // ---- Files. Pictures live in the virtual disk as data URLs. ----
  const image = (ext = "png") => canvas.current!.toDataURL(/^jpe?g$/.test(ext) ? "image/jpeg" : "image/png", 0.92);
  const write = (id: string) => {
    finish();
    fs().write(id, image(extOf(fs().nodes[id]?.name ?? "")));
    setFileId(id);
    setDirty(false);
    return true;
  };
  const saveAs = async () => {
    const id = await fileDialog({ mode: "save", filters: FILTERS, name: fileId ? name : "untitled.bmp", folder: PICS });
    return !!id && write(id);
  };
  const save = async () => (fileId && fs().nodes[fileId] ? write(fileId) : saveAs());
  const settle = async () => (!dirty && !text?.value) || askSave(`Save changes to ${name}?`, "Paint", save);
  useCloseGuard(win.id, settle);
  const newImage = async () => {
    if (await settle()) reset();
  };
  const open = async () => {
    if (!(await settle())) return;
    const id = await fileDialog({ mode: "open", filters: [...FILTERS].reverse(), folder: PICS });
    if (id) loadFile(id);
  };
  const background = async (wallpaperPos: SettingsData["wallpaperPos"]) => {
    // XP wants the picture on the disk first.
    if ((dirty || !fileId) && !(await save())) return;
    const wallpaper = fs().nodes[fileId ?? ""]?.name ?? "Paint Wallpaper.bmp";
    useSettings.getState().update({ wallpaper, wallpaperImage: image(), wallpaperPos });
  };
  const print = () => {
    finish();
    printHtml(name, `<img src="${image()}">`, "@page { margin: 2cm } img { max-width: 100% }");
  };

  // ---- Edit ----
  const copy = () => {
    if (!sel) return;
    const pixels = sel.pixels ?? cutOut(sel);
    clip = pixels;
    // Also offered to other programs, where the browser allows it.
    pixels.toBlob((blob) => {
      if (blob) navigator.clipboard?.write([new ClipboardItem({ "image/png": blob })]).catch(() => {});
    });
  };
  const clearSelection = () => {
    if (!sel) return;
    if (!sel.pixels) lift(sel);
    setSel(null);
  };
  const cut = () => {
    copy();
    clearSelection();
  };
  const place = (pixels: HTMLCanvasElement) => {
    finish();
    snapshot();
    // XP offers to enlarge the picture; growing it right away is what everyone answered.
    if (pixels.width > size.w || pixels.height > size.h) {
      const [w, h] = [Math.max(size.w, pixels.width), Math.max(size.h, pixels.height)];
      put(resized(canvas.current!, w, h, bg), w, h);
    }
    setTool("select");
    setSel({ x: 0, y: 0, w: pixels.width, h: pixels.height, pixels });
  };
  const placeFile = (src: string) => {
    const img = new Image();
    img.onload = () => place(picture(img.width, img.height, (p) => p.drawImage(img, 0, 0)));
    img.src = src;
  };
  const paste = async () => {
    const items = await navigator.clipboard?.read().catch(() => []);
    for (const item of items ?? []) {
      const type = item.types.find((t) => t.startsWith("image/"));
      if (type) return placeFile(URL.createObjectURL(await item.getType(type)));
    }
    if (clip) place(clip);
  };
  const selectAll = () => {
    finish();
    setTool("select");
    setSel({ x: 0, y: 0, ...size });
  };
  const copyTo = async () => {
    const id = sel && (await fileDialog({ mode: "save", title: "Copy To", filters: FILTERS, folder: PICS }));
    if (id) fs().write(id, (sel.pixels ?? cutOut(sel)).toDataURL("image/png"));
  };
  const pasteFrom = async () => {
    const id = await fileDialog({ mode: "open", title: "Paste From", filters: [...FILTERS].reverse(), folder: PICS });
    const content = fs().nodes[id ?? ""]?.content;
    if (content) placeFile(content);
  };

  // ---- Image: these change the selection if there is one, else the whole picture. ----
  const transform = (change: (p: HTMLCanvasElement) => HTMLCanvasElement) => {
    if (sel) {
      const s = lift(sel),
        pixels = change(s.pixels);
      return setSel({ x: s.x, y: s.y, w: pixels.width, h: pixels.height, pixels });
    }
    finish();
    snapshot();
    const next = change(canvas.current!);
    put(next, next.width, next.height);
  };
  const invert = () => transform(inverted);
  const flipRotate = async () => {
    const v = await askBox("Flip and Rotate", { how: "horizontal", angle: 90 as 90 | 180 | 270 }, (v, set) => (
      <fieldset>
        <legend>Flip or rotate</legend>
        <Check
          radio
          id="fr-h"
          label="Flip horizontal"
          checked={v.how === "horizontal"}
          onChange={() => set({ how: "horizontal" })}
        />
        <Check
          radio
          id="fr-v"
          label="Flip vertical"
          checked={v.how === "vertical"}
          onChange={() => set({ how: "vertical" })}
        />
        <Check
          radio
          id="fr-r"
          label="Rotate by angle"
          checked={v.how === "rotate"}
          onChange={() => set({ how: "rotate" })}
        />
        <div className="indent">
          {([90, 180, 270] as const).map((a) => (
            <Check
              key={a}
              radio
              id={`fr-${a}`}
              label={`${a}°`}
              disabled={v.how !== "rotate"}
              checked={v.angle === a}
              onChange={() => set({ angle: a })}
            />
          ))}
        </div>
      </fieldset>
    ));
    if (v)
      transform((p) => (v.how === "rotate" ? rotated(p, v.angle) : flipped(p, v.how as "horizontal" | "vertical")));
  };
  const stretchSkew = async () => {
    const v = await askBox("Stretch and Skew", { sx: "100", sy: "100", kx: "0", ky: "0" }, (v, set) => {
      const field = (key: keyof typeof v, label: string, unit: string) => (
        <label className="field-row">
          <span>{label}</span>
          <input value={v[key]} onChange={(e) => set({ [key]: e.target.value })} />
          {unit}
        </label>
      );
      return (
        <>
          <fieldset>
            <legend>Stretch</legend>
            {field("sx", "Horizontal:", "%")}
            {field("sy", "Vertical:", "%")}
          </fieldset>
          <fieldset>
            <legend>Skew</legend>
            {field("kx", "Horizontal:", "Degrees")}
            {field("ky", "Vertical:", "Degrees")}
          </fieldset>
        </>
      );
    });
    if (!v) return;
    const [sx, sy, kx, ky] = [v.sx, v.sy, v.kx, v.ky].map(Number) as [number, number, number, number];
    if (![sx, sy].every((n) => n >= 1 && n <= 500))
      return void msgBox("Please enter an integer between 1 and 500.", { title: "Paint", kind: "warning" });
    if (![kx, ky].every((n) => Math.abs(n) <= 89))
      return void msgBox("Please enter an integer between -89 and 89.", { title: "Paint", kind: "warning" });
    transform((p) => stretched(p, sx, sy, kx, ky, bg));
  };
  const resize = (w: number, h: number) => {
    finish();
    snapshot();
    put(resized(canvas.current!, w, h, bg), w, h);
  };
  const attributes = async () => {
    const DPI = 96;
    const units = { Inches: DPI, Cm: DPI / 2.54, Pixels: 1 };
    const initial = { w: String(size.w), h: String(size.h), unit: "Pixels" as keyof typeof units };
    const v = await askBox("Attributes", initial, (v, set) => (
      <>
        <p>
          File last saved:{" "}
          {dirty || !fileId ? "Not Available" : new Date(fs().nodes[fileId]?.mtime ?? 0).toLocaleString("en-US")}
        </p>
        <p>
          Resolution: {DPI} x {DPI} dots per inch
        </p>
        <div className="field-row">
          <label>
            Width: <input value={v.w} onChange={(e) => set({ w: e.target.value })} />
          </label>
          <label>
            Height: <input value={v.h} onChange={(e) => set({ h: e.target.value })} />
          </label>
        </div>
        <fieldset>
          <legend>Units</legend>
          <div className="field-row">
            {(Object.keys(units) as (keyof typeof units)[]).map((u) => (
              <Check
                key={u}
                radio
                id={`at-${u}`}
                label={u}
                checked={v.unit === u}
                onChange={() => {
                  const to = (n: string) =>
                    String(+((Number(n) * units[v.unit]) / units[u]).toFixed(u === "Pixels" ? 0 : 2));
                  set({ unit: u, w: to(v.w), h: to(v.h) });
                }}
              />
            ))}
          </div>
        </fieldset>
      </>
    ));
    if (!v) return;
    const [w, h] = [v.w, v.h].map((n) => Math.round(Number(n) * units[v.unit])) as [number, number];
    if (w >= 1 && h >= 1 && w <= 8192 && h <= 8192) resize(w, h);
    else msgBox("Bitmaps must be greater than one pixel on a side.", { title: "Paint", kind: "warning" });
  };
  const clear = () => {
    finish();
    snapshot();
    const ctx = g();
    ctx.fillStyle = bg; // XP clears to the background colour
    ctx.fillRect(0, 0, size.w, size.h);
  };

  // ---- View ----
  const zoomTo = (next: number, x = 0, y = 0) => {
    if (text) finish();
    setZoom(next);
    // Keep the clicked spot in the middle, once the picture has its new size.
    requestAnimationFrame(() => {
      const a = area.current;
      a?.scrollTo(x * next - a.clientWidth / 2, y * next - a.clientHeight / 2);
    });
  };
  const customZoom = async () => {
    const v = await askBox("Custom Zoom", { zoom }, (v, set) => (
      <>
        <p>Current zoom: {zoom * 100}%</p>
        <fieldset>
          <legend>Zoom to</legend>
          {[1, 2, 4, 6, 8].map((z) => (
            <Check
              key={z}
              radio
              id={`zoom-${z}`}
              label={`${z * 100}%`}
              checked={v.zoom === z}
              onChange={() => set({ zoom: z })}
            />
          ))}
        </fieldset>
      </>
    ));
    if (v) zoomTo(v.zoom);
  };
  const viewBitmap = () => {
    finish();
    setViewing(image());
  };
  const editColors = async (index = palette.indexOf(fg)) => {
    const c = await colorBox(fg, "Edit Colors");
    if (!c) return;
    setPalette((p) => p.map((old, i) => (i === index ? c : old)));
    setColors([c, bg]);
  };
  const pickTool = (t: Tool) => {
    finish();
    if (t === "pick" && tool !== "pick") setBeforePick(tool);
    setTool(t);
  };

  // ---- Drawing ----
  const at = (e: PointerEvent): Point => {
    const r = canvas.current!.getBoundingClientRect();
    return [Math.floor((e.clientX - r.left) / zoom), Math.floor((e.clientY - r.top) / zoom)];
  };
  const preview = (draw: (o: CanvasRenderingContext2D) => void) => {
    const o = overlay.current!.getContext("2d")!;
    o.clearRect(0, 0, size.w, size.h);
    draw(o);
  };
  const down = (e: PointerEvent<HTMLElement>) => {
    if (e.button !== 0 && e.button !== 2) return;
    const [x, y] = at(e);
    const right = e.button === 2;
    const [pen, paper] = right ? [bg, fg] : [fg, bg]; // the right button swaps the colours
    const begin = (next: Gesture) => {
      e.currentTarget.setPointerCapture(e.pointerId);
      gesture.current = next;
    };
    const stroke = (draw: (x0: number, y0: number, x: number, y: number) => void) => {
      snapshot();
      let last: Point = [x, y];
      draw(x, y, x, y);
      begin({
        move: (nx, ny) => {
          draw(...last, nx, ny);
          last = [nx, ny];
        },
      });
    };
    const drawn = (nx: number, ny: number, shift: boolean) =>
      shift ? constrain(tool, x, y, nx, ny) : ([nx, ny] as const);
    const sized = (nx: number, ny: number) => setField(sizeField, `${nx - x}x${ny - y}`);

    if (text) return finish(); // a click outside the box ends the text
    if (tool === "pick") {
      if (x < 0 || y < 0 || x >= size.w || y >= size.h) return;
      const hex = toHex(g().getImageData(x, y, 1, 1).data);
      setColors(right ? [fg, hex] : [hex, bg]);
      return setTool(beforePick); // XP hands control back to the previous tool
    }
    if (tool === "fill") {
      snapshot();
      const img = g().getImageData(0, 0, size.w, size.h);
      floodFill(img, x, y, pen);
      return g().putImageData(img, 0, 0);
    }
    if (tool === "zoom") return zoomTo(zoom === 1 ? 4 : 1, x, y);
    if (tool === "pencil") return stroke((...p) => line(g(), ...p, 1, pen));
    if (tool === "brush") {
      const [tip, width] = BRUSHES[opts.brush!]!;
      return stroke((...p) => line(g(), ...p, width, pen, tip));
    }
    if (tool === "eraser")
      return stroke((x0, y0, x1, y1) =>
        right
          ? along(x0, y0, x1, y1, (px, py) => eraseColor(g(), px, py, opts.eraser!, fg, bg))
          : line(g(), x0, y0, x1, y1, opts.eraser!, bg),
      );
    if (tool === "airbrush") {
      snapshot();
      let [cx, cy] = [x, y];
      const puff = () => spray(g(), cx, cy, opts.airbrush!, pen);
      puff();
      const timer = setInterval(puff, 30);
      return begin({
        move: (nx, ny) => {
          [cx, cy] = [nx, ny];
          puff();
        },
        up: () => clearInterval(timer),
      });
    }
    if (DRAWN.includes(tool)) {
      const draw = (to: CanvasRenderingContext2D, [nx, ny]: Point) =>
        shape(to, tool, x, y, nx, ny, pen, paper, opts.fill!, opts.line!);
      return begin({
        move: (nx, ny, shift) => {
          preview((o) => draw(o, drawn(nx, ny, shift)));
          sized(nx, ny);
        },
        up: (nx, ny, shift) => {
          preview(() => {});
          snapshot();
          draw(g(), drawn(nx, ny, shift));
        },
      });
    }
    if (tool === "curve" || tool === "polygon") {
      const now = (unfinished.current ??= {
        points: [[x, y]],
        commit() {
          preview(() => {});
          if (this.points.length < 2) return;
          snapshot();
          if (tool === "curve") curve(g(), this.points, opts.line!, pen);
          else polygon(g(), this.points, pen, paper, opts.fill!, opts.line!);
        },
      });
      const points = now.points;
      const show = (p: Point) =>
        preview((o) => {
          const all = [...points, p];
          if (tool === "curve") curve(o, all, opts.line!, pen);
          else for (let i = 1; i < all.length; i++) line(o, ...all[i - 1]!, ...all[i]!, opts.line!, pen);
        });
      show([x, y]);
      return begin({
        move: (nx, ny) => {
          show([nx, ny]);
          sized(nx, ny);
        },
        up: (nx, ny) => {
          points.push([nx, ny]);
          // A curve takes a line and two bends; a polygon closes where it started.
          const [sx, sy] = points[0]!;
          const closed = points.length > 3 && Math.hypot(nx - sx, ny - sy) < 6;
          if (closed && tool === "polygon") points.pop();
          if (tool === "curve" ? points.length === 4 : closed) {
            now.commit();
            unfinished.current = null;
          }
        },
      });
    }
    // Select, Free-Form Select and Text all begin with a frame.
    if (sel && x >= sel.x && y >= sel.y && x < sel.x + sel.w && y < sel.y + sel.h) {
      const s = lift(sel, e.ctrlKey);
      setSel(s);
      return begin({ move: (nx, ny) => setSel({ ...s, x: s.x + nx - x, y: s.y + ny - y }) });
    }
    finish();
    const inside = ([px, py]: Point): Point => [
      Math.max(0, Math.min(size.w - 1, px)),
      Math.max(0, Math.min(size.h - 1, py)),
    ];
    if (tool === "freeselect") {
      const path: Point[] = [inside([x, y])];
      return begin({
        move: (nx, ny) => {
          path.push(inside([nx, ny]));
          preview((o) => {
            for (let i = 1; i < path.length; i++) line(o, ...path[i - 1]!, ...path[i]!, 1, "#000000");
          });
        },
        up: () => {
          preview(() => {});
          const box = bounds(path);
          if (path.length > 2 && box.w > 1 && box.h > 1)
            setSel({ ...box, path: path.map(([px, py]): Point => [px - box.x, py - box.y]) });
        },
      });
    }
    const frame = (nx: number, ny: number) => bounds([inside([x, y]), inside([nx, ny])]);
    begin({
      move: (nx, ny) => {
        setSel(frame(nx, ny));
        sized(nx, ny);
      },
      up: (nx, ny) => {
        const box = frame(nx, ny);
        const clicked = box.w < 4 && box.h < 4;
        if (tool === "select") return setSel(clicked ? null : box);
        setSel(null);
        setText({ ...box, w: Math.max(box.w, 60), h: Math.max(box.h, lineHeight + 4), value: "" });
      },
    });
  };
  const move = (e: PointerEvent) => {
    const [x, y] = at(e);
    setField(posField, x >= 0 && y >= 0 && x < size.w && y < size.h ? `${x},${y}` : "");
    gesture.current?.move(x, y, e.shiftKey);
  };
  const up = (e: PointerEvent) => {
    const now = gesture.current;
    gesture.current = null;
    now?.up?.(...at(e), e.shiftKey);
    setField(sizeField, "");
  };
  /** Dragging a selection handle stretches the selected part. */
  const pull = (e: PointerEvent<HTMLElement>, dx: number, dy: number) => {
    e.stopPropagation();
    if (!sel || e.button !== 0) return;
    const s = lift(sel),
      from = at(e);
    e.currentTarget.setPointerCapture(e.pointerId);
    gesture.current = {
      move: (nx, ny) => {
        const w = Math.max(1, s.w + dx * (nx - from[0])),
          h = Math.max(1, s.h + dy * (ny - from[1]));
        const pixels = picture(w, h, (p) => p.drawImage(s.pixels, 0, 0, w, h));
        setSel({ x: dx < 0 ? s.x + s.w - w : s.x, y: dy < 0 ? s.y + s.h - h : s.y, w, h, pixels });
      },
    };
  };
  /** Dragging a handle on the picture's edge makes it larger or smaller. */
  const grow = (e: PointerEvent<HTMLElement>, dx: number, dy: number) => {
    e.stopPropagation();
    e.currentTarget.setPointerCapture(e.pointerId);
    const to = (x: number, y: number) => ({ w: dx ? Math.max(1, x) : size.w, h: dy ? Math.max(1, y) : size.h });
    gesture.current = {
      move: (x, y) => {
        setStretch(to(x, y));
        setField(sizeField, `${to(x, y).w}x${to(x, y).h}`);
      },
      up: (x, y) => {
        setStretch(null);
        const next = to(x, y);
        if (next.w !== size.w || next.h !== size.h) resize(next.w, next.h);
      },
    };
  };
  const drags = { onPointerMove: move, onPointerUp: up };

  const toggle = (k: keyof typeof show) => setShow((s) => ({ ...s, [k]: !s[k] }));
  const keys = (e: KeyboardEvent) => {
    if (e.target instanceof HTMLTextAreaElement) return; // typing in a text box
    const k = e.key.toLowerCase();
    if (k === "delete") return clearSelection();
    if (k === "escape") return finish();
    const map: Record<string, () => unknown> = e.shiftKey
      ? { n: clear }
      : {
          z: undo,
          y: redo,
          x: cut,
          c: copy,
          v: paste,
          a: selectAll,
          s: save,
          o: open,
          n: newImage,
          p: print,
          i: invert,
          r: flipRotate,
          e: attributes,
          w: stretchSkew,
          t: () => toggle("tools"),
          l: () => toggle("colors"),
          f: viewBitmap,
          g: () => toggle("grid"),
          pageup: () => zoomTo(1),
          pagedown: () => zoomTo(4),
        };
    const act = e.ctrlKey && map[k];
    if (act) {
      e.preventDefault();
      void act();
    }
  };

  const menus: Record<string, MenuItem[]> = {
    File: [
      { label: "New", hint: "Ctrl+N", onClick: newImage },
      { label: "Open...", hint: "Ctrl+O", onClick: open },
      { label: "Save", hint: "Ctrl+S", onClick: save },
      { label: "Save As...", onClick: saveAs },
      "-",
      { label: "From Scanner or Camera...", disabled: true },
      "-",
      { label: "Print...", hint: "Ctrl+P", onClick: print },
      "-",
      // XP mails the picture; here it leaves for the real computer instead.
      { label: "Send...", onClick: () => download(image(), `${name.replace(/\.\w+$/, "")}.png`) },
      "-",
      { label: "Set As Background (Tiled)", onClick: () => background("tile") },
      { label: "Set As Background (Centered)", onClick: () => background("center") },
      "-",
      { label: "Exit", hint: "Alt+F4", onClick: () => useWindows.getState().requestClose(win.id) },
    ],
    Edit: [
      { label: "Undo", hint: "Ctrl+Z", onClick: undo },
      { label: "Repeat", hint: "Ctrl+Y", onClick: redo },
      "-",
      { label: "Cut", hint: "Ctrl+X", disabled: !sel, onClick: cut },
      { label: "Copy", hint: "Ctrl+C", disabled: !sel, onClick: copy },
      { label: "Paste", hint: "Ctrl+V", onClick: paste },
      { label: "Clear Selection", hint: "Del", disabled: !sel, onClick: clearSelection },
      { label: "Select All", hint: "Ctrl+A", onClick: selectAll },
      "-",
      { label: "Copy To...", disabled: !sel, onClick: copyTo },
      { label: "Paste From...", onClick: pasteFrom },
    ],
    View: [
      { label: "Tool Box", hint: "Ctrl+T", checked: show.tools, onClick: () => toggle("tools") },
      { label: "Color Box", hint: "Ctrl+L", checked: show.colors, onClick: () => toggle("colors") },
      { label: "Status Bar", checked: show.status, onClick: () => toggle("status") },
      { label: "Text Toolbar", checked: !!text && show.fonts, disabled: !text, onClick: () => toggle("fonts") },
      "-",
      {
        label: "Zoom",
        items: [
          { label: "Normal Size", hint: "Ctrl+PgUp", disabled: zoom === 1, onClick: () => zoomTo(1) },
          { label: "Large Size", hint: "Ctrl+PgDn", disabled: zoom === 4, onClick: () => zoomTo(4) },
          { label: "Custom...", onClick: customZoom },
          "-",
          { label: "Show Grid", hint: "Ctrl+G", checked: show.grid, disabled: zoom < 4, onClick: () => toggle("grid") },
        ],
      },
      { label: "View Bitmap", hint: "Ctrl+F", onClick: viewBitmap },
    ],
    Image: [
      { label: "Flip/Rotate...", hint: "Ctrl+R", onClick: flipRotate },
      { label: "Stretch/Skew...", hint: "Ctrl+W", onClick: stretchSkew },
      { label: "Invert Colors", hint: "Ctrl+I", onClick: invert },
      { label: "Attributes...", hint: "Ctrl+E", onClick: attributes },
      { label: "Clear Image", hint: "Ctrl+Shft+N", disabled: !!sel, onClick: clear },
      {
        label: "Draw Opaque",
        checked: !!opts.opaque,
        onClick: () => setOpts((o) => ({ ...o, opaque: o.opaque ? 0 : 1 })),
      },
    ],
    Colors: [{ label: "Edit Colors...", onClick: () => editColors() }],
    Help: [
      { label: "Help Topics", onClick: () => useWindows.getState().open("helpctr") },
      "-",
      { label: "About Paint", onClick: () => aboutBox("Paint", "paint") },
    ],
  };
  const option = OPTION[tool];
  const choose = (v: number) => {
    if (option === "zoom") zoomTo(v);
    else setOpts({ ...opts, [option!]: v });
  };
  const box = (b: { x: number; y: number; w: number; h: number }): CSSProperties => ({
    left: b.x * zoom,
    top: b.y * zoom,
    width: b.w * zoom,
    height: b.h * zoom,
  });
  return (
    <div className="paint" tabIndex={-1} onKeyDown={keys}>
      <MenuBar menus={menus} />
      <div className="paint-main">
        {show.tools && (
          <div className="paint-tools">
            {TOOLS.map(([t, title, tip]) => (
              <button
                key={t}
                title={title}
                className={cls("flat", tool === t && "on")}
                onMouseEnter={() => setHelp(tip)}
                onMouseLeave={() => setHelp("")}
                onClick={() => pickTool(t)}
              >
                <Icon name={`tool-${t}`} />
              </button>
            ))}
            <div className={cls("paint-options", option)}>
              {option &&
                CHOICES[option]!.map((v) => (
                  <button
                    key={v}
                    aria-label={`${option} ${v}`}
                    className={cls("flat", (option === "zoom" ? zoom : opts[option]) === v && "on")}
                    onClick={() => choose(v)}
                  >
                    {sample(option, v)}
                  </button>
                ))}
            </div>
          </div>
        )}
        <div ref={area} className="paint-area" onPointerDown={(e) => e.target === e.currentTarget && finish()}>
          <div className="paint-sheet" style={{ width: size.w * zoom, height: size.h * zoom }}>
            <canvas
              ref={canvas}
              width={size.w}
              height={size.h}
              className={`cursor-${tool}`}
              onPointerDown={down}
              onDoubleClick={() => tool === "polygon" && finish()}
              onPointerLeave={() => setField(posField, "")}
              {...drags}
            />
            <canvas ref={overlay} width={size.w} height={size.h} className="paint-overlay" />
            {show.grid && zoom >= 4 && <div className="paint-grid" style={{ backgroundSize: `${zoom}px ${zoom}px` }} />}
            {sel && (
              <div className="paint-selection" style={box(sel)}>
                {HANDLES.map(([dx, dy]) => (
                  <i key={`${dx}${dy}`} style={handle(dx, dy)} onPointerDown={(e) => pull(e, dx, dy)} {...drags} />
                ))}
              </div>
            )}
            {text && (
              <textarea
                className="paint-text"
                aria-label="Text"
                autoFocus
                spellCheck={false}
                value={text.value}
                style={{
                  ...box(text),
                  font: css,
                  fontSize: Math.round((font.size * 4) / 3) * zoom,
                  lineHeight: `${lineHeight * zoom}px`,
                  textDecoration: font.underline ? "underline" : undefined,
                  color: fg,
                  background: opts.opaque ? bg : "transparent",
                }}
                onChange={(e) => {
                  const value = e.target.value;
                  // The box grows downwards as the text needs it.
                  setText({ ...text, value, h: Math.max(text.h, Math.ceil(e.target.scrollHeight / zoom)) });
                }}
                onKeyDown={(e) => e.key === "Escape" && setText(null)}
              />
            )}
            {stretch && <div className="paint-stretch" style={{ width: stretch.w * zoom, height: stretch.h * zoom }} />}
            {HANDLES.map(([dx, dy]) => {
              const active = dx >= 0 && dy >= 0;
              return (
                <i
                  key={`${dx}${dy}`}
                  className={cls("paint-handle", active && "active")}
                  style={handle(dx, dy, 4)}
                  onPointerDown={active ? (e) => grow(e, dx, dy) : undefined}
                  {...drags}
                />
              );
            })}
          </div>
          {text && show.fonts && (
            <Fonts font={font} set={(p) => setFont({ ...font, ...p })} close={() => toggle("fonts")} />
          )}
        </div>
      </div>
      {show.colors && (
        <div className="paint-colors">
          <div className="paint-current">
            <i style={{ background: bg }} />
            <i style={{ background: fg }} />
          </div>
          <div className="paint-palette">
            {palette.map((c, i) => (
              <i
                key={i}
                style={{ background: c }}
                onMouseEnter={() => setHelp("Selects a color to use for drawing.")}
                onMouseLeave={() => setHelp("")}
                onMouseDown={(e) => setColors(e.button === 2 ? [fg, c] : [c, bg])}
                onDoubleClick={() => editColors(i)}
              />
            ))}
          </div>
        </div>
      )}
      {show.status && (
        <div className="status-bar">
          <p className="status-bar-field">{help || HELP}</p>
          <p ref={posField} className="status-bar-field" />
          <p ref={sizeField} className="status-bar-field" />
        </div>
      )}
      {viewing && (
        <div
          className="paint-viewer"
          tabIndex={-1}
          ref={(el) => el?.focus()}
          onClick={() => setViewing("")}
          onKeyDown={() => setViewing("")}
        >
          <img src={viewing} alt="" />
        </div>
      )}
    </div>
  );
}

// The eight grips around a selection and around the picture itself.
const HANDLES: [dx: number, dy: number][] = [
  [-1, -1],
  [0, -1],
  [1, -1],
  [-1, 0],
  [1, 0],
  [-1, 1],
  [0, 1],
  [1, 1],
];
const CURSORS: Record<string, string> = { "-1-1": "nwse", "11": "nwse", "1-1": "nesw", "-11": "nesw" };
const handle = (dx: number, dy: number, out = 1): CSSProperties => ({
  left: dx < 0 ? -out - 2 : dx ? `calc(100% + ${out - 1}px)` : "calc(50% - 1px)",
  top: dy < 0 ? -out - 2 : dy ? `calc(100% + ${out - 1}px)` : "calc(50% - 1px)",
  cursor: `${CURSORS[`${dx}${dy}`] ?? (dx ? "ew" : "ns")}-resize`,
});

/** What an entry of the option box looks like. */
function sample(option: string, v: number): ReactNode {
  if (option === "fill") return <i className={`fill-mode m${v}`} />;
  if (option === "opaque") return <Icon name={v ? "paint-opaque" : "paint-clear"} size={36} />;
  if (option === "zoom") return <span>{v}x</span>;
  if (option === "eraser") return <i style={{ width: v, height: v }} />;
  if (option === "line") return <i style={{ width: 32, height: v }} />;
  if (option === "airbrush") return <i className="spray" style={{ width: v * 1.5, height: v * 1.5 }} />;
  const [tip, size] = BRUSHES[v]!;
  if (tip === "round" || tip === "square")
    return <i style={{ width: size, height: size, borderRadius: tip === "round" ? "50%" : 0 }} />;
  return <i style={{ width: 1.5, height: size * 1.3, rotate: tip === "slash" ? "45deg" : "-45deg" }} />;
}

interface Font {
  name: string;
  size: number;
  bold: boolean;
  italic: boolean;
  underline: boolean;
}
/** The little "Fonts" toolbar that floats over the picture while a text box is open. */
function Fonts({ font, set, close }: { font: Font; set: (p: Partial<Font>) => void; close: () => void }) {
  return (
    <div className="paint-fonts" onPointerDown={(e) => e.stopPropagation()}>
      <header>
        Fonts
        <button className="flat" aria-label="Close" onClick={close}>
          ×
        </button>
      </header>
      <select aria-label="Font" value={font.name} onChange={(e) => set({ name: e.target.value })}>
        {FONTS.map((f) => (
          <option key={f}>{f}</option>
        ))}
      </select>
      <select aria-label="Font Size" value={font.size} onChange={(e) => set({ size: +e.target.value })}>
        {[8, 9, 10, 11, 12, 14, 16, 18, 20, 24, 28, 36, 48, 72].map((n) => (
          <option key={n}>{n}</option>
        ))}
      </select>
      {(["bold", "italic", "underline"] as const).map((k) => (
        <button
          key={k}
          title={k[0]!.toUpperCase() + k.slice(1)}
          className={cls("flat", font[k] && "on")}
          onMouseDown={(e) => e.preventDefault()}
          onClick={() => set({ [k]: !font[k] })}
        >
          <Icon name={`wp-${k}`} />
        </button>
      ))}
    </div>
  );
}

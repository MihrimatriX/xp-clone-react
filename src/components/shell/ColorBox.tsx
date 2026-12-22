import { useEffect, useRef, type PointerEvent } from "react";
import { fromHsl, toHex, toHsl, toRgb } from "../../lib/paint";
import { cls } from "../../lib/ui";
import { askBox } from "./MessageBox";

// The 48 colors of Windows' color dialog, row by row.
const BASIC = (
  "ff8080 ffff80 80ff80 00ff80 80ffff 0080ff ff80c0 ff80ff ff0000 ffff00 80ff00 00ff40 00ffff 0080c0 8080c0 ff00ff " +
  "804040 ff8040 00ff00 008080 004080 8080ff 800040 ff0080 800000 ff8000 008000 008040 0000ff 0000a0 800080 8000ff " +
  "400000 804000 004000 004040 000080 000040 400040 400080 000000 808000 808040 808080 408080 c0c0c0 400040 ffffff"
)
  .split(" ")
  .map((c) => `#${c}`);
let custom: string[] = Array(16).fill("#ffffff"); // shared by every program until the page is reloaded

interface State {
  color: string;
  hsl: [number, number, number]; // kept apart from `color`: gray has no hue to read back
  wide: boolean;
  slot: number;
}
/** Windows' Color dialog: basic and custom colors, and the rainbow behind "Define Custom Colors >>". */
export async function colorBox(color: string, title = "Color") {
  const initial: State = { color, hsl: toHsl(color), wide: false, slot: 0 };
  const picked = await askBox(title, initial, (v, set) => <Picker v={v} set={set} />, { className: "color-box" });
  return picked?.color ?? null;
}

function Picker({ v, set }: { v: State; set: (p: Partial<State>) => void }) {
  const pick = (color: string, slot = v.slot) => set({ color, hsl: toHsl(color), slot });
  const mix = (hsl: State["hsl"]) => set({ hsl, color: fromHsl(...hsl) });
  const swatches = (colors: string[], label: string, slots = false) => (
    <div className="swatches" role="group" aria-label={label}>
      {colors.map((c, i) => (
        <button
          key={i}
          type="button"
          aria-label={c}
          className={cls("flat", (slots ? v.slot === i && v.wide : v.color === c) && "on")}
          style={{ background: c }}
          onClick={() => pick(c, slots ? i : v.slot)}
        />
      ))}
    </div>
  );
  return (
    <div className="color-body">
      <div>
        <p>Basic colors:</p>
        {swatches(BASIC, "Basic colors")}
        <p>Custom colors:</p>
        {swatches(custom, "Custom colors", true)}
        <button type="button" className="wide" disabled={v.wide} onClick={() => set({ wide: true })}>
          Define Custom Colors &gt;&gt;
        </button>
      </div>
      {v.wide && (
        <div>
          <Spectrum hsl={v.hsl} mix={mix} />
          <div className="color-fields">
            <span className="color-solid" style={{ background: v.color }} />
            <small>Color|Solid</small>
            {(["Hue", "Sat", "Lum"] as const).map((label, i) => (
              <label key={label} style={{ gridArea: `${i + 1} / 2` }}>
                {label}:
                <input
                  value={v.hsl[i]}
                  onChange={(e) => {
                    const n = Math.max(0, Math.min(i ? 240 : 239, parseInt(e.target.value) || 0));
                    mix(v.hsl.map((x, j) => (j === i ? n : x)) as State["hsl"]);
                  }}
                />
              </label>
            ))}
            {(["Red", "Green", "Blue"] as const).map((label, i) => (
              <label key={label} style={{ gridArea: `${i + 1} / 3` }}>
                {label}:
                <input
                  value={toRgb(v.color)[i]}
                  onChange={(e) => {
                    const n = Math.max(0, Math.min(255, parseInt(e.target.value) || 0));
                    pick(toHex(toRgb(v.color).map((x, j) => (j === i ? n : x))));
                  }}
                />
              </label>
            ))}
          </div>
          <button
            type="button"
            className="wide"
            onClick={() => {
              custom = custom.map((c, i) => (i === v.slot ? v.color : c));
              set({ slot: (v.slot + 1) % custom.length });
            }}
          >
            Add to Custom Colors
          </button>
        </div>
      )}
    </div>
  );
}

const W = 175,
  H = 187;
function Spectrum({ hsl: [h, s, l], mix }: { hsl: State["hsl"]; mix: (hsl: State["hsl"]) => void }) {
  const field = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    const g = field.current!.getContext("2d")!;
    for (let x = 0; x < W; x++) {
      const hue = g.createLinearGradient(0, 0, 0, H);
      hue.addColorStop(0, fromHsl((x / W) * 240, 240, 120));
      hue.addColorStop(1, "#808080");
      g.fillStyle = hue;
      g.fillRect(x, 0, 1, H);
    }
  }, []);
  const drag = (at: (x: number, y: number) => void) => {
    const go = (e: PointerEvent) => {
      const r = e.currentTarget.getBoundingClientRect();
      at(
        Math.max(0, Math.min(1, (e.clientX - r.left) / r.width)),
        Math.max(0, Math.min(1, (e.clientY - r.top) / r.height)),
      );
    };
    return {
      onPointerDown: (e: PointerEvent) => {
        e.currentTarget.setPointerCapture(e.pointerId);
        go(e);
      },
      onPointerMove: (e: PointerEvent) => {
        if (e.buttons) go(e);
      },
    };
  };
  return (
    <div className="spectrum">
      <div {...drag((x, y) => mix([Math.round(x * 239), Math.round((1 - y) * 240), l || 120]))}>
        <canvas ref={field} width={W} height={H} />
        <i className="cross" style={{ left: (h / 239) * W, top: (1 - s / 240) * H }} />
      </div>
      <div
        className="luminosity"
        style={{ background: `linear-gradient(#fff, ${fromHsl(h, s, 120)}, #000)` }}
        {...drag((_x, y) => mix([h, s, Math.round((1 - y) * 240)]))}
      >
        <i style={{ top: (1 - l / 240) * H }} />
      </div>
    </div>
  );
}

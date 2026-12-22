import type { ReactNode } from "react";
import { hasOptions, optionsOf, type SavedOptions, type SaverName, type SaverOptions } from "../../lib/saver-options";
import { useFs } from "../../store/fs";
import { colorBox } from "../shell/ColorBox";
import { fontBox } from "../shell/FontBox";
import { askBox, msgBox } from "../shell/MessageBox";
import { folderBox } from "./FolderTree";
import { Check } from "./PropertySheet";

type Render<T> = (value: T, set: (p: Partial<T>) => void) => ReactNode;

function Group({ title, children }: { title: string; children: ReactNode }) {
  return (
    <fieldset>
      <legend>{title}</legend>
      {children}
    </fieldset>
  );
}
function Slider(p: {
  label: string;
  value: number;
  onChange: (value: number) => void;
  min?: number;
  max?: number;
  ends?: [low: string, high: string];
}) {
  const [low, high] = p.ends ?? ["Slow", "Fast"];
  return (
    <div className="slider">
      <input
        type="range"
        className="has-box-indicator"
        aria-label={p.label}
        min={p.min ?? 0}
        max={p.max ?? 100}
        value={p.value}
        onChange={(e) => p.onChange(+e.target.value)}
      />
      <span>{low}</span>
      <span>{high}</span>
    </div>
  );
}
function Choice<T extends string>(p: { label: string; value: T; options: readonly T[]; onChange: (value: T) => void }) {
  return (
    <select aria-label={p.label} className="wide" value={p.value} onChange={(e) => p.onChange(e.target.value as T)}>
      {p.options.map((o) => (
        <option key={o}>{o}</option>
      ))}
    </select>
  );
}
function ColorButton({ label, color, onChange }: { label: string; color: string; onChange: (color: string) => void }) {
  return (
    <button
      type="button"
      className="color-button"
      aria-label={label}
      onClick={async () => {
        const picked = await colorBox(color);
        if (picked) onChange(picked);
      }}
    >
      <i style={{ background: color }} />
    </button>
  );
}
const MIN_MAX: [string, string] = ["Min", "Max"];

const FORMS: { [N in SaverName]: [title: string, form: Render<SaverOptions[N]>] } = {
  "3D FlowerBox": [
    "3D FlowerBox Setup",
    (o, set) => (
      <div className="saver-columns">
        <Group title="Coloring">
          <Check
            id="sv-checker"
            radio
            label="Checkerboard"
            checked={o.checker}
            onChange={() => set({ checker: true })}
          />
          <Check id="sv-side" radio label="Per Side" checked={!o.checker} onChange={() => set({ checker: false })} />
          <Check id="sv-smooth" label="Smooth" checked={o.smooth} onChange={(smooth) => set({ smooth })} />
          <Check id="sv-cycle" label="Cycle" checked={o.cycle} onChange={(cycle) => set({ cycle })} />
        </Group>
        <Group title="Shape">
          <Choice
            label="Shape"
            value={o.shape}
            options={["Cube", "Tetrahedron", "Pyramids"]}
            onChange={(shape) => set({ shape })}
          />
          <Check id="sv-spin" label="Spin" checked={o.spin} onChange={(spin) => set({ spin })} />
          <Check id="sv-bloom" label="Bloom" checked={o.bloom} onChange={(bloom) => set({ bloom })} />
        </Group>
        <Group title="Complexity">
          <Slider label="Complexity" ends={MIN_MAX} value={o.detail} onChange={(detail) => set({ detail })} />
        </Group>
        <Group title="Size">
          <Slider label="Size" ends={MIN_MAX} value={o.size} onChange={(size) => set({ size })} />
        </Group>
      </div>
    ),
  ],
  "3D Flying Objects": [
    "3D Flying Objects Settings",
    (o, set) => (
      <div className="saver-columns">
        <Group title="Object">
          <label htmlFor="sv-style">Style:</label>
          <select
            id="sv-style"
            className="wide"
            value={o.style}
            onChange={(e) => set({ style: e.target.value as typeof o.style })}
          >
            {["Windows Logo", "Explode", "Ribbon", "2 Ribbons", "Splash", "Twist", "Textured Flag"].map((s) => (
              <option key={s}>{s}</option>
            ))}
          </select>
        </Group>
        <Group title="Color Usage">
          <Check
            id="sv-cycle"
            label="Color-cycling"
            checked={o.cycle}
            disabled={o.style === "Windows Logo" || o.style === "Textured Flag"}
            onChange={(cycle) => set({ cycle })}
          />
          <Check id="sv-smooth" label="Smooth shading" checked={o.smooth} onChange={(smooth) => set({ smooth })} />
        </Group>
        <Group title="Resolution">
          <Slider label="Resolution" ends={MIN_MAX} value={o.detail} onChange={(detail) => set({ detail })} />
        </Group>
        <Group title="Size">
          <Slider label="Size" ends={MIN_MAX} value={o.size} onChange={(size) => set({ size })} />
        </Group>
      </div>
    ),
  ],
  "3D Pipes": [
    "3D Pipes Setup",
    (o, set) => (
      <div className="saver-columns">
        <Group title="Pipes">
          <Check id="sv-single" radio label="Single" checked={!o.multiple} onChange={() => set({ multiple: false })} />
          <Check
            id="sv-multiple"
            radio
            label="Multiple"
            checked={o.multiple}
            onChange={() => set({ multiple: true })}
          />
        </Group>
        <Group title="Pipe Style">
          <Check id="sv-normal" radio label="Traditional" checked={!o.flex} onChange={() => set({ flex: false })} />
          <Check id="sv-flex" radio label="Flex" checked={o.flex} onChange={() => set({ flex: true })} />
          <label htmlFor="sv-joints">Joint Type:</label>
          <select
            id="sv-joints"
            className="wide"
            disabled={o.flex}
            value={o.joints}
            onChange={(e) => set({ joints: e.target.value as typeof o.joints })}
          >
            {["Elbow", "Ball", "Mixed", "Cycle"].map((s) => (
              <option key={s}>{s}</option>
            ))}
          </select>
        </Group>
        <Group title="Resolution">
          <Slider label="Resolution" ends={MIN_MAX} value={o.detail} onChange={(detail) => set({ detail })} />
        </Group>
        <Group title="Surface Style">
          <Check id="sv-solid" radio label="Solid" checked={!o.textured} onChange={() => set({ textured: false })} />
          <Check
            id="sv-textured"
            radio
            label="Textured"
            checked={o.textured}
            onChange={() => set({ textured: true })}
          />
        </Group>
      </div>
    ),
  ],
  "3D Text": [
    "3D Text Settings",
    (o, set) => (
      <div className="saver-columns">
        <Group title="Text">
          <Check id="sv-time" radio label="Time" checked={o.time} onChange={() => set({ time: true })} />
          <Check id="sv-custom" radio label="Custom Text:" checked={!o.time} onChange={() => set({ time: false })} />
          <input
            type="text"
            className="wide"
            aria-label="Custom Text"
            maxLength={20}
            disabled={o.time}
            value={o.text}
            onChange={(e) => set({ text: e.target.value })}
          />
          <button
            type="button"
            onClick={async () => {
              const font = await fontBox(o.font);
              if (font) set({ font });
            }}
          >
            Choose Font...
          </button>
        </Group>
        <Group title="Motion">
          <label htmlFor="sv-motion">Rotation Type:</label>
          <select
            id="sv-motion"
            className="wide"
            value={o.motion}
            onChange={(e) => set({ motion: e.target.value as typeof o.motion })}
          >
            {["None", "Spin", "See-saw", "Wobble", "Tumble"].map((s) => (
              <option key={s}>{s}</option>
            ))}
          </select>
          <label>Rotation Speed:</label>
          <Slider label="Rotation Speed" value={o.speed} onChange={(speed) => set({ speed })} />
        </Group>
        <Group title="Surface Style">
          <Check
            id="sv-solid"
            radio
            label="Solid Color"
            checked={!o.reflection}
            onChange={() => set({ reflection: false })}
          />
          <Check
            id="sv-mirror"
            radio
            label="Reflection"
            checked={o.reflection}
            onChange={() => set({ reflection: true })}
          />
          <div className="field-row">
            Color:
            <ColorButton label="Color" color={o.color} onChange={(color) => set({ color })} />
          </div>
        </Group>
        <Group title="Size">
          <Slider label="Size" ends={["Small", "Large"]} value={o.size} onChange={(size) => set({ size })} />
        </Group>
      </div>
    ),
  ],
  Beziers: [
    "Bezier Screen Saver Options",
    (o, set) => (
      <div className="saver-columns">
        <Group title="Number of curves">
          <Slider
            label="Number of curves"
            min={1}
            max={6}
            ends={["Few", "Many"]}
            value={o.curves}
            onChange={(curves) => set({ curves })}
          />
        </Group>
        <Group title="Length">
          <Slider
            label="Length"
            min={1}
            max={40}
            ends={["Short", "Long"]}
            value={o.lines}
            onChange={(lines) => set({ lines })}
          />
        </Group>
        <Group title="Width">
          <Slider
            label="Width"
            min={1}
            max={12}
            ends={["Thin", "Thick"]}
            value={o.width}
            onChange={(width) => set({ width })}
          />
        </Group>
        <Group title="Speed">
          <Slider label="Speed" value={o.speed} onChange={(speed) => set({ speed })} />
        </Group>
      </div>
    ),
  ],
  Marquee: [
    "Marquee Setup",
    (o, set) => (
      <>
        <div className="saver-columns">
          <Group title="Position">
            <Check id="sv-center" radio label="Centered" checked={!o.random} onChange={() => set({ random: false })} />
            <Check id="sv-random" radio label="Random" checked={o.random} onChange={() => set({ random: true })} />
          </Group>
          <Group title="Speed">
            <Slider label="Speed" value={o.speed} onChange={(speed) => set({ speed })} />
          </Group>
        </div>
        <div className="field-row">
          Background color:
          <ColorButton label="Background color" color={o.background} onChange={(background) => set({ background })} />
        </div>
        <label className="field-row wide-field">
          Text:
          <input type="text" autoFocus value={o.text} onChange={(e) => set({ text: e.target.value })} />
        </label>
        <Group title="Text Example">
          <div
            className="saver-sample"
            style={{
              color: o.color,
              background: o.background,
              fontFamily: o.font.name,
              fontWeight: o.font.bold ? "bold" : "normal",
              fontStyle: o.font.italic ? "italic" : "normal",
            }}
          >
            {o.text}
          </div>
        </Group>
        <button
          type="button"
          onClick={async () => {
            const picked = await fontBox({ ...o.font, color: o.color });
            if (!picked) return;
            const { name, size, bold, italic, color } = picked;
            set({ font: { name, size, bold, italic }, color });
          }}
        >
          Format Text...
        </button>
      </>
    ),
  ],
  "My Pictures Slideshow": [
    "My Pictures Screen Saver Options",
    (o, set) => (
      <>
        <label>How often should pictures change?</label>
        <Slider
          label="How often should pictures change?"
          min={2}
          max={60}
          ends={["More", "Less"]}
          value={o.seconds}
          onChange={(seconds) => set({ seconds })}
        />
        <p className="center">{o.seconds} seconds</p>
        <label>How big should pictures be?</label>
        <Slider
          label="How big should pictures be?"
          min={25}
          max={100}
          ends={["Smaller", "Larger"]}
          value={o.size}
          onChange={(size) => set({ size })}
        />
        <p className="center">{o.size}% of the screen</p>
        <label>Use pictures in this folder:</label>
        <div className="field-row wide-field">
          <input
            type="text"
            readOnly
            aria-label="Folder"
            value={useFs.getState().nodes[o.folder]?.name ?? "My Pictures"}
          />
          <button
            type="button"
            onClick={async () => {
              const folder = await folderBox("Browse For Folder", "Select the folder that holds your pictures.");
              if (folder) set({ folder });
            }}
          >
            Browse...
          </button>
        </div>
        <div>
          <Check
            id="sv-stretch"
            label="Stretch small pictures"
            checked={o.stretch}
            onChange={(stretch) => set({ stretch })}
          />
          <Check id="sv-names" label="Show file names" checked={o.names} onChange={(names) => set({ names })} />
          <Check
            id="sv-effects"
            label="Use transition effects between pictures"
            checked={o.effects}
            onChange={(effects) => set({ effects })}
          />
          <Check
            id="sv-keys"
            label="Allow scrolling through pictures with the keyboard"
            checked={o.keys}
            onChange={(keys) => set({ keys })}
          />
        </div>
      </>
    ),
  ],
  Mystify: [
    "Mystify Setup",
    (o, set) => (
      <div className="saver-columns">
        {o.shapes.map((shape, i) => {
          const change = (p: Partial<typeof shape>) =>
            set({ shapes: o.shapes.map((s, j) => (j === i ? { ...s, ...p } : s)) });
          return (
            <Group key={i} title={`Polygon ${i + 1}`}>
              <Check id={`sv-on${i}`} label="Active" checked={shape.on} onChange={(on) => change({ on })} />
              <label className="field-row">
                Lines:
                <input
                  type="number"
                  min={1}
                  max={15}
                  value={shape.lines}
                  onChange={(e) => change({ lines: Math.max(1, Math.min(15, +e.target.value || 1)) })}
                />
              </label>
              <Check
                id={`sv-two${i}`}
                radio
                label="Two Colors"
                checked={!shape.random}
                onChange={() => change({ random: false })}
              />
              <div className="field-row indent">
                <ColorButton label="First color" color={shape.from} onChange={(from) => change({ from })} />
                <ColorButton label="Second color" color={shape.to} onChange={(to) => change({ to })} />
              </div>
              <Check
                id={`sv-many${i}`}
                radio
                label="Multiple Random Colors"
                checked={shape.random}
                onChange={() => change({ random: true })}
              />
            </Group>
          );
        })}
      </div>
    ),
  ],
  Starfield: [
    "Starfield Setup",
    (o, set) => (
      <>
        <Group title="Warp Speed">
          <Slider label="Warp Speed" value={o.speed} onChange={(speed) => set({ speed })} />
        </Group>
        <Group title="Starfield Density">
          <label className="field-row">
            Number of stars (10-200):
            <input
              type="number"
              min={10}
              max={200}
              defaultValue={o.stars}
              onChange={(e) => set({ stars: Math.max(10, Math.min(200, +e.target.value || 10)) })}
            />
          </label>
        </Group>
      </>
    ),
  ],
};

/** The Settings button of Display Properties > Screen Saver. Resolves with every saver's options, or null on Cancel. */
export async function saverSettings(name: string, saved: SavedOptions): Promise<SavedOptions | null> {
  if (hasOptions(name)) return ask(name, saved);
  await msgBox("This screen saver has no options that you can set.", { title: name });
  return null;
}
async function ask<N extends SaverName>(name: N, saved: SavedOptions) {
  const [title, form] = FORMS[name];
  const value = await askBox<SaverOptions[N]>(title, optionsOf(name, saved), form, { className: "saver-box" });
  return value && { ...saved, [name]: value };
}

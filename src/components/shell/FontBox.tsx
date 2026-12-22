import { Check } from "../apps/PropertySheet";
import { cls } from "../../lib/ui";
import { askBox } from "./MessageBox";

export interface Font {
  name: string;
  size: number;
  bold: boolean;
  italic: boolean;
}
export interface Effects {
  underline: boolean;
  strike: boolean;
  color: string;
}
export const FONTS = [
  "Arial",
  "Arial Black",
  "Comic Sans MS",
  "Courier New",
  "Franklin Gothic Medium",
  "Georgia",
  "Impact",
  "Lucida Console",
  "Lucida Sans Unicode",
  "Microsoft Sans Serif",
  "Palatino Linotype",
  "Tahoma",
  "Times New Roman",
  "Trebuchet MS",
  "Verdana",
];
const STYLES: [string, boolean, boolean][] = [
  ["Regular", false, false],
  ["Italic", false, true],
  ["Bold", true, false],
  ["Bold Italic", true, true],
];
export const FONT_SIZES = [8, 9, 10, 11, 12, 14, 16, 18, 20, 22, 24, 26, 28, 36, 48, 72];
/** The sixteen colors of Windows' text color lists. */
export const TEXT_COLORS: [name: string, color: string][] = [
  ["Black", "#000000"],
  ["Maroon", "#800000"],
  ["Green", "#008000"],
  ["Olive", "#808000"],
  ["Navy", "#000080"],
  ["Purple", "#800080"],
  ["Teal", "#008080"],
  ["Gray", "#808080"],
  ["Silver", "#c0c0c0"],
  ["Red", "#ff0000"],
  ["Lime", "#00ff00"],
  ["Yellow", "#ffff00"],
  ["Blue", "#0000ff"],
  ["Fuchsia", "#ff00ff"],
  ["Aqua", "#00ffff"],
  ["White", "#ffffff"],
];

/** Windows' Font dialog. The effects (strikeout, underline, color) only show when they are passed in. */
export const fontBox = <T extends Font & Partial<Effects>>(initial: T) =>
  askBox<Font & Partial<Effects>>(
    "Font",
    initial,
    (f, set) => {
      const list = (label: string, value: string, items: [string, () => void, object?][]) => (
        <div>
          <label>{label}</label>
          <input readOnly value={value} aria-label={label} />
          <ul className="list-box" role="listbox" aria-label={label}>
            {items.map(([name, pick, style]) => (
              <li
                key={name}
                role="option"
                aria-selected={name === value}
                className={cls(name === value && "selected")}
                style={style}
                ref={(el) => {
                  if (name === value) el?.scrollIntoView({ block: "nearest" });
                }}
                onClick={pick}
              >
                {name}
              </li>
            ))}
          </ul>
        </div>
      );
      const style = STYLES.find((s) => s[1] === f.bold && s[2] === f.italic)![0];
      return (
        <>
          <div className="font-lists">
            {list(
              "Font:",
              f.name,
              FONTS.map((n) => [n, () => set({ name: n })]),
            )}
            {list(
              "Font style:",
              style,
              STYLES.map(([n, bold, italic]) => [
                n,
                () => set({ bold, italic }),
                { fontWeight: bold ? "bold" : "normal", fontStyle: italic ? "italic" : "normal" },
              ]),
            )}
            {list(
              "Size:",
              String(f.size),
              FONT_SIZES.map((n) => [String(n), () => set({ size: n })]),
            )}
          </div>
          <div className="font-more">
            {f.color !== undefined && (
              <fieldset>
                <legend>Effects</legend>
                <Check id="font-strike" label="Strikeout" checked={!!f.strike} onChange={(strike) => set({ strike })} />
                <Check
                  id="font-underline"
                  label="Underline"
                  checked={!!f.underline}
                  onChange={(underline) => set({ underline })}
                />
                <label htmlFor="font-color">Color:</label>
                <select id="font-color" value={f.color} onChange={(e) => set({ color: e.target.value })}>
                  {TEXT_COLORS.map(([name, c]) => (
                    <option key={c} value={c}>
                      {name}
                    </option>
                  ))}
                </select>
              </fieldset>
            )}
            <div>
              <fieldset className="font-sample">
                <legend>Sample</legend>
                <div
                  style={{
                    font: `${f.italic ? "italic " : ""}${f.bold ? "bold " : ""}${f.size}pt "${f.name}"`,
                    color: f.color,
                    textDecoration: cls(f.underline && "underline", f.strike && "line-through") || "none",
                  }}
                >
                  AaBbYyZz
                </div>
              </fieldset>
              <label htmlFor="font-script">Script:</label>
              <select id="font-script">
                <option>Western</option>
              </select>
            </div>
          </div>
        </>
      );
    },
    { className: "font-box" },
  ) as Promise<T | null>;

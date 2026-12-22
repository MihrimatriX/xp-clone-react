import { printHtml } from "../../lib/print";
import { Check } from "../apps/PropertySheet";
import { askBox } from "./MessageBox";

const SIZES: Record<string, [css: string, w: number, h: number]> = {
  Letter: ["letter", 8.5, 11],
  Legal: ["legal", 8.5, 14],
  A4: ["A4", 8.27, 11.69],
  A5: ["A5", 5.83, 8.27],
};
const SIDES = ["Left", "Right", "Top", "Bottom"] as const;
interface Page extends Record<(typeof SIDES)[number], string> {
  size: string;
  landscape: boolean;
  header: string;
  footer: string;
}
// Kept until the page is reloaded, like the choices of a program that is running.
let page: Page = {
  size: "Letter",
  landscape: false,
  Left: "0.75",
  Right: "0.75",
  Top: "1",
  Bottom: "1",
  header: "&f",
  footer: "Page &p",
};

/** File > Page Setup. WordPad has no header and footer. */
export async function pageSetup(headers: boolean) {
  const v = await askBox(
    "Page Setup",
    page,
    (v, set) => {
      const [, w, h] = SIZES[v.size]!;
      const [pw, ph] = v.landscape ? [h, w] : [w, h];
      const scale = 110 / Math.max(pw, ph);
      return (
        <>
          <div className="page-preview">
            <div
              style={{
                width: pw * scale,
                height: ph * scale,
                padding: (["Top", "Right", "Bottom", "Left"] as const)
                  .map((s) => `${(Number(v[s]) || 0) * scale}px`)
                  .join(" "),
              }}
            >
              <i />
            </div>
          </div>
          <fieldset>
            <legend>Paper</legend>
            <label className="field-row">
              <span>Size:</span>
              <select value={v.size} onChange={(e) => set({ size: e.target.value })}>
                {Object.keys(SIZES).map((s) => (
                  <option key={s}>{s}</option>
                ))}
              </select>
            </label>
            <label className="field-row">
              <span>Source:</span>
              <select>
                <option>Automatically Select</option>
              </select>
            </label>
          </fieldset>
          <div className="page-setup-row">
            <fieldset>
              <legend>Orientation</legend>
              <Check
                radio
                id="ps-portrait"
                label="Portrait"
                checked={!v.landscape}
                onChange={() => set({ landscape: false })}
              />
              <Check
                radio
                id="ps-landscape"
                label="Landscape"
                checked={v.landscape}
                onChange={() => set({ landscape: true })}
              />
            </fieldset>
            <fieldset className="margins">
              <legend>Margins (inches)</legend>
              {SIDES.map((s) => (
                <label key={s}>
                  {s}:
                  <input value={v[s]} onChange={(e) => set({ [s]: e.target.value })} />
                </label>
              ))}
            </fieldset>
          </div>
          {headers &&
            (["header", "footer"] as const).map((k) => (
              <label key={k} className="field-row wide-field">
                <span>{k === "header" ? "Header:" : "Footer:"}</span>
                <input value={v[k]} onChange={(e) => set({ [k]: e.target.value })} />
              </label>
            ))}
        </>
      );
    },
    { className: "page-setup" },
  );
  if (v) page = v;
}

/** Prints HTML on the page chosen in Page Setup, with Notepad's header and footer codes filled in if asked. */
export function printPage(name: string, html: string, css: string, headers = false) {
  const inch = (s: (typeof SIDES)[number]) => `${Number(page[s]) || 0}in`;
  // &f is the file name and &p the page number; the rest is literal text.
  const content = (code: string) =>
    code
      .split(/(&[fp])/)
      .filter(Boolean)
      .map((part) => (part === "&f" ? JSON.stringify(name) : part === "&p" ? "counter(page)" : JSON.stringify(part)))
      .join(" ") || '""';
  printHtml(
    name,
    html,
    `@page {
      size: ${SIZES[page.size]![0]} ${page.landscape ? "landscape" : "portrait"};
      margin: ${inch("Top")} ${inch("Right")} ${inch("Bottom")} ${inch("Left")};
      ${headers ? `@top-center { content: ${content(page.header)} } @bottom-center { content: ${content(page.footer)} }` : ""}
    }
    body { margin: 0 } ${css}`,
  );
}

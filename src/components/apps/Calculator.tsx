import { useEffect, useRef, useState, type KeyboardEvent } from "react";
import { aboutBox } from "../shell/AboutBox";
import type { MenuItem } from "../shell/ContextMenu";
import { MenuBar } from "../shell/MenuBar";
import { cls } from "../../lib/ui";
import { useFitWindow } from "../shell/Window";
import type { AppProps } from "../../lib/registry";
import { INITIAL, press, shown } from "../../lib/calculator";
import {
  GROUPS,
  SCI,
  isDigit,
  isOff,
  pressSci,
  setBase,
  setBits,
  type Angle,
  type Base,
  type Bits,
} from "../../lib/scientific";
import { useSettings } from "../../store/settings";
import { StatisticsBox } from "./StatisticsBox";
import { Check } from "./PropertySheet";
import "../../styles/calculator.css";

// The keys of each view, row by row, as they are labelled.
const STANDARD = "MC 7 8 9 / sqrt MR 4 5 6 * % MS 1 2 3 - 1/x M+ 0 +/- . + =".split(" ");
const STATISTICS = "Sta Ave Sum s Dat".split(" ");
const FUNCTIONS = "F-E ( ) dms Exp ln sin x^y log cos x^3 n! tan x^2 1/x".split(" ");
const NUMBERS = "MC 7 8 9 / Mod And MR 4 5 6 * Or Xor MS 1 2 3 - Lsh Not M+ 0 +/- . + = Int pi A B C D E F".split(" ");
const MEMORY = new Set(["MC", "MR", "MS", "M+"]);
const OPERATORS = new Set([
  "/",
  "*",
  "-",
  "+",
  "=",
  "Mod",
  "And",
  "Or",
  "Xor",
  "Lsh",
  "Not",
  "Int",
  "Backspace",
  "CE",
  "C",
]);
const BASES: [string, Base, string][] = [
  ["Hex", 16, "F5"],
  ["Dec", 10, "F6"],
  ["Oct", 8, "F7"],
  ["Bin", 2, "F8"],
];
const ANGLES: [string, Angle, string][] = [
  ["Degrees", "deg", "F2"],
  ["Radians", "rad", "F3"],
  ["Grads", "grad", "F4"],
];
const SIZES: [string, Bits, string][] = [
  ["Qword", 64, "F12"],
  ["Dword", 32, "F2"],
  ["Word", 16, "F3"],
  ["Byte", 8, "F4"],
];

// XP's keyboard map: @ is square root, R is 1/x, F9 is +/-; Ctrl+L/R/M/P drive memory.
const KEYS: Record<string, string> = {
  Enter: "=",
  "=": "=",
  Delete: "CE",
  Backspace: "back",
  F9: "neg",
  ",": ".",
};
const STANDARD_KEYS: Record<string, string> = { "@": "sqrt", r: "recip", "%": "%" };
const SCIENTIFIC_KEYS: Record<string, string> = {
  r: "1/x", "%": "Mod", "@": "x^2", "#": "x^3", y: "pow", "!": "n!", "&": "And", "|": "Or", "^": "Xor", "~": "Not",
  "<": "Lsh", ";": "Int", s: "sin", o: "cos", t: "tan", n: "ln", l: "log", m: "dms", x: "Exp", p: "pi", v: "F-E",
  i: "Inv", h: "Hyp", "(": "(", ")": ")", Insert: "Dat",
}; // prettier-ignore
const CTRL_KEYS: Record<string, string> = { l: "MC", r: "MR", m: "MS", p: "M+", a: "Ave", t: "Sum", d: "s" };
/** What a labelled button sends to the calculator. */
const STANDARD_LABELS: Record<string, string> = { "+/-": "neg", "1/x": "recip", Backspace: "back" };
const SCIENTIFIC_LABELS: Record<string, string> = { "+/-": "neg", "x^y": "pow", Backspace: "back" };

export default function Calculator({ win }: AppProps) {
  const { scientific, grouping } = useSettings((s) => s.calc);
  const [std, setStd] = useState(INITIAL);
  const [sci, setSci] = useState(SCI);
  const root = useRef<HTMLDivElement>(null);
  useFitWindow(win, root, scientific);
  useEffect(() => {
    root.current?.focus();
  }, []);

  const current = scientific ? sci : std;
  const CLEAR = scientific ? "clear" : "C"; // C is a digit in base 16
  const act = (key: string) => {
    if (!scientific) setStd((prev) => press(prev, key));
    else if (key === "Sta") setSci((prev) => ({ ...prev, data: prev.data ?? [] }));
    else setSci((prev) => pressSci(prev, key));
  };
  // The number and the memory come along to the other view.
  const view = (next: boolean) => {
    if (next === scientific) return;
    const decimal = setBase(sci, 10);
    const { display, memory, error } = next ? std : { ...decimal, error: false };
    const keep = { display: error ? "0" : display, memory };
    if (next) setSci({ ...SCI, ...keep });
    else setStd({ ...INITIAL, ...keep });
    useSettings.getState().update({ calc: { scientific: next, grouping } });
  };
  const copy = () => navigator.clipboard.writeText(current.display).catch(() => {});
  const typed = (k: string) => {
    if (scientific && isDigit(k.toUpperCase(), sci.base)) return k.toUpperCase();
    return (
      (k === "Escape" ? CLEAR : undefined) ??
      (scientific ? SCIENTIFIC_KEYS : STANDARD_KEYS)[k] ??
      KEYS[k] ??
      (/^[0-9.+\-*/]$/.test(k) ? k : undefined)
    );
  };
  const paste = async () => {
    for (const ch of (await navigator.clipboard.readText().catch(() => "")).trim()) {
      const key = typed(ch);
      if (key) act(key);
    }
  };
  const decimal = sci.base === 10;
  const keys = (e: KeyboardEvent) => {
    const k = e.key.length === 1 ? e.key.toLowerCase() : e.key;
    if (e.ctrlKey && k === "c") return void copy();
    if (e.ctrlKey && k === "v") return void paste();
    if (scientific && !e.ctrlKey && /^F\d/.test(k)) {
      const base = BASES.find((b) => b[2] === k),
        angle = decimal && ANGLES.find((a) => a[2] === k),
        size = !decimal && SIZES.find((b) => b[2] === k);
      if (base) setSci(setBase(sci, base[1]));
      else if (angle) setSci({ ...sci, angle: angle[1] });
      else if (size) setSci(setBits(sci, size[1]));
      if (base || angle || size) return e.preventDefault();
    }
    const key = e.ctrlKey ? (scientific && k === "s" ? "Sta" : CTRL_KEYS[k]) : typed(k);
    if (key) {
      e.preventDefault();
      act(key);
    }
  };

  const button = (label: string) => {
    const digit = /^([0-9A-F.]|\+\/-|pi)$/.test(label);
    const key = (scientific ? SCIENTIFIC_LABELS : STANDARD_LABELS)[label] ?? label;
    // "C" clears in the row above and is a digit among the numbers.
    const kind =
      MEMORY.has(label) || (OPERATORS.has(label) && label !== "C") ? "red" : scientific && !digit && "purple";
    return (
      <button
        key={label}
        tabIndex={-1}
        className={cls(kind)}
        disabled={scientific && label !== "Sta" && isOff(sci, key)}
        onMouseDown={(e) => e.preventDefault()}
        onClick={() => act(key)}
      >
        {label}
      </button>
    );
  };
  const radios = <T,>(name: string, options: [string, T, string][], value: T, set: (v: T) => void) => (
    <fieldset>
      {options.map(([label, v]) => (
        <Check
          key={label}
          radio
          id={`calc-${name}-${label}-${win.id}`}
          label={label}
          checked={value === v}
          onChange={() => set(v)}
        />
      ))}
    </fieldset>
  );
  const clears = ["Backspace", "CE", "C"].map((label) => (
    <button
      key={label}
      tabIndex={-1}
      className="red"
      onMouseDown={(e) => e.preventDefault()}
      onClick={() => act(label === "Backspace" ? "back" : label === "C" ? CLEAR : label)}
    >
      {label}
    </button>
  ));
  const memory = <span className="calc-mem">{current.memory ? "M" : ""}</span>;
  const open = sci.stack.filter((p) => p === "(").length;

  const menus: Record<string, MenuItem[]> = {
    Edit: [
      { label: "Copy", hint: "Ctrl+C", onClick: copy },
      { label: "Paste", hint: "Ctrl+V", onClick: paste },
    ],
    View: [
      { label: "Standard", checked: !scientific && "radio", onClick: () => view(false) },
      { label: "Scientific", checked: scientific && "radio", onClick: () => view(true) },
      "-",
      {
        label: "Digit grouping",
        checked: grouping,
        onClick: () => useSettings.getState().update({ calc: { scientific, grouping: !grouping } }),
      },
    ],
    Help: [{ label: "About Calculator", onClick: () => aboutBox("Calculator", "calc") }],
  };
  return (
    <div className={cls("calc", scientific && "scientific")} ref={root} tabIndex={-1} onKeyDown={keys}>
      <MenuBar menus={menus} />
      <div className="calc-body">
        <input
          className="calc-display"
          aria-label="Display"
          readOnly
          tabIndex={-1}
          value={shown(current.display, GROUPS[scientific ? sci.base : 10], grouping, !scientific || decimal)}
        />
        {scientific ? (
          <>
            <div className="calc-modes">
              {radios("base", BASES, sci.base, (base) => setSci(setBase(sci, base)))}
              {decimal
                ? radios("angle", ANGLES, sci.angle, (angle) => setSci({ ...sci, angle }))
                : radios("size", SIZES, sci.bits, (bits) => setSci(setBits(sci, bits)))}
            </div>
            <div className="calc-top">
              <fieldset>
                <Check id={`calc-inv-${win.id}`} label="Inv" checked={sci.inv} onChange={() => act("Inv")} />
                <Check id={`calc-hyp-${win.id}`} label="Hyp" checked={sci.hyp} onChange={() => act("Hyp")} />
              </fieldset>
              <span className="calc-mem">{open ? `(=${open}` : ""}</span>
              {memory}
              {clears}
            </div>
            <div className="calc-keys">
              <div className="calc-grid">{STATISTICS.map(button)}</div>
              <div className="calc-grid">{FUNCTIONS.map(button)}</div>
              <div className="calc-grid">{NUMBERS.map(button)}</div>
            </div>
          </>
        ) : (
          <>
            <div className="calc-top">
              {memory}
              {clears}
            </div>
            <div className="calc-grid">{STANDARD.map(button)}</div>
          </>
        )}
      </div>
      {scientific && sci.data && (
        <StatisticsBox
          win={win}
          data={sci.data}
          change={(data) => setSci({ ...sci, data })}
          load={(n) => setSci({ ...sci, display: shown(String(n)).replace(/\.$/, ""), fresh: true, opened: false })}
          back={() => root.current?.focus()}
        />
      )}
    </div>
  );
}

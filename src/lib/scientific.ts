import { DIV_ZERO, INVALID, fmt } from "./calculator";

// XP Calculator (Scientific) as a pure state machine. Unlike Standard it honours operator precedence
// ("2 + 3 × 4" is 14), has parentheses, and does whole-number math in base 2, 8 and 16.
type Value = number | bigint; // bigint while the base isn't 10
export type Base = 2 | 8 | 10 | 16;
export type Angle = "deg" | "rad" | "grad";
export type Bits = 64 | 32 | 16 | 8;
type Pending = { a: Value; op: string } | "(";

export interface Sci {
  display: string;
  fresh: boolean; // the next digit starts a new number
  opened: boolean; // the last key was an operator: another one replaces it
  stack: Pending[];
  last: { op: string; b: Value } | null; // for repeated "="
  base: Base;
  angle: Angle;
  bits: Bits;
  inv: boolean;
  hyp: boolean;
  fe: boolean; // F-E: always show an exponent
  memory: number;
  data: number[] | null; // the Statistics Box, null while closed
  error: boolean;
}
export const SCI: Sci = {
  display: "0",
  fresh: true,
  opened: false,
  stack: [],
  last: null,
  base: 10,
  angle: "deg",
  bits: 64,
  inv: false,
  hyp: false,
  fe: false,
  memory: 0,
  data: null,
  error: false,
};

const RANK: Record<string, number> = {
  Or: 0,
  Xor: 0,
  And: 1,
  "+": 2,
  "-": 2,
  Lsh: 3,
  Rsh: 3,
  Mod: 3,
  "*": 3,
  "/": 3,
  pow: 4,
  root: 4,
};
const TURN = { deg: 360, rad: 2 * Math.PI, grad: 400 };
const PREFIX = { 2: "0b", 8: "0o", 16: "0x" };

class CalcError extends Error {}
const invalid = (): never => {
  throw new CalcError(INVALID);
};
const whole = (v: Value) => (typeof v === "bigint" ? v : BigInt(Math.trunc(v)));
/** The number on the display. */
export const value = (s: Pick<Sci, "display" | "base">): Value =>
  s.base === 10 ? parseFloat(s.display) : BigInt(PREFIX[s.base] + s.display);
function text(s: Sci, v: Value) {
  if (s.base !== 10) return BigInt.asUintN(s.bits, whole(v)).toString(s.base).toUpperCase();
  const n = Number(v);
  if (Number.isNaN(n)) invalid();
  if (!Number.isFinite(n)) throw new CalcError(`Error: ${n < 0 ? "Negative" : "Positive"} Infinity.`);
  return s.fe ? parseFloat(n.toPrecision(15)).toExponential() : fmt(n);
}

function apply(s: Sci, x: Value, op: string, y: Value): Value {
  const integers = s.base !== 10;
  if ((op === "/" || op === "Mod") && Number(y) === 0) throw new CalcError(DIV_ZERO);
  if (["And", "Or", "Xor", "Lsh", "Rsh"].includes(op) || integers) {
    const a = whole(x),
      b = whole(y);
    // Shifting by a huge amount would only make the browser build a huge number: everything falls off the end anyway.
    const by = b < 0n || b > 1000n ? invalid : () => b;
    const r = {
      And: () => a & b,
      Or: () => a | b,
      Xor: () => a ^ b,
      Lsh: () => a << by(),
      Rsh: () => a >> by(),
      "+": () => a + b,
      "-": () => a - b,
      "*": () => a * b,
      "/": () => a / b,
      Mod: () => a % b,
      pow: () => BigInt.asUintN(s.bits, power(a, b, s.bits)),
      root: () => BigInt(Math.floor(Number(a) ** (1 / Number(b)) + 1e-9)),
    }[op]!();
    return integers ? BigInt.asUintN(s.bits, r) : Number(r);
  }
  const a = Number(x),
    b = Number(y);
  if (op === "root") {
    if (b === 0) throw new CalcError(DIV_ZERO);
    return a < 0 && b % 2 ? -((-a) ** (1 / b)) : a ** (1 / b);
  }
  return op === "+"
    ? a + b
    : op === "-"
      ? a - b
      : op === "*"
        ? a * b
        : op === "/"
          ? a / b
          : op === "Mod"
            ? a % b
            : a ** b;
}
/** Square and multiply, dropping what doesn't fit, so big exponents stay cheap. */
function power(a: bigint, b: bigint, bits: number) {
  let r = 1n;
  for (; b > 0n; b >>= 1n) {
    if (b & 1n) r = BigInt.asUintN(bits, r * a);
    a = BigInt.asUintN(bits, a * a);
  }
  return r;
}

/** Works off the operators on the stack that bind at least as tightly as `rank`, back to the last "(". */
function settle(s: Sci, stack: Pending[], v: Value, rank = 0) {
  for (;;) {
    const top = stack.at(-1);
    if (!top || top === "(" || RANK[top.op]! < rank) return v;
    stack.pop();
    v = apply(s, top.a, top.op, v);
  }
}

function factorial(n: number) {
  if (n < 0 && Number.isInteger(n)) invalid();
  if (n > 170) return Infinity;
  if (Number.isInteger(n)) {
    let r = 1;
    for (let i = 2; i <= n; i++) r *= i;
    return r;
  }
  return gamma(n + 1);
}
/** Lanczos' approximation. */
function gamma(x: number): number {
  if (x < 0.5) return Math.PI / (Math.sin(Math.PI * x) * gamma(1 - x));
  const c = [
    676.5203681218851, -1259.1392167224028, 771.3234287776531, -176.6150291621406, 12.507343278686905,
    -0.13857109526572012, 9.984369578019572e-6, 1.5056327351493116e-7,
  ];
  x -= 1;
  const sum = c.reduce((acc, k, i) => acc + k / (x + i + 1), 0.9999999999998099),
    t = x + 7.5;
  return Math.sqrt(2 * Math.PI) * t ** (x + 0.5) * Math.exp(-t) * sum;
}

function trig(s: Sci, f: "sin" | "cos" | "tan", x: number) {
  if (s.hyp) return s.inv ? Math[`a${f}h`](x) : Math[`${f}h`](x);
  const unit = (2 * Math.PI) / TURN[s.angle];
  if (s.inv) return Math[`a${f}`](x) / unit;
  const clean = (r: number) => (Math.abs(r) < 1e-15 ? 0 : r); // sin 180° is 0, not 1.2e-16
  if (f === "tan" && !clean(Math.cos(x * unit))) invalid();
  return clean(Math[f](x * unit));
}
/** Degrees to degrees.minutes-seconds ("1.5" is 1°30', shown as 1.3) and back. */
function dms(x: number, back: boolean) {
  const [big, small] = back ? [100, 60] : [60, 100];
  const sign = Math.sign(x),
    a = Math.abs(x) + 1e-12;
  const d = Math.floor(a),
    m = Math.floor((a - d) * big),
    sec = Math.max(0, ((a - d) * big - m) * big - 1e-8);
  return sign * (d + m / small + sec / small ** 2);
}

/** The keys that change the number on the display on their own. */
function unary(s: Sci, key: string): Value | undefined {
  const v = value(s),
    x = Number(v),
    { inv } = s;
  switch (key) {
    case "sin":
    case "cos":
    case "tan":
      return trig(s, key, x);
    case "ln":
      return inv ? Math.exp(x) : x > 0 ? Math.log(x) : invalid();
    case "log":
      return inv ? 10 ** x : x > 0 ? Math.log10(x) : invalid();
    case "x^2":
      return inv ? (x < 0 ? invalid() : Math.sqrt(x)) : typeof v === "bigint" ? v * v : x * x;
    case "x^3":
      return inv ? Math.cbrt(x) : typeof v === "bigint" ? v ** 3n : x ** 3;
    case "n!":
      return factorial(x);
    case "1/x":
      if (x === 0) throw new CalcError(DIV_ZERO);
      return 1 / x;
    case "Int":
      return inv ? x - Math.trunc(x) : Math.trunc(x);
    case "dms":
      return dms(x, inv);
    case "pi":
      return inv ? 2 * Math.PI : Math.PI;
    case "Not":
      return typeof v === "bigint" ? ~v : Number(~whole(v));
  }
}

/** Ave, Sum and s of the Statistics Box; with Inv of the squares (Ave, Sum) or over n (s). */
function statistic(s: Sci, key: string) {
  const list = s.data!,
    n = list.length;
  const sum = (of: (x: number) => number) => list.reduce((acc, x) => acc + of(x), 0);
  const total = sum(s.inv ? (x) => x * x : (x) => x);
  if (key === "Sum") return total;
  if (!n) invalid();
  if (key === "Ave") return total / n;
  const mean = sum((x) => x) / n,
    over = s.inv ? n : n - 1;
  return over ? Math.sqrt(sum((x) => (x - mean) ** 2) / over) : 0;
}

const digitsOf = (base: Base) => "0123456789ABCDEF".slice(0, base);
export const isDigit = (key: string, base: Base) => key.length === 1 && digitsOf(base).includes(key);
/** Keys that mean nothing for whole numbers in base 2, 8 or 16. */
const DECIMAL_ONLY = new Set([".", "F-E", "dms", "Exp", "sin", "cos", "tan", "pi"]);
const STATS = new Set(["Ave", "Sum", "s", "Dat"]);
/** Whether a key is grayed. */
export const isOff = (s: Sci, key: string) =>
  STATS.has(key) ? !s.data : /^[0-9A-F]$/.test(key) ? !isDigit(key, s.base) : s.base !== 10 && DECIMAL_ONLY.has(key);

export function setBase(s: Sci, base: Base): Sci {
  const convert = (v: Value) => (base === 10 ? Number(v) : BigInt.asUintN(s.bits, whole(v)));
  const next = { ...s, base, stack: s.stack.map((p) => (p === "(" ? p : { ...p, a: convert(p.a) })), last: null };
  if (s.error) return { ...next, display: "0", fresh: true, error: false, stack: [] };
  return { ...next, display: text(next, value(s)), fresh: true };
}
export function setBits(s: Sci, bits: Bits): Sci {
  const next = { ...s, bits };
  return s.base === 10 || s.error ? next : { ...next, display: text(next, value(s)), fresh: true };
}
/** Hex numbers read in fours, octal ones in threes, decimal ones with commas. */
export const GROUPS: Record<Base, [size: number, separator: string]> = {
  2: [4, " "],
  8: [3, " "],
  10: [3, ","],
  16: [4, " "],
};

export function pressSci(s: Sci, key: string): Sci {
  if (s.error) {
    if (!isDigit(key, s.base) && key !== "." && key !== "clear" && key !== "CE") return s;
    s = clear(s);
  }
  if (isOff(s, key)) return s;
  try {
    return step(s, key);
  } catch (e) {
    if (e instanceof CalcError) return { ...clear(s), display: e.message, error: true };
    throw e;
  }
}
const clear = (s: Sci): Sci => ({
  ...s,
  display: "0",
  fresh: true,
  opened: false,
  stack: [],
  last: null,
  error: false,
  inv: false,
  hyp: false,
});

function step(s: Sci, key: string): Sci {
  // A result replaces the number on the display, and uses up Inv and Hyp.
  const show = (v: Value, extra: Partial<Sci> = {}): Sci => ({
    ...s,
    display: text(s, v),
    fresh: true,
    opened: false,
    inv: false,
    hyp: false,
    ...extra,
  });
  const typed = (display: string): Sci => ({ ...s, display, fresh: false, opened: false });
  const exponent = !s.fresh && s.base === 10 && /^(.*e[+-])(\d+)$/.exec(s.display);

  if (isDigit(key, s.base)) {
    if (exponent)
      return exponent[2]!.length < 3 || exponent[2] === "0"
        ? typed(exponent[1]! + (exponent[2] === "0" ? key : exponent[2]! + key))
        : s;
    const next = s.fresh || s.display === "0" ? key : s.display + key;
    if (s.base === 10 ? next.replace(/[-.]/g, "").length > 32 : BigInt(PREFIX[s.base] + next) >> BigInt(s.bits))
      return s;
    return typed(next);
  }
  if (key in RANK) {
    const op = s.inv && key === "pow" ? "root" : s.inv && key === "Lsh" ? "Rsh" : key;
    const top = s.stack.at(-1);
    if (s.opened && top && top !== "(") return { ...s, stack: [...s.stack.slice(0, -1), { ...top, op }], inv: false };
    const stack = [...s.stack],
      v = settle(s, stack, value(s), RANK[op]);
    return show(v, { stack: [...stack, { a: v, op }], opened: true });
  }
  switch (key) {
    case ".":
      return typed(s.fresh ? "0." : /[.e]/.test(s.display) ? s.display : s.display + ".");
    case "back": {
      if (s.fresh) return s;
      if (exponent && exponent[2] === "0") return typed(s.display.replace(/\.?e.*/, ""));
      if (exponent && exponent[2]!.length === 1) return typed(exponent[1] + "0");
      const d = s.display.slice(0, -1);
      return typed(d === "" || d === "-" ? "0" : d);
    }
    case "Exp":
      return s.fresh || exponent ? s : typed(`${s.display.includes(".") ? s.display : s.display + "."}e+0`);
    case "neg": {
      if (exponent) return typed(s.display.replace(/e[+-]/, (e) => (e === "e+" ? "e-" : "e+")));
      if (s.base !== 10) return { ...s, display: text(s, -value(s)) };
      return value(s) === 0 ? s : { ...s, display: s.display.startsWith("-") ? s.display.slice(1) : "-" + s.display };
    }
    case "CE":
      return { ...s, display: "0", fresh: true };
    case "clear": // not "C", which is a digit here
      return clear(s);
    case "Inv":
      return { ...s, inv: !s.inv };
    case "Hyp":
      return { ...s, hyp: !s.hyp };
    case "F-E": {
      const next = { ...s, fe: !s.fe };
      return { ...next, display: text(next, value(s)), fresh: true };
    }
    case "(":
      return { ...s, stack: [...s.stack, "("], fresh: true, opened: false, display: s.opened ? "0" : s.display };
    case ")": {
      if (!s.stack.includes("(")) return s;
      const stack = [...s.stack],
        v = settle(s, stack, value(s));
      stack.pop();
      return show(v, { stack });
    }
    case "=": {
      const stack = [...s.stack],
        top = stack.filter((p) => p !== "(").at(-1);
      let v = value(s);
      if (!top) return show(s.last ? apply(s, v, s.last.op, s.last.b) : v, { stack: [] });
      const last = { op: top.op, b: v };
      while (stack.length) {
        v = settle(s, stack, v);
        stack.pop(); // an open "(" closes by itself
      }
      return show(v, { stack, last });
    }
    case "MC":
      return { ...s, memory: 0, fresh: true };
    case "MR":
      return show(s.memory);
    case "MS":
      return { ...s, memory: Number(value(s)), fresh: true };
    case "M+":
      return { ...s, memory: s.memory + Number(value(s)), fresh: true };
    case "Dat":
      return { ...s, data: [...s.data!, Number(value(s))], fresh: true };
    case "Ave":
    case "Sum":
    case "s":
      return show(statistic(s, key));
  }
  const v = unary(s, key);
  return v === undefined ? s : show(v);
}

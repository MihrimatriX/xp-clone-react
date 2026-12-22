import { expect, test } from "bun:test";
import { SCI, pressSci, setBase, setBits, type Sci } from "./scientific";

const run = (keys: string, from: Sci = SCI) => keys.split(" ").reduce(pressSci, from);
const near = (keys: string, n: number, from?: Sci) => expect(parseFloat(run(keys, from).display)).toBeCloseTo(n, 9);

test("honours precedence and parentheses, unlike Standard", () => {
  expect(run("2 + 3 * 4 =").display).toBe("14");
  expect(run("2 * 3 + 4 =").display).toBe("10");
  expect(run("( 2 + 3 ) * 4 =").display).toBe("20");
  expect(run("2 * ( 3 + 4 =").display).toBe("14"); // = closes what is open
  expect(run("2 pow 1 0 =").display).toBe("1024");
  expect(run("2 + * 3 =").display).toBe("6");
  expect(run("2 + 3 = =").display).toBe("8");
  expect(run(") 5").display).toBe("5");
  expect(run("2 + 3 clear =").display).toBe("0");
});

test("angles follow Degrees, Radians and Grads", () => {
  expect(run("3 0 sin").display).toBe("0.5");
  expect(run("1 8 0 sin").display).toBe("0");
  expect(run("1 0 0 sin", { ...SCI, angle: "grad" }).display).toBe("1");
  near("1 sin", Math.sin(1), { ...SCI, angle: "rad" });
  expect(run("9 0 tan").display).toBe("Invalid input for function.");
  expect(run("Inv 1 tan").display).toBe("45");
  near("Hyp 1 sin", Math.sinh(1));
});

test("Inv turns a function around once", () => {
  expect(run("8 1 Inv x^2").display).toBe("9");
  expect(run("2 Inv log").display).toBe("100");
  expect(run("2 7 Inv pow 3 =").display).toBe("3");
  expect(run("2 7 Inv pow 3 =").inv).toBe(false);
});

test("factorials, also between whole numbers", () => {
  expect(run("5 n!").display).toBe("120");
  near("0 . 5 n!", Math.sqrt(Math.PI) / 2);
  expect(run("5 neg n!").display).toBe("Invalid input for function.");
  expect(run("1 7 1 n!").display).toBe("Error: Positive Infinity.");
});

test("degrees, minutes and seconds", () => {
  near("1 . 5 dms", 1.3);
  near("1 . 3 Inv dms", 1.5);
  near("2 dms", 2);
});

test("exponents are typed with Exp", () => {
  expect(run("1 . 5 Exp 1 2").display).toBe("1.5e+12");
  expect(run("2 Exp 3 neg =").display).toBe("0.002");
  expect(run("1 5 0 0 F-E").display).toBe("1.5e+3");
});

test("bases convert the display and compute in whole numbers", () => {
  const hex = setBase(run("2 5 5"), 16);
  expect(hex.display).toBe("FF");
  expect(setBase(hex, 2).display).toBe("11111111");
  expect(run("+ 1 =", hex).display).toBe("100");
  expect(run("C clear", hex).display).toBe("0"); // the digit C, then the C button
  expect(run("7 / 2 =", setBase(SCI, 8)).display).toBe("3");
  expect(run("8 . sin", setBase(SCI, 8)).display).toBe("0"); // grayed keys do nothing
  const byte = setBits(setBase(SCI, 16), 8);
  expect(run("0 Not", byte).display).toBe("FF");
  expect(run("F F F", byte).display).toBe("FF");
  expect(run("1 neg", byte).display).toBe("FF");
  expect(run("F F + 2 =", byte).display).toBe("1");
});

test("logic and shifts, also in decimal", () => {
  expect(run("1 2 And 1 0 =").display).toBe("8");
  expect(run("1 2 Xor 1 0 =").display).toBe("6");
  expect(run("1 Lsh 8 =").display).toBe("256");
  expect(run("2 5 6 Inv Lsh 4 =").display).toBe("16");
  expect(run("1 Lsh 9 9 9 9 9 =").error).toBe(true);
  expect(run("1 7 Mod 5 =").display).toBe("2");
});

test("statistics need the Statistics Box", () => {
  expect(run("4 Dat").data).toBeNull();
  const s = run("2 Dat 4 Dat 9 Dat", { ...SCI, data: [] });
  expect(run("Ave", s).display).toBe("5");
  expect(run("Sum", s).display).toBe("15");
  expect(run("s", s).display).toBe(String(parseFloat(Math.sqrt(13).toPrecision(15))));
  expect(run("Inv Sum", s).display).toBe("101");
});

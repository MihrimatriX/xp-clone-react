import { expect, test } from "bun:test";
import { bounds, constrain, fromHsl, polygon, shape, spans, toHsl, type Tool } from "./paint";

/** A canvas that only knows fillRect, read back as ASCII: "#" black, "o" red, "." untouched. */
function canvas(w: number, h: number, paint: (g: CanvasRenderingContext2D) => void) {
  const rows = Array.from({ length: h }, () => Array<string>(w).fill("."));
  const g = {
    fillStyle: "",
    fillRect(x: number, y: number, cw: number, ch: number) {
      for (let i = y; i < y + ch; i++) for (let j = x; j < x + cw; j++) if (rows[i]?.[j]) rows[i]![j] = this.fillStyle;
    },
  };
  paint(g as unknown as CanvasRenderingContext2D);
  return rows.map((r) => r.join(""));
}
const drawn = (tool: Tool, fill: number, size = 1, [x1, y1] = [5, 3]) =>
  canvas(7, 5, (g) => shape(g, tool, 1, 1, x1!, y1!, "#", "o", fill, size));

test("rectangles: outline, outline with filling, filling only", () => {
  expect(drawn("rect", 0)).toEqual([".......", ".#####.", ".#...#.", ".#####.", "......."]);
  expect(drawn("rect", 1)).toEqual([".......", ".#####.", ".#ooo#.", ".#####.", "......."]);
  expect(drawn("rect", 2)).toEqual([".......", ".#####.", ".#####.", ".#####.", "......."]);
  // Dragging up and to the left draws the same thing.
  expect(canvas(7, 5, (g) => shape(g, "rect", 5, 3, 1, 1, "#", "o", 0, 1))).toEqual(drawn("rect", 0));
});

test("ellipses are symmetric and stay inside their box", () => {
  const rows = canvas(12, 10, (g) => shape(g, "ellipse", 1, 1, 10, 8, "#", "o", 1, 1));
  expect(rows).toEqual(rows.toReversed());
  expect(rows.map((r) => [...r].reverse().join(""))).toEqual(rows);
  expect(rows[0]).toBe("............");
  expect(rows[1]).toMatch(/^\.{3,}#+\.{3,}$/); // flat top, corners cut
  expect(rows[4]).toBe(".#oooooooo#.");
});

test("polygons fill inside their edges, also when they cross", () => {
  expect(
    canvas(5, 5, (g) =>
      polygon(
        g,
        [
          [0, 0],
          [4, 0],
          [4, 4],
          [0, 4],
        ],
        "#",
        "o",
        1,
        1,
      ),
    ),
  ).toEqual(["#####", "#ooo#", "#ooo#", "#ooo#", "#####"]);
  const bowTie = [
    [0, 0],
    [10, 10],
    [10, 0],
    [0, 10],
  ] as const;
  expect(spans(bowTie, 2)).toEqual([
    [0, 2],
    [8, 10],
  ]);
  expect(bounds(bowTie)).toEqual({ x: 0, y: 0, w: 11, h: 11 });
});

test("Shift keeps shapes square and lines at 45 degrees", () => {
  expect(constrain("rect", 10, 10, 30, 15)).toEqual([30, 30]);
  expect(constrain("ellipse", 10, 10, 4, 12)).toEqual([4, 16]);
  expect(constrain("line", 0, 0, 40, 5)).toEqual([40, 0]);
  expect(constrain("line", 0, 0, 5, -40)).toEqual([0, -40]);
  expect(constrain("line", 0, 0, 30, 25)).toEqual([30, 30]);
});

test("colors use the 0-240 scale of the Color dialog and survive the trip", () => {
  expect(toHsl("#ff0000")).toEqual([0, 240, 120]);
  expect(toHsl("#ffffff")).toEqual([160, 0, 240]);
  expect(toHsl("#000080")).toEqual([160, 240, 60]);
  for (const c of ["#ff0000", "#00ff00", "#0000ff", "#808080", "#ffff00", "#000000"])
    expect(fromHsl(...toHsl(c))).toBe(c);
});

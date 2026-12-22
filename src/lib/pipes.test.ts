import { expect, test } from "bun:test";
import { add, type V3 } from "./gl";
import { pipeWall, plumbing } from "./pipes";

const SIZE: V3 = [7, 5, 6];

test("pipes stay in the grid, never share a cell and turn only at right angles", () => {
  for (let round = 0; round < 30; round++) {
    const grid = plumbing(SIZE),
      seen = new Set<string>();
    const visit = (p: V3) => {
      p.forEach((v, i) => expect(v >= 0 && v < SIZE[i]!).toBe(true));
      expect(seen.has(p.join())).toBe(false);
      seen.add(p.join());
    };
    for (let pipe = grid.start(); pipe; pipe = grid.start()) {
      visit(pipe.cell);
      for (let going = true; going;) {
        going = grid.advance(pipe);
        visit(pipe.cell);
        const turn = pipe.from[0] * pipe.to[0] + pipe.from[1] * pipe.to[1] + pipe.from[2] * pipe.to[2];
        if (going) expect([0, 1]).toContain(turn);
      }
    }
    expect(grid.used()).toBe(seen.size);
  }
});

test("a bend joins the straight parts before and after it, at the pipe's own thickness", () => {
  const cell: V3 = [2, 2, 2],
    from: V3 = [1, 0, 0],
    to: V3 = [0, 1, 0];
  for (const bend of [0.2, 0.5]) {
    const wall = pipeWall({ cell, from, to, straight: 0 }, 0.17, bend);
    const middle = (t: number) => add(wall(t, 0), add(wall(t, 0.5), wall(t, 0), -1), 0.5);
    expect(middle(0)).toEqual([1.5, 2, 2]);
    expect(middle(1).map((v) => +v.toFixed(9))).toEqual([2, 2.5, 2]);
    for (let t = 0; t < 1; t += 0.01) {
      expect(Math.hypot(...add(middle(t + 0.01), middle(t), -1))).toBeLessThan(0.011);
      expect(Math.hypot(...add(wall(t, 0.3), middle(t), -1))).toBeCloseTo(0.17, 9);
    }
  }
});

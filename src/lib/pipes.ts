// How 3D Pipes finds its way: each pipe grows from cell to cell through a grid, and no cell is used twice.
import { add, cross, type V3 } from "./gl";

export interface Pipe {
  cell: V3;
  from: V3; // the direction it came in by
  to: V3; // and the one it leaves by
  straight: number; // how much it likes to keep going, 0 to 1
}
const WAYS: V3[] = [
  [1, 0, 0],
  [-1, 0, 0],
  [0, 1, 0],
  [0, -1, 0],
  [0, 0, 1],
  [0, 0, -1],
];
const pick = <T>(list: T[]) => list[Math.floor(Math.random() * list.length)]!;

export function plumbing(size: V3) {
  const taken = new Set<string>();
  const free = (p: V3) => p.every((v, i) => v >= 0 && v < size[i]!) && !taken.has(p.join());
  const ways = (p: V3) => WAYS.filter((d) => free(add(p, d)));
  return {
    used: () => taken.size,
    /** A new pipe somewhere free, or null when no such place turns up. */
    start(): Pipe | null {
      for (let tries = 0; tries < 50; tries++) {
        const cell = size.map((n) => Math.floor(Math.random() * n)) as V3;
        const ahead = ways(cell);
        if (!free(cell) || !ahead.length) continue;
        const to = pick(ahead);
        taken.add(cell.join()).add(add(cell, to).join());
        return { cell, from: to, to, straight: 0.5 + Math.random() * 0.4 };
      }
      return null;
    },
    /** Takes a pipe on into its next cell; false when it is stuck there. */
    advance(pipe: Pipe) {
      pipe.cell = add(pipe.cell, pipe.to);
      pipe.from = pipe.to;
      const ahead = ways(pipe.cell);
      if (!ahead.length) return false;
      const on = ahead.find((d) => d === pipe.from),
        turns = ahead.filter((d) => d !== on);
      pipe.to = on && (!turns.length || Math.random() < pipe.straight) ? on : pick(turns);
      taken.add(add(pipe.cell, pipe.to).join());
      return true;
    },
  };
}

/**
 * The surface of a pipe on its way through its cell, from `t` 0 where it comes in to 1 where it leaves.
 * A turn is a quarter circle of radius `bend`, or a sharp corner when that is 0.
 */
export function pipeWall({ cell, from, to }: Pipe, radius: number, bend: number) {
  const turning = from !== to;
  const reach = turning ? bend : 0;
  const side: V3 = turning ? add([0, 0, 0], to, -1) : [from[1], from[2], from[0]];
  const up = cross(from, turning ? to : side);
  const middle = (t: number): [V3, V3] => {
    if (t <= 0.5 - reach) return [add(cell, from, t - 0.5), side];
    if (t >= 0.5 + reach) return [add(cell, to, t - 0.5), turning ? from : side];
    const angle = (((t - 0.5) / reach + 1) * Math.PI) / 4;
    const out = add(add([0, 0, 0], from, Math.sin(angle)), to, -Math.cos(angle));
    return [add(add(add(cell, from, -reach), to, reach), out, reach), out];
  };
  return (t: number, round: number): V3 => {
    const [centre, out] = middle(t),
      a = round * Math.PI * 2;
    return add(add(centre, out, radius * Math.cos(a)), up, radius * Math.sin(a));
  };
}

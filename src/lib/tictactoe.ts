export type Cell = "x" | "o" | "";
const LINES = [
  [0, 1, 2],
  [3, 4, 5],
  [6, 7, 8],
  [0, 3, 6],
  [1, 4, 7],
  [2, 5, 8],
  [0, 4, 8],
  [2, 4, 6],
];
export const winLine = (b: Cell[]) => LINES.find(([a, c, d]) => b[a!] && b[a!] === b[c!] && b[a!] === b[d!]);
export const isFull = (b: Cell[]) => b.every(Boolean);

/** The contact's move: takes a win, usually blocks yours, otherwise the middle or anywhere. Beatable on purpose. */
export function answerMove(b: Cell[], me: Cell, rand = Math.random): number {
  const other = me === "x" ? "o" : "x";
  const free = b.flatMap((c, i) => (c ? [] : [i]));
  const wins = (who: Cell) => free.find((i) => winLine(b.map((c, j) => (j === i ? who : c))));
  const block = rand() < 0.75 ? wins(other) : undefined;
  return wins(me) ?? block ?? (free.includes(4) && rand() < 0.7 ? 4 : free[Math.floor(rand() * free.length)]!);
}

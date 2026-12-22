import { expect, test } from "bun:test";
import {
  autoStep,
  canDrop,
  canRecycle,
  deal,
  drawCards,
  isWon,
  move,
  pickUp,
  timeBonus,
  toFoundation,
  vegasScore,
  type Card,
  type Game,
} from "./solitaire";

const c = (rank: number, suit: Card["suit"], up = true): Card => ({ rank, suit, up });
const empty = (): Game => ({
  stock: [],
  waste: [],
  foundations: [[], [], [], []],
  tableau: [[], [], [], [], [], [], []],
  draw: 1,
  score: 0,
  passes: 0,
});

test("a deal has 52 distinct cards, 1..7 per column with only the last face up", () => {
  const g = deal(42);
  const all = [...g.stock, ...g.tableau.flat()];
  expect(all).toHaveLength(52);
  expect(new Set(all.map((x) => `${x.suit}-${x.rank}`)).size).toBe(52);
  g.tableau.forEach((col, i) => {
    expect(col).toHaveLength(i + 1);
    expect(col.map((x) => x.up)).toEqual(col.map((_, k) => k === i));
  });
  expect(g.stock).toHaveLength(24);
  expect(deal(42)).toEqual(g); // same game number, same layout
  expect(deal(43)).not.toEqual(g);
});

test("drawing turns cards over and recycling costs points", () => {
  let g: Game = { ...deal(1), score: 150 };
  for (let i = 0; i < 24; i++) g = drawCards(g)!;
  expect(g.stock).toHaveLength(0);
  expect(g.waste.every((x) => x.up)).toBe(true);
  g = drawCards(g)!;
  expect(g.stock).toHaveLength(24);
  expect(g.score).toBe(50);
  const three = drawCards(deal(1, 3))!;
  expect(three.waste).toHaveLength(3);
});

test("tableau takes alternating colors one rank lower; empty columns take kings", () => {
  const g = empty();
  g.tableau[0] = [c(8, 0)]; // 8♣
  expect(canDrop(g, [c(7, 2)], { kind: "tableau", i: 0 })).toBe(true); // 7♥
  expect(canDrop(g, [c(7, 3)], { kind: "tableau", i: 0 })).toBe(false); // 7♠
  expect(canDrop(g, [c(6, 2)], { kind: "tableau", i: 0 })).toBe(false);
  expect(canDrop(g, [c(13, 1)], { kind: "tableau", i: 1 })).toBe(true);
  expect(canDrop(g, [c(12, 1)], { kind: "tableau", i: 1 })).toBe(false);
});

test("foundations build up by suit from the ace, one card at a time", () => {
  const g = empty();
  expect(canDrop(g, [c(1, 2)], { kind: "foundation", i: 0 })).toBe(true);
  expect(canDrop(g, [c(2, 2)], { kind: "foundation", i: 0 })).toBe(false);
  g.foundations[0] = [c(1, 2)];
  expect(canDrop(g, [c(2, 2)], { kind: "foundation", i: 0 })).toBe(true);
  expect(canDrop(g, [c(2, 1)], { kind: "foundation", i: 0 })).toBe(false);
  expect(canDrop(g, [c(2, 2), c(1, 3)], { kind: "foundation", i: 0 })).toBe(false);
});

test("moving a run uncovers and scores the card beneath", () => {
  const g = empty();
  g.tableau[0] = [c(3, 0, false), c(9, 1), c(8, 3)]; // hidden, 9♦, 8♠
  g.tableau[1] = [c(10, 3)]; // 10♠
  expect(pickUp(g, { kind: "tableau", i: 0 }, 0)).toBeNull(); // face-down card
  const n = move(g, { kind: "tableau", i: 0 }, 1, { kind: "tableau", i: 1 })!;
  expect(n.tableau[1]!.map((x) => x.rank)).toEqual([10, 9, 8]);
  expect(n.tableau[0]).toEqual([c(3, 0, true)]);
  expect(n.score).toBe(5);
  expect(g.tableau[0]).toHaveLength(3); // the old state is untouched, so undo can keep it
});

test("scoring follows Windows' standard rules", () => {
  const g = empty();
  g.waste = [c(1, 0)];
  g.tableau[0] = [c(2, 2)];
  const a = toFoundation(g, { kind: "waste" }, 0)!;
  expect(a.score).toBe(10);
  const b = move({ ...a, score: 40 }, { kind: "foundation", i: 0 }, 0, { kind: "tableau", i: 0 })!;
  expect(b.score).toBe(25); // back down from a foundation: -15
  const h = empty();
  h.foundations[0] = [c(1, 0), c(2, 0)];
  h.tableau[0] = [c(3, 1)];
  expect(move(h, { kind: "foundation", i: 0 }, 1, { kind: "tableau", i: 0 })!.score).toBe(0); // -15 floors at 0
  expect(timeBonus(20)).toBe(0);
  expect(timeBonus(100)).toBe(7000);
});

test("sending cards home one step at a time plays a revealed game to a win", () => {
  let g = empty();
  // Each column holds one suit, king at the bottom: everything face up, nothing in the stock.
  g.tableau = [0, 1, 2, 3].map((s) => Array.from({ length: 13 }, (_, k) => c(13 - k, s as Card["suit"])));
  g.tableau.push([], [], []);
  expect(vegasScore(g)).toBe(-52);
  for (let n = autoStep(g); n; n = autoStep(g)) g = n;
  expect(isWon(g)).toBe(true);
  expect(g.score).toBe(520);
  expect(vegasScore(g)).toBe(208);
});

test("Vegas rules limit how often the deck goes around", () => {
  const g = empty();
  expect(canRecycle(g, true)).toBe(false); // Draw One: a single pass
  expect(canRecycle(g, false)).toBe(true);
  expect(canRecycle({ ...g, draw: 3, passes: 1 }, true)).toBe(true);
  expect(canRecycle({ ...g, draw: 3, passes: 2 }, true)).toBe(false);
});

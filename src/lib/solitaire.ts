// Klondike rules and Windows-style standard scoring, free of React so `bun test` can play whole games.

export type Suit = 0 | 1 | 2 | 3; // clubs, diamonds, hearts, spades
export interface Card {
  suit: Suit;
  rank: number; // 1 = ace … 13 = king
  up: boolean;
}
export type Pile =
  { kind: "stock" } | { kind: "waste" } | { kind: "foundation"; i: number } | { kind: "tableau"; i: number };
export interface Game {
  stock: Card[];
  waste: Card[];
  foundations: Card[][]; // 4
  tableau: Card[][]; // 7
  draw: 1 | 3;
  score: number;
  passes: number; // times the waste went back to the stock
}

export const SUITS = ["♣", "♦", "♥", "♠"] as const;
export const RANKS = ["", "A", "2", "3", "4", "5", "6", "7", "8", "9", "10", "J", "Q", "K"] as const;
export const isRed = (c: Pick<Card, "suit">) => c.suit === 1 || c.suit === 2;

/** Small seeded PRNG, so a game number always deals the same layout. */
export function rng(seed: number) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export function deal(seed: number, draw: 1 | 3 = 1): Game {
  const deck: Card[] = [];
  for (let suit = 0; suit < 4; suit++)
    for (let rank = 1; rank <= 13; rank++) deck.push({ suit: suit as Suit, rank, up: false });
  const r = rng(seed);
  for (let i = deck.length - 1; i > 0; i--) {
    const j = Math.floor(r() * (i + 1));
    [deck[i], deck[j]] = [deck[j]!, deck[i]!];
  }
  // Column i gets i + 1 cards, the last one face up.
  const tableau = Array.from({ length: 7 }, (_, i) => deck.splice(0, i + 1).map((c, k) => ({ ...c, up: k === i })));
  return { stock: deck, waste: [], foundations: [[], [], [], []], tableau, draw, score: 0, passes: 0 };
}

export const cardsOf = (g: Game, p: Pile): Card[] =>
  p.kind === "stock"
    ? g.stock
    : p.kind === "waste"
      ? g.waste
      : p.kind === "foundation"
        ? g.foundations[p.i]!
        : g.tableau[p.i]!;

const clone = (g: Game): Game => ({
  ...g,
  stock: [...g.stock],
  waste: [...g.waste],
  foundations: g.foundations.map((f) => [...f]),
  tableau: g.tableau.map((t) => [...t]),
});
const addScore = (g: Game, n: number) => {
  g.score = Math.max(0, g.score + n);
};

/** Click on the stock: turn over one or three cards, or put the waste back when the stock is empty. */
export function drawCards(g: Game): Game | null {
  if (!g.stock.length && !g.waste.length) return null;
  const n = clone(g);
  if (!n.stock.length) {
    n.stock = n.waste.reverse().map((c) => ({ ...c, up: false }));
    n.waste = [];
    n.passes++;
    // Draw One costs 100 a pass; Draw Three allows three free passes, then 20 each.
    if (n.draw === 1) addScore(n, -100);
    else if (n.passes > 3) addScore(n, -20);
    return n;
  }
  const take = n.stock.splice(-n.draw).reverse();
  n.waste.push(...take.map((c) => ({ ...c, up: true })));
  return n;
}

/** Whether `cards` (a run, first card lowest in the pile) may go onto pile `to`. */
export function canDrop(g: Game, cards: Card[], to: Pile): boolean {
  const first = cards[0];
  if (!first) return false;
  const top = cardsOf(g, to).at(-1);
  if (to.kind === "foundation")
    return cards.length === 1 && (top ? top.suit === first.suit && top.rank === first.rank - 1 : first.rank === 1);
  if (to.kind === "tableau")
    return top ? top.up && isRed(top) !== isRed(first) && top.rank === first.rank + 1 : first.rank === 13;
  return false;
}

/** Which cards a press on `index` of pile `from` would pick up, or null when they can't move together. */
export function pickUp(g: Game, from: Pile, index: number): Card[] | null {
  const pile = cardsOf(g, from);
  if (from.kind === "stock" || index < 0 || index >= pile.length) return null;
  // Only the top card leaves the waste or a foundation; a tableau run must be face up and alternate down.
  if (from.kind !== "tableau" && index !== pile.length - 1) return null;
  const run = pile.slice(index);
  for (let i = 0; i < run.length; i++) {
    const c = run[i]!,
      next = run[i + 1];
    if (!c.up) return null;
    if (next && (isRed(c) === isRed(next) || c.rank !== next.rank + 1)) return null;
  }
  return run;
}

export function move(g: Game, from: Pile, index: number, to: Pile): Game | null {
  if (from.kind === to.kind && "i" in from && "i" in to && from.i === to.i) return null;
  const run = pickUp(g, from, index);
  if (!run || !canDrop(g, run, to)) return null;
  const n = clone(g);
  cardsOf(n, from).splice(index);
  cardsOf(n, to).push(...run);
  // Standard scoring.
  if (to.kind === "foundation" && from.kind !== "foundation") addScore(n, 10);
  if (from.kind === "waste" && to.kind === "tableau") addScore(n, 5);
  if (from.kind === "foundation" && to.kind === "tableau") addScore(n, -15);
  // Uncover the card left on top of a tableau column.
  const rest = cardsOf(n, from),
    top = rest.at(-1);
  if (from.kind === "tableau" && top && !top.up) {
    rest[rest.length - 1] = { ...top, up: true };
    addScore(n, 5);
  }
  return n;
}

/** Double-click: send the card to a foundation if it fits. */
export function toFoundation(g: Game, from: Pile, index: number): Game | null {
  for (let i = 0; i < 4; i++) {
    const n = move(g, from, index, { kind: "foundation", i });
    if (n) return n;
  }
  return null;
}

export const isWon = (g: Game) => g.foundations.every((f) => f.length === 13);

/** Vegas rules: the deck costs $52, every card on a foundation pays $5 back. */
export const vegasScore = (g: Game) => g.foundations.reduce((sum, f) => sum + 5 * f.length, -52);
/** Whether the waste may go back to the stock. Vegas allows one pass drawing one card, three drawing three. */
export const canRecycle = (g: Game, vegas: boolean) => !vegas || g.passes + 1 < g.draw;

/** A right-click sends every card that fits to the foundations: one step of that, lowest card first, or null. */
export function autoStep(g: Game): Game | null {
  const piles: Pile[] = [{ kind: "waste" }, ...g.tableau.map((_, i) => ({ kind: "tableau", i }) as Pile)];
  const options = piles
    .map((p) => ({ p, c: cardsOf(g, p).at(-1) }))
    .filter((x): x is { p: Pile; c: Card } => !!x.c)
    .sort((a, b) => a.c.rank - b.c.rank);
  for (const { p } of options) {
    const n = toFoundation(g, p, cardsOf(g, p).length - 1);
    if (n) return n;
  }
  return null;
}

/** Windows' bonus for a timed win: 700,000 / seconds, for games over 30 seconds. */
export const timeBonus = (seconds: number) => (seconds > 30 ? Math.round(700_000 / seconds) : 0);

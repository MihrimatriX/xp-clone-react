export interface Query {
  what: string;
  matchCase: boolean;
  whole: boolean; // whole words only
  up: boolean; // backwards, towards the start of the text
}

const isWord = (c: string | undefined) => !!c && /[\p{L}\p{N}_]/u.test(c);

/** Where the next match begins, looking from the selection [from, to] in the query's direction; -1 if there is none. */
export function findText(text: string, q: Query, from: number, to: number) {
  const n = q.what.length;
  if (!n) return -1;
  // Fold one character at a time: lower-casing a whole string can change its length and shift every index after it.
  const fold = (s: string) =>
    q.matchCase ? s : [...s].map((c) => (c.toLowerCase().length === c.length ? c.toLowerCase() : c)).join("");
  const [hay, needle] = [fold(text), fold(q.what)];
  let i = q.up ? (from > 0 ? hay.lastIndexOf(needle, from - 1) : -1) : hay.indexOf(needle, to);
  while (q.whole && i >= 0 && (isWord(text[i - 1]) || isWord(text[i + n])))
    i = q.up ? (i > 0 ? hay.lastIndexOf(needle, i - 1) : -1) : hay.indexOf(needle, i + 1);
  return i;
}

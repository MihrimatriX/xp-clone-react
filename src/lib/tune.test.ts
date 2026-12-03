import { expect, test } from "bun:test";
import { freqOf, parseTune } from "./tune";
import { TUNES } from "../store/tunes";

test("note names map to equal-tempered frequencies", () => {
  expect(freqOf("A4")).toBe(440);
  expect(freqOf("A5")).toBe(880);
  expect(freqOf("C4")).toBeCloseTo(261.63, 1);
  expect(freqOf("C#4")).toBeCloseTo(freqOf("Db4"), 6);
  expect(() => freqOf("H4")).toThrow();
});

test("lengths follow the tempo, dots add half, rests take time, voices run in parallel", () => {
  const t = parseTune("title Test\nbpm 120\nvoice a sine 0.1\nvoice b square\na: C4/4 R/4 E4/2.\nb: C3/1");
  expect(t.title).toBe("Test");
  expect(t.notes.filter((n) => n.voice === "a").map((n) => [n.start, n.dur])).toEqual([
    [0, 0.5],
    [1, 1.5],
  ]);
  expect(t.notes.find((n) => n.voice === "b")).toMatchObject({ start: 0, dur: 2, wave: "square" });
  expect(t.duration).toBe(2.5);
});

test("bad scores fail with the line number", () => {
  expect(() => parseTune("voice a sine\na: C4/3")).toThrow(/Line 2/);
  expect(() => parseTune("b: C4/4")).toThrow(/unknown voice/);
});

test("the bundled tunes parse and each voice keeps to whole bars", () => {
  for (const [name, text] of Object.entries(TUNES)) {
    const t = parseTune(text);
    expect(t.duration, name).toBeGreaterThan(20);
    // Every voice should end together; a stray note length would leave one hanging.
    const ends = new Map<string, number>();
    for (const n of t.notes) ends.set(n.voice, Math.max(ends.get(n.voice) ?? 0, n.start + n.dur));
    for (const end of ends.values()) expect(Math.abs(end - t.duration), name).toBeLessThan(1e-6);
  }
});

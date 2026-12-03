// .tune files: a tiny text score that Media Player synthesizes with Web Audio. Small enough for localStorage,
// readable in Notepad, and entirely original music. Format:
//
//   title Morning Hike
//   bpm 116
//   voice lead triangle 0.18     <- name, oscillator type, gain
//   lead: E5/8 G5/8 C6/4 R/4 A4/2.   <- note+octave (C#4, Bb3) or R for a rest, / length (1 2 4 8 16), "." dots it
//
// A voice's lines run one after another; different voices play together.

export interface Note {
  voice: string;
  freq: number;
  start: number; // seconds
  dur: number;
  wave: OscillatorType;
  gain: number;
}
export interface Tune {
  title: string;
  bpm: number;
  notes: Note[];
  duration: number;
}

const STEPS: Record<string, number> = { C: 0, D: 2, E: 4, F: 5, G: 7, A: 9, B: 11 };
const WAVES = new Set(["sine", "square", "sawtooth", "triangle"]);

/** Frequency of a note name like "A4", "C#5" or "Bb3" (A4 = 440 Hz). */
export function freqOf(name: string) {
  const m = /^([A-G])([#b]?)(-?\d)$/.exec(name);
  if (!m) throw new Error(`Bad note "${name}"`);
  const midi = 12 * (Number(m[3]) + 1) + STEPS[m[1]!]! + (m[2] === "#" ? 1 : m[2] === "b" ? -1 : 0);
  return 440 * 2 ** ((midi - 69) / 12);
}

export function parseTune(text: string): Tune {
  let title = "Untitled",
    bpm = 120;
  const voices = new Map<string, { wave: OscillatorType; gain: number; t: number }>();
  const notes: Note[] = [];
  text.split("\n").forEach((raw, i) => {
    const line = raw.replace(/#(?![^\s]*\/).*$/, "").trim(); // comments, but not the # in C#4/8
    if (!line) return;
    const fail = (why: string) => {
      throw new Error(`Line ${i + 1}: ${why}`);
    };
    const [word, ...rest] = line.split(/\s+/);
    if (word === "title") title = rest.join(" ");
    else if (word === "bpm") {
      bpm = Number(rest[0]);
      if (!(bpm > 0)) fail("bpm must be a positive number");
    } else if (word === "voice") {
      const [name, wave = "sine", gain = "0.2"] = rest;
      if (!name || !WAVES.has(wave)) fail("voice needs a name and one of sine, square, sawtooth, triangle");
      voices.set(name!, { wave: wave as OscillatorType, gain: Number(gain), t: 0 });
    } else if (word?.endsWith(":")) {
      const v = voices.get(word.slice(0, -1));
      if (!v) fail(`unknown voice "${word.slice(0, -1)}"`);
      for (const tok of rest) {
        const m = /^([A-G][#b]?-?\d|R)\/(1|2|4|8|16)(\.?)$/.exec(tok);
        if (!m) fail(`can't read "${tok}"`);
        const beats = (4 / Number(m![2])) * (m![3] ? 1.5 : 1);
        const dur = (beats * 60) / bpm;
        if (m![1] !== "R")
          notes.push({
            voice: word.slice(0, -1),
            freq: freqOf(m![1]!),
            start: v!.t,
            dur,
            wave: v!.wave,
            gain: v!.gain,
          });
        v!.t += dur;
      }
    } else fail(`unknown line "${word}"`);
  });
  const duration = Math.max(0, ...[...voices.values()].map((v) => v.t));
  return { title, bpm, notes: notes.sort((a, b) => a.start - b.start), duration };
}

import { parseTune, type Tune } from "./tune";

// Media Player's audio engine: one AudioContext with a volume node and an analyser for the visualizations.
// A track is either a synthesized .tune or anything an <audio> element can play (data: or blob: URLs).

export type Track = { name: string; kind: "tune"; text: string } | { name: string; kind: "media"; url: string };

let ctx: AudioContext | undefined;
let out: GainNode, analyser: AnalyserNode;
function graph() {
  if (!ctx) {
    ctx = new AudioContext();
    out = ctx.createGain();
    analyser = ctx.createAnalyser();
    analyser.fftSize = 2048;
    analyser.smoothingTimeConstant = 0.78;
    out.connect(analyser).connect(ctx.destination);
  }
  return { ctx, out, analyser };
}

export const getAnalyser = () => graph().analyser;
export function setVolume(v: number) {
  graph().out.gain.value = v;
}

/** A loaded track that can play from any second, pause and report its position. */
export interface Playback {
  duration: number;
  play(from: number): Promise<void>;
  pause(): void;
  position(): number;
  onEnd?: () => void;
  dispose(): void;
}

function tunePlayback(tune: Tune): Playback {
  const { ctx, out } = graph();
  let nodes: OscillatorNode[] = [],
    t0 = 0,
    offset = 0,
    playing = false,
    endTimer: ReturnType<typeof setTimeout> | undefined;
  const stop = () => {
    nodes.forEach((n) => n.stop());
    nodes = [];
    clearTimeout(endTimer);
  };
  const p: Playback = {
    duration: tune.duration,
    async play(from) {
      stop();
      await ctx.resume();
      offset = Math.min(from, tune.duration);
      t0 = ctx.currentTime + 0.05;
      playing = true;
      for (const n of tune.notes) {
        if (n.start + n.dur <= offset) continue;
        const start = t0 + Math.max(0, n.start - offset),
          end = t0 + n.start - offset + n.dur;
        const osc = ctx.createOscillator(),
          env = ctx.createGain();
        osc.type = n.wave;
        osc.frequency.value = n.freq;
        // Short attack and a release that ends before the next note, so repeated notes stay distinct.
        env.gain.setValueAtTime(0, start);
        env.gain.linearRampToValueAtTime(n.gain, start + 0.012);
        env.gain.setTargetAtTime(n.gain * 0.6, start + 0.05, 0.2);
        env.gain.setTargetAtTime(0, Math.max(start + 0.02, end - 0.04), 0.03);
        osc.connect(env).connect(out);
        osc.start(start);
        osc.stop(end + 0.2);
        nodes.push(osc);
      }
      endTimer = setTimeout(
        () => {
          playing = false;
          offset = tune.duration;
          p.onEnd?.();
        },
        (tune.duration - offset) * 1000 + 100,
      );
    },
    pause() {
      if (!playing) return;
      offset = p.position();
      playing = false;
      stop();
    },
    position: () => (playing ? Math.min(tune.duration, offset + Math.max(0, ctx.currentTime - t0)) : offset),
    dispose: stop,
  };
  return p;
}

async function mediaPlayback(url: string): Promise<Playback> {
  const { ctx, out } = graph();
  const el = new Audio();
  el.src = url;
  el.preload = "auto";
  await new Promise<void>((resolve, reject) => {
    el.onloadedmetadata = () => resolve();
    el.onerror = () => reject(new Error("Windows Media Player cannot play the file."));
  });
  const src = ctx.createMediaElementSource(el);
  src.connect(out);
  const p: Playback = {
    duration: Number.isFinite(el.duration) ? el.duration : 0,
    async play(from) {
      await ctx.resume();
      el.currentTime = from;
      await el.play();
    },
    pause: () => el.pause(),
    position: () => el.currentTime,
    dispose() {
      el.pause();
      src.disconnect();
      el.removeAttribute("src");
    },
  };
  el.onended = () => p.onEnd?.();
  return p;
}

export async function load(track: Track): Promise<Playback> {
  return track.kind === "tune" ? tunePlayback(parseTune(track.text)) : mediaPlayback(track.url);
}

export const clock = (s: number) => {
  const t = Math.max(0, Math.floor(s));
  return `${String(Math.floor(t / 60)).padStart(2, "0")}:${String(t % 60).padStart(2, "0")}`;
};

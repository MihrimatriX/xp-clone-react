import { useEffect, useEffectEvent, useRef, useState, type KeyboardEvent, type ReactNode } from "react";
import { useShallow } from "zustand/react/shallow";
import type { MenuItem } from "../shell/ContextMenu";
import { MenuBar } from "../shell/MenuBar";
import { msgBox } from "../shell/MessageBox";
import { useTitle } from "../shell/Window";
import { clock, getAnalyser, load, setVolume, type Playback, type Track } from "../../lib/player";
import type { AppProps } from "../../lib/registry";
import { cls } from "../../lib/ui";
import { childrenOf, extOf, useFs } from "../../store/fs";
import { useSettings } from "../../store/settings";
import { useWindows } from "../../store/windows";
import "../../styles/media-player.css";

const MUSIC = "music";
const PLAYS = new Set(["tune", "mp3", "wav", "ogg"]);
const VIZ = ["Bars", "Scope", "Ambience"] as const;
const collator = new Intl.Collator(undefined, { numeric: true });
type Item = Track & { id: string };
/** A random index in 0..n-1 other than `not`, for Shuffle. */
function otherIndex(n: number, not: number) {
  const k = Math.floor(Math.random() * (n - 1));
  return k >= not ? k + 1 : k;
}

/** Draws one frame of the chosen visualization from the analyser. */
function paint(g: CanvasRenderingContext2D, viz: string, a: AnalyserNode, t: number, peaks: number[]) {
  const { width: w, height: h } = g.canvas;
  g.fillStyle = "rgb(0 0 0 / 0.35)";
  g.fillRect(0, 0, w, h);
  if (viz === "Scope") {
    const data = new Uint8Array(a.fftSize);
    a.getByteTimeDomainData(data);
    g.lineWidth = 2;
    g.strokeStyle = `hsl(${(t / 40) % 360} 90% 65%)`;
    g.shadowColor = g.strokeStyle;
    g.shadowBlur = 8;
    g.beginPath();
    data.forEach((v, i) => {
      const x = (i / data.length) * w,
        y = (v / 255) * h;
      if (i) g.lineTo(x, y);
      else g.moveTo(x, y);
    });
    g.stroke();
    g.shadowBlur = 0;
    return;
  }
  const freq = new Uint8Array(a.frequencyBinCount);
  a.getByteFrequencyData(freq);
  if (viz === "Ambience") {
    const rays = 96,
      cx = w / 2,
      cy = h / 2,
      r0 = Math.min(w, h) * 0.12;
    for (let i = 0; i < rays; i++) {
      const v = freq[Math.floor((i / rays) * freq.length * 0.5)]! / 255;
      const ang = (i / rays) * Math.PI * 2 + t / 3000;
      const r1 = r0 + v * Math.min(w, h) * 0.42;
      g.strokeStyle = `hsl(${(i * 3.75 + t / 30) % 360} 85% ${45 + v * 30}%)`;
      g.lineWidth = 3;
      g.beginPath();
      g.moveTo(cx + Math.cos(ang) * r0, cy + Math.sin(ang) * r0);
      g.lineTo(cx + Math.cos(ang) * r1, cy + Math.sin(ang) * r1);
      g.stroke();
    }
    return;
  }
  // Bars: log-spaced bands with falling peak caps.
  const bands = 40,
    bw = w / bands;
  const grad = g.createLinearGradient(0, h, 0, 0);
  grad.addColorStop(0, "#1e6bff");
  grad.addColorStop(0.6, "#38d6ff");
  grad.addColorStop(1, "#ffffff");
  for (let i = 0; i < bands; i++) {
    const lo = Math.floor(2 ** ((i / bands) * Math.log2(freq.length * 0.7))),
      hi = Math.max(lo + 1, Math.floor(2 ** (((i + 1) / bands) * Math.log2(freq.length * 0.7))));
    let v = 0;
    for (let k = lo; k < hi; k++) v = Math.max(v, freq[k]!);
    const bh = (v / 255) * (h - 6);
    peaks[i] = Math.max(bh, (peaks[i] ?? 0) - 1.5);
    g.fillStyle = grad;
    g.fillRect(i * bw + 1, h - bh, bw - 2, bh);
    g.fillStyle = "#fff";
    g.fillRect(i * bw + 1, h - peaks[i]! - 3, bw - 2, 2);
  }
}

function Btn({
  label,
  onClick,
  children,
  big,
  on,
}: {
  label: string;
  onClick: () => void;
  children: ReactNode;
  big?: boolean;
  on?: boolean;
}) {
  return (
    <button
      className={cls("wmp-btn flat", big && "big", on && "on")}
      title={label}
      aria-label={label}
      aria-pressed={on}
      onClick={onClick}
    >
      <svg viewBox="0 0 20 20" aria-hidden>
        {children}
      </svg>
    </button>
  );
}

export default function MediaPlayer({ win }: AppProps) {
  const settings = useSettings((s) => s.wmp);
  const update = (p: Partial<typeof settings>) =>
    useSettings.getState().update({ wmp: { ...useSettings.getState().wmp, ...p } });
  const folder = useFs((s) => s.nodes[win.props.fileId ?? ""]?.parentId) ?? MUSIC;
  const library = useFs(
    useShallow((s) =>
      childrenOf(s.nodes, folder)
        .filter((n) => n.type === "file" && PLAYS.has(extOf(n.name)))
        .sort((a, b) => collator.compare(a.name, b.name)),
    ),
  );
  const [extra, setExtra] = useState<Item[]>([]);
  const items: Item[] = [
    ...library.map((n): Item =>
      extOf(n.name) === "tune"
        ? { id: n.id, name: n.name, kind: "tune", text: n.content }
        : { id: n.id, name: n.name, kind: "media", url: n.content },
    ),
    ...extra,
  ];
  const [current, setCurrent] = useState<string | undefined>(win.props.fileId ?? library[0]?.id);
  const [playing, setPlaying] = useState(false);
  const [pos, setPos] = useState(0);
  const [duration, setDuration] = useState(0);
  const [muted, setMuted] = useState(false);
  const [showList, setShowList] = useState(true);
  const playback = useRef<Playback | null>(null);
  const loaded = useRef<string | undefined>(undefined);
  const canvas = useRef<HTMLCanvasElement>(null);
  const picker = useRef<HTMLInputElement>(null);
  const track = items.find((i) => i.id === current);
  const title = track?.name.replace(/\.\w+$/, "");
  useTitle(win.id, title ? `${title} - Windows Media Player` : "Windows Media Player");

  useEffect(() => setVolume(muted ? 0 : settings.volume), [muted, settings.volume]);

  const stepRef = useRef<(d: number, auto?: boolean) => void>(() => {});
  const start = async (id: string, from = 0) => {
    const t = items.find((x) => x.id === id);
    if (!t) return;
    setCurrent(id);
    try {
      if (loaded.current !== id || !playback.current) {
        playback.current?.dispose();
        playback.current = null;
        loaded.current = id;
        const p = await load(t);
        if (loaded.current !== id) return p.dispose(); // another track was picked while this one loaded
        playback.current = p;
        p.onEnd = () => stepRef.current(1, true);
        setDuration(p.duration);
      }
      await playback.current.play(from);
      setPlaying(true);
    } catch (e) {
      setPlaying(false);
      loaded.current = undefined;
      msgBox(`${t.name}\n\n${e instanceof Error ? e.message : "Windows Media Player cannot play the file."}`, {
        title: "Windows Media Player",
        kind: "error",
      });
    }
  };
  const step = (d: number, auto = false) => {
    if (!items.length) return;
    const i = items.findIndex((x) => x.id === current);
    let next: number;
    if (settings.shuffle && items.length > 1) {
      next = otherIndex(items.length, i);
    } else next = i + d;
    // At the end of the list: wrap with Repeat, stop without it.
    if (next >= items.length || next < 0) {
      if (auto && !settings.repeat) {
        setPlaying(false);
        setPos(0);
        playback.current?.pause();
        return;
      }
      next = (next + items.length) % items.length;
    }
    start(items[next]!.id);
  };
  useEffect(() => {
    stepRef.current = step; // the track-end callback always advances with the latest playlist and settings
  });

  const playPause = () => {
    if (playing) {
      playback.current?.pause();
      setPlaying(false);
    } else if (current) void start(current, pos >= duration - 0.05 ? 0 : pos);
  };
  const stop = () => {
    playback.current?.pause();
    setPlaying(false);
    setPos(0); // the next Play starts from the top
  };
  const seek = (s: number) => {
    setPos(s);
    if (playing && current) void start(current, s);
  };

  // Release audio when the window closes.
  useEffect(
    () => () => {
      playback.current?.dispose();
      extra.forEach((x) => x.kind === "media" && URL.revokeObjectURL(x.url));
    },
    // eslint-disable-next-line react-hooks/exhaustive-deps -- cleanup only on unmount
    [],
  );
  // Play the file the window was opened with, and any file opened later while it runs.
  const playInitial = useEffectEvent(() => {
    const id = win.props.fileId;
    // After the first paint: starting sets state, and the window should show before audio spins up.
    if (id) void Promise.resolve().then(() => start(id));
  });
  useEffect(() => {
    playInitial();
  }, [win.props.fileId, win.props.openedAt]);

  // Position clock and visualization, only while something plays.
  useEffect(() => {
    const c = canvas.current!,
      g = c.getContext("2d")!;
    const fit = () => {
      c.width = c.clientWidth;
      c.height = c.clientHeight;
    };
    fit();
    const ro = new ResizeObserver(fit);
    ro.observe(c);
    if (!playing) {
      g.fillStyle = "#000";
      g.fillRect(0, 0, c.width, c.height);
      return () => ro.disconnect();
    }
    const a = getAnalyser(),
      peaks: number[] = [];
    let raf = 0;
    const frame = (t: number) => {
      paint(g, settings.viz, a, t, peaks);
      setPos(playback.current?.position() ?? 0);
      raf = requestAnimationFrame(frame);
    };
    raf = requestAnimationFrame(frame);
    return () => {
      cancelAnimationFrame(raf);
      ro.disconnect();
    };
  }, [playing, settings.viz]);

  // Hardware media keys and the browser's media controls.
  useEffect(() => {
    if (!("mediaSession" in navigator) || !title) return;
    navigator.mediaSession.metadata = new MediaMetadata({ title, artist: "XP Desktop", album: "My Music" });
    navigator.mediaSession.setActionHandler("play", () => playPause());
    navigator.mediaSession.setActionHandler("pause", () => playPause());
    navigator.mediaSession.setActionHandler("nexttrack", () => step(1));
    navigator.mediaSession.setActionHandler("previoustrack", () => step(-1));
  });

  const openFiles = (files: FileList | null) => {
    if (!files?.length) return;
    const added = [...files].map((f): Item => ({
      id: crypto.randomUUID(),
      name: f.name,
      kind: "media",
      url: URL.createObjectURL(f),
    }));
    setExtra((x) => [...x, ...added]);
    // The new items aren't in `items` until the next render, so start from the list we just built.
    setTimeout(() => void start(added[0]!.id), 0);
  };
  const vol = (d: number) => update({ volume: Math.max(0, Math.min(1, settings.volume + d)) });
  const menus: Record<string, MenuItem[]> = {
    File: [
      { label: "Open...", hint: "Ctrl+O", onClick: () => picker.current?.click() },
      "-",
      { label: "Exit", onClick: () => useWindows.getState().close(win.id) },
    ],
    Play: [
      { label: playing ? "Pause" : "Play", hint: "Ctrl+P", disabled: !current, onClick: playPause },
      { label: "Stop", hint: "Ctrl+S", onClick: stop },
      "-",
      { label: "Previous", hint: "Ctrl+B", onClick: () => step(-1) },
      { label: "Next", hint: "Ctrl+F", onClick: () => step(1) },
      "-",
      {
        label: "Shuffle",
        hint: "Ctrl+H",
        checked: settings.shuffle,
        onClick: () => update({ shuffle: !settings.shuffle }),
      },
      {
        label: "Repeat",
        hint: "Ctrl+T",
        checked: settings.repeat,
        onClick: () => update({ repeat: !settings.repeat }),
      },
      "-",
      {
        label: "Volume",
        items: [
          { label: "Up", hint: "F10", onClick: () => vol(0.1) },
          { label: "Down", hint: "F9", onClick: () => vol(-0.1) },
          { label: "Mute", hint: "F8", checked: muted, onClick: () => setMuted(!muted) },
        ],
      },
    ],
    View: [
      ...VIZ.map((v): MenuItem => ({
        label: v,
        checked: settings.viz === v ? "radio" : false,
        onClick: () => update({ viz: v }),
      })),
      "-",
      { label: "Playlist", checked: showList, onClick: () => setShowList(!showList) },
    ],
    Help: [
      {
        label: "About Windows Media Player",
        onClick: () =>
          msgBox(
            "Windows Media Player\nPart of the XP Desktop clone.\n\nThe songs in My Music are original tunes synthesized live in your browser.",
            { title: "About Windows Media Player" },
          ),
      },
    ],
  };
  const keys = (e: KeyboardEvent) => {
    const k = e.key.toLowerCase();
    const map: Record<string, () => void> = e.ctrlKey
      ? {
          p: playPause,
          s: stop,
          b: () => step(-1),
          f: () => step(1),
          o: () => picker.current?.click(),
          h: () => update({ shuffle: !settings.shuffle }),
          t: () => update({ repeat: !settings.repeat }),
        }
      : { f8: () => setMuted(!muted), f9: () => vol(-0.1), f10: () => vol(0.1), " ": playPause };
    const fn = map[k];
    if (fn && !(e.target instanceof HTMLInputElement && k === " ")) {
      e.preventDefault();
      fn();
    }
  };

  return (
    <div className="wmp" tabIndex={0} onKeyDown={keys}>
      <MenuBar menus={menus} />
      <div className="wmp-head">
        <b>Now Playing</b>
        <span>{title ?? "No media"}</span>
        <span className="wmp-viz-name">{settings.viz}</span>
      </div>
      <div className="wmp-main">
        <canvas
          ref={canvas}
          className="wmp-canvas"
          onDoubleClick={() =>
            update({ viz: VIZ[(VIZ.indexOf(settings.viz as (typeof VIZ)[number]) + 1) % VIZ.length]! })
          }
        />
        {showList && (
          <ul className="wmp-list" role="listbox" aria-label="Playlist">
            {items.map((it) => (
              <li
                key={it.id}
                role="option"
                aria-selected={it.id === current}
                className={cls(it.id === current && "current")}
                onClick={() => setCurrent(it.id)}
                onDoubleClick={() => void start(it.id)}
              >
                <span>{it.name.replace(/\.\w+$/, "")}</span>
                {it.id === current && playing && <i className="wmp-eq" />}
              </li>
            ))}
            {!items.length && <li className="empty">My Music is empty. Use File &gt; Open to play a file.</li>}
          </ul>
        )}
      </div>
      <div className="wmp-seek">
        <span>{clock(pos)}</span>
        <input
          type="range"
          aria-label="Seek"
          min={0}
          max={duration || 1}
          step={0.1}
          value={Math.min(pos, duration || 1)}
          disabled={!duration}
          onChange={(e) => seek(+e.target.value)}
        />
        <span>{clock(duration)}</span>
      </div>
      <div className="wmp-controls">
        <Btn label={playing ? "Pause" : "Play"} big onClick={playPause}>
          {playing ? <path d="M6 5h3v10H6zM11 5h3v10h-3z" /> : <path d="M7 4.5v11l8.5-5.5z" />}
        </Btn>
        <Btn label="Stop" onClick={stop}>
          <rect x="5.5" y="5.5" width="9" height="9" />
        </Btn>
        <Btn label="Previous" onClick={() => step(-1)}>
          <path d="M5 5h2v10H5zM16 5v10L8 10z" />
        </Btn>
        <Btn label="Next" onClick={() => step(1)}>
          <path d="M13 5h2v10h-2zM4 5v10l8-5z" />
        </Btn>
        <span className="wmp-gap" />
        <Btn label="Shuffle" on={settings.shuffle} onClick={() => update({ shuffle: !settings.shuffle })}>
          <path d="M3 6h3l7 8h3M3 14h3l2.2-2.5M11.8 8.5L13 7h3" fill="none" stroke="currentColor" strokeWidth="1.6" />
          <path d="M15 4.5l3 2.5-3 2.5zM15 11.5l3 2.5-3 2.5z" />
        </Btn>
        <Btn label="Repeat" on={settings.repeat} onClick={() => update({ repeat: !settings.repeat })}>
          <path
            d="M4 10V8a2 2 0 0 1 2-2h9M16 10v2a2 2 0 0 1-2 2H5"
            fill="none"
            stroke="currentColor"
            strokeWidth="1.6"
          />
          <path d="M13 3.5l3 2.5-3 2.5zM7 11.5l-3 2.5 3 2.5z" />
        </Btn>
        <span className="wmp-gap" />
        <Btn label={muted ? "Unmute" : "Mute"} on={muted} onClick={() => setMuted(!muted)}>
          <path d="M3 8h3l4-3v10l-4-3H3z" />
          {muted ? (
            <path d="M13 7.5l4 5M17 7.5l-4 5" stroke="currentColor" strokeWidth="1.6" />
          ) : (
            <path d="M13 7a4 4 0 0 1 0 6M15 5a7 7 0 0 1 0 10" fill="none" stroke="currentColor" strokeWidth="1.4" />
          )}
        </Btn>
        <input
          className="wmp-volume"
          type="range"
          aria-label="Volume"
          min={0}
          max={1}
          step={0.01}
          value={settings.volume}
          onChange={(e) => update({ volume: +e.target.value })}
        />
      </div>
      <input ref={picker} type="file" accept="audio/*" multiple hidden onChange={(e) => openFiles(e.target.files)} />
    </div>
  );
}

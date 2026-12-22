import { useCallback, useEffect, useRef, useState } from "react";
import { create } from "zustand";
import { useShallow } from "zustand/react/shallow";
import type { SavedOptions } from "../../lib/saver-options";
import { runSaver } from "../../lib/savers";
import { useSettings } from "../../store/settings";
import { useWindows } from "../../store/windows";
import { Logo } from "./Session";

interface Preview {
  name: string;
  options: SavedOptions;
}
const usePreview = create<{ preview: Preview | null }>(() => ({ preview: null }));
export const previewSaver = (name: string, options: SavedOptions) =>
  usePreview.setState({ preview: { name, options } });

export function ScreenSaver() {
  const { saver, wait, options, resume } = useSettings(
    useShallow((s) => ({ saver: s.saver, wait: s.saverWait, options: s.savers, resume: s.saverResume })),
  );
  const preview = usePreview((s) => s.preview);
  const [idle, setIdle] = useState(false);
  useEffect(() => {
    if (saver === "(None)") return;
    let t = setTimeout(() => setIdle(true), wait * 60_000);
    const reset = () => {
      clearTimeout(t);
      t = setTimeout(() => setIdle(true), wait * 60_000);
    };
    const events = ["mousemove", "mousedown", "keydown", "wheel"] as const;
    events.forEach((e) => addEventListener(e, reset));
    return () => {
      clearTimeout(t);
      events.forEach((e) => removeEventListener(e, reset));
    };
  }, [saver, wait]);
  const exit = useCallback(() => {
    // "On resume, display Welcome screen": the programs keep running behind it.
    if (resume && !usePreview.getState().preview) useWindows.getState().setPhase("login");
    setIdle(false);
    usePreview.setState({ preview: null });
  }, [resume]);
  const shown = preview ?? (idle && saver !== "(None)" ? { name: saver, options } : null);
  return shown && <Saver {...shown} exit={exit} />;
}

/** The animation itself, filling its parent. */
export function SaverView({ name, options, full }: Preview & { full?: boolean }) {
  const host = useRef<HTMLDivElement>(null);
  useEffect(() => runSaver(name, host.current!, options, full), [name, options, full]);
  return (
    <div ref={host} className="saver-view">
      {name === "Windows XP" && <WanderingLogo />}
    </div>
  );
}

/** Windows XP: its logo fades in and out, every time in another spot. */
function WanderingLogo() {
  const [spot, setSpot] = useState({ x: 36, y: 34 });
  return (
    <div
      key={`${spot.x} ${spot.y}`}
      className="saver-logo"
      style={{ left: `${spot.x}%`, top: `${spot.y}%` }}
      onAnimationEnd={() => setSpot({ x: Math.random() * 72, y: Math.random() * 70 })}
    >
      <Logo />
    </div>
  );
}

function Saver({ name, options, exit }: Preview & { exit: () => void }) {
  useEffect(() => {
    // Real input ends it, not the jitter of a resting mouse or the click that started a preview.
    let origin: [number, number] | undefined;
    const move = (e: MouseEvent) => {
      origin ??= [e.clientX, e.clientY];
      if (Math.hypot(e.clientX - origin[0], e.clientY - origin[1]) > 10) exit();
    };
    // Once aborted, the delayed addEventListener calls are no-ops, so the timer needs no clearing.
    const ac = new AbortController();
    setTimeout(() => {
      addEventListener("mousemove", move, { signal: ac.signal });
      addEventListener("mousedown", exit, { signal: ac.signal });
      addEventListener("keydown", exit, { signal: ac.signal });
    }, 400);
    return () => ac.abort();
  }, [exit]);
  return (
    <div className="saver">
      <SaverView name={name} options={options} full />
    </div>
  );
}

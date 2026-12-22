import { useEffect, useState } from "react";
import { useSettings } from "../store/settings";

/** Windows' own clock: the real time, plus whatever Date and Time Properties set it off by. */
export const systemTime = () => new Date(Date.now() + useSettings.getState().clockOffset);

/** Re-renders with the current time whenever `every` ms (a second, a minute) has turned over. */
export function useClock(every: number) {
  const offset = useSettings((s) => s.clockOffset);
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    let t: ReturnType<typeof setTimeout>;
    const next = () => {
      t = setTimeout(
        () => {
          setNow(Date.now());
          next();
        },
        every - ((Date.now() + offset) % every),
      );
    };
    next();
    return () => clearTimeout(t);
  }, [every, offset]);
  return new Date(now + offset);
}
export const clockText = (d: Date, seconds = false) =>
  d.toLocaleTimeString("en-US", { hour: "numeric", minute: "2-digit", second: seconds ? "2-digit" : undefined });

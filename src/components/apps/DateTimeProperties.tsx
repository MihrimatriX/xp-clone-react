import { useState } from "react";
import type { AppProps } from "../../lib/registry";
import { clockText, systemTime, useClock } from "../../lib/clock";
import { cls } from "../../lib/ui";
import { useSettings } from "../../store/settings";
import { PropertySheet } from "./PropertySheet";

const MONTHS = Array.from({ length: 12 }, (_, i) => new Date(2000, i).toLocaleString("en-US", { month: "long" }));

/** The analog clock. */
function Clock({ time }: { time: Date }) {
  const s = time.getSeconds(),
    m = time.getMinutes() + s / 60,
    h = (time.getHours() % 12) + m / 60;
  const hand = (turn: number, d: string, color: string) => (
    <path d={d} fill={color} stroke={color} strokeLinejoin="round" transform={`rotate(${turn * 360})`} />
  );
  return (
    <svg className="clock-face" viewBox="-60 -60 120 120" role="img" aria-label={clockText(time, true)}>
      {Array.from({ length: 60 }, (_, i) =>
        i % 5 ? (
          <circle key={i} r={0.7} cy={-52} fill="#5f7fb8" transform={`rotate(${i * 6})`} />
        ) : (
          <rect key={i} x={-1.8} y={-54} width={3.6} height={3.6} fill="#2a5bb5" transform={`rotate(${i * 6})`} />
        ),
      )}
      {hand(h / 12, "M-3 6L0-30 3 6z", "#1c3f8a")}
      {hand(m / 60, "M-2.400 7L0-46 2.400 7z", "#1c3f8a")}
      {hand(s / 60, "M-.3 10L0-48 .3 10z", "#5f7fb8")}
    </svg>
  );
}

export default function DateTimeProperties({ win }: AppProps) {
  const offset = useSettings((s) => s.clockOffset);
  const running = useClock(1000);
  const [edited, setEdited] = useState<Date | null>(null); // while set, the dialog's clock stands still
  const [synced, setSynced] = useState("");
  const time = edited ?? running;
  const year = time.getFullYear(),
    month = time.getMonth(),
    day = time.getDate();
  const set = (
    y: number,
    mo: number,
    d: number,
    h = time.getHours(),
    mi = time.getMinutes(),
    s = time.getSeconds(),
  ) => {
    // Going from the 31st to a shorter month lands on its last day.
    const last = new Date(y, mo + 1, 0).getDate();
    setEdited(new Date(y, mo, Math.min(d, last), h, mi, s));
  };
  const first = new Date(year, month, 1).getDay(),
    days = new Date(year, month + 1, 0).getDate();
  const cells = Array.from({ length: 42 }, (_, i) => (i >= first && i < first + days ? i - first + 1 : 0));
  const zone = new Intl.DateTimeFormat("en-US", { timeZoneName: "longOffset" })
    .formatToParts(time)
    .find((p) => p.type === "timeZoneName")!.value;
  const place = Intl.DateTimeFormat().resolvedOptions().timeZone.replace(/^.*\//, "").replaceAll("_", " ");
  const apply = () => {
    if (!edited) return;
    useSettings.getState().update({ clockOffset: edited.getTime() - Date.now() });
    setEdited(null);
  };
  return (
    <PropertySheet
      win={win}
      dirty={!!edited}
      apply={apply}
      tabs={{
        "Date & Time": (
          <>
            <div className="date-time">
              <fieldset>
                <legend>Date</legend>
                <div className="date-row">
                  <select aria-label="Month" value={month} onChange={(e) => set(year, +e.target.value, day)}>
                    {MONTHS.map((name, i) => (
                      <option key={name} value={i}>
                        {name}
                      </option>
                    ))}
                  </select>
                  <input
                    type="number"
                    aria-label="Year"
                    min={1980}
                    max={2099}
                    value={year}
                    onChange={(e) => set(Math.max(1980, Math.min(2099, +e.target.value || year)), month, day)}
                  />
                </div>
                <div className="calendar">
                  {[..."SMTWTFS"].map((d, i) => (
                    <b key={i}>{d}</b>
                  ))}
                  {cells.map((d, i) => (
                    <span key={i} className={cls(d === day && "selected")} onClick={() => d && set(year, month, d)}>
                      {d || ""}
                    </span>
                  ))}
                </div>
              </fieldset>
              <fieldset>
                <legend>Time</legend>
                <Clock time={time} />
                <TimeField time={time} onChange={(h, m, s) => set(year, month, day, h, m, s)} />
              </fieldset>
            </div>
            <p>
              Current time zone:&nbsp; {place} ({zone})
            </p>
          </>
        ),
        "Time Zone": (
          <>
            <select aria-label="Time zone" className="wide" defaultValue="zone">
              <option value="zone">
                ({zone}) {place}
              </option>
            </select>
            <div className="zone-map" />
          </>
        ),
        "Internet Time": (
          <>
            <fieldset>
              <legend>Automatically synchronize with an Internet time server</legend>
              <div className="field-row">
                <label htmlFor="nt-server">Server:</label>
                <select id="nt-server">
                  <option>time.windows.com</option>
                  <option>time.nist.gov</option>
                </select>
                <button
                  type="button"
                  onClick={() => {
                    useSettings.getState().update({ clockOffset: 0 });
                    setEdited(null);
                    const now = systemTime();
                    setSynced(
                      `The time has been successfully synchronized with time.windows.com on ${now.toLocaleDateString("en-US")} at ${clockText(now)}.`,
                    );
                  }}
                >
                  Update Now
                </button>
              </div>
              <p className="sync-result">
                {synced || (offset ? "The clock on this computer has been set by hand." : "")}
              </p>
            </fieldset>
            <p>
              Synchronization can occur only when your computer is connected to the Internet. Learn more about time
              synchronization in Help and Support Center.
            </p>
          </>
        ),
      }}
    />
  );
}

/** "4:36:07 PM", editable as text; anything that isn't a time snaps back. */
function TimeField({ time, onChange }: { time: Date; onChange: (h: number, m: number, s: number) => void }) {
  const shown = clockText(time, true);
  const [draft, setDraft] = useState<string | null>(null);
  const commit = () => {
    const m = /^\s*(\d{1,2}):(\d{2})(?::(\d{2}))?\s*([ap])?/i.exec(draft ?? "");
    setDraft(null);
    if (!m) return;
    const half = m[4]?.toLowerCase();
    const h = half ? (+m[1]! % 12) + (half === "p" ? 12 : 0) : +m[1]!;
    if (h < 24 && +m[2]! < 60 && +(m[3] ?? 0) < 60) onChange(h, +m[2]!, +(m[3] ?? 0));
  };
  return (
    <input
      type="text"
      className="time-field"
      aria-label="Time"
      value={draft ?? shown}
      onChange={(e) => setDraft(e.target.value)}
      onBlur={() => draft !== null && commit()}
      onKeyDown={(e) => {
        if (e.key !== "Enter" || draft === null) return;
        e.preventDefault();
        commit();
      }}
    />
  );
}

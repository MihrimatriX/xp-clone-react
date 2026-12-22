import { useCallback, useEffect, useRef, useState } from "react";
import { apps } from "../../lib/registry";
import { clockText, useClock } from "../../lib/clock";
import { play } from "../../lib/sound";
import { useSettings } from "../../store/settings";
import { activeId, useWindows } from "../../store/windows";
import { openMenu, useDismiss, type MenuItem } from "./ContextMenu";
import { MessengerTray } from "./Messenger";
import { StartMenu } from "./StartMenu";
import { Icon, cls } from "../../lib/ui";
import { winMenu } from "./Window";

let shownBefore: string[] = []; // what Show the Desktop hid, so the same menu entry can bring it back

function toggleDesktop() {
  const s = useWindows.getState();
  const visible = s.wins.filter((w) => w.state !== "min");
  if (visible.length) {
    shownBefore = [...visible].sort((a, b) => a.z - b.z).map((w) => w.id);
    visible.forEach((w) => s.minimize(w.id));
  } else {
    shownBefore.forEach((id) => s.focus(id));
    shownBefore = [];
  }
}

/** Right-click on the empty part of the taskbar. */
function taskbarMenu(): MenuItem[] {
  const s = useWindows.getState();
  const visible = s.wins.some((w) => w.state !== "min");
  const restorable = !visible && s.wins.some((w) => shownBefore.includes(w.id));
  return [
    { label: "Cascade Windows", disabled: !visible, onClick: () => s.arrange("cascade") },
    { label: "Tile Windows Horizontally", disabled: !visible, onClick: () => s.arrange("horizontal") },
    { label: "Tile Windows Vertically", disabled: !visible, onClick: () => s.arrange("vertical") },
    {
      label: restorable ? "Show Open Windows" : "Show the Desktop",
      disabled: !visible && !restorable,
      onClick: toggleDesktop,
    },
    "-",
    { label: "Task Manager", onClick: () => s.open("taskmgr") },
    "-",
    { label: "Lock the Taskbar", checked: true, disabled: true },
  ];
}

export function Taskbar() {
  const wins = useWindows((s) => s.wins);
  const active = activeId(wins);
  const [start, setStart] = useState(false);
  const startRef = useRef<HTMLDivElement>(null);
  const closeStart = useCallback(() => setStart(false), []);
  useDismiss(startRef, closeStart, start);
  useEffect(() => {
    // Ctrl+Esc opens Start (the OS may grab the real Windows key first).
    const key = (e: KeyboardEvent) => {
      if (e.ctrlKey && e.shiftKey && e.key === "Escape") {
        e.preventDefault();
        useWindows.getState().open("taskmgr"); // Ctrl+Shift+Esc, where the browser lets it through
      } else if (e.ctrlKey && e.key === "Escape") setStart((v) => !v);
    };
    addEventListener("keydown", key);
    return () => removeEventListener("keydown", key);
  }, []);
  const s = useWindows.getState();
  return (
    <footer className="taskbar">
      <div ref={startRef}>
        <button
          className={cls("start-button", start && "pressed")}
          title="Click here to begin"
          onMouseDown={(e) => e.button === 0 && setStart((v) => !v)}
        >
          <Icon name="start" size={20} />
          <span>start</span>
        </button>
        {start && <StartMenu close={closeStart} />}
      </div>
      <div
        className="tasks"
        onContextMenu={(e) => {
          if (e.target === e.currentTarget) openMenu(e.clientX, e.clientY, taskbarMenu());
        }}
      >
        {wins.map((w) => (
          <button
            key={w.id}
            id={`task-${w.id}`}
            title={w.title}
            className={cls("task", w.id === active ? "current" : w.flash && "flash")}
            onClick={() => (w.id === active ? s.minimize(w.id) : s.focus(w.id))}
            onContextMenu={(e) => openMenu(e.clientX, e.clientY, winMenu(w))}
          >
            <Icon name={w.icon ?? apps[w.appId]?.icon ?? "app"} />
            <span>{w.title}</span>
          </button>
        ))}
      </div>
      <Tray />
    </footer>
  );
}

/** The slider that drops up from the speaker icon. */
function VolumePopup({ close }: { close: () => void }) {
  const ref = useRef<HTMLDivElement>(null);
  const volume = useSettings((s) => s.volume),
    sound = useSettings((s) => s.sound);
  useDismiss(ref, close);
  return (
    <div ref={ref} className="volume-popup">
      <span>Volume</span>
      <div className="volume-track">
        <input
          type="range"
          className="has-box-indicator"
          aria-label="Volume"
          min={0}
          max={100}
          value={Math.round(volume * 100)}
          onChange={(e) => useSettings.getState().update({ volume: +e.target.value / 100 })}
          onPointerUp={() => play("ding")}
        />
      </div>
      <div className="field-row">
        <input
          id="volume-mute"
          type="checkbox"
          checked={!sound}
          onChange={(e) => useSettings.getState().update({ sound: !e.target.checked })}
        />
        <label htmlFor="volume-mute">Mute</label>
      </div>
    </div>
  );
}

const BALLOON_KEY = "xp-security-balloon"; // once per login session, like the real one

function Balloon({ open, close }: { open: () => void; close: () => void }) {
  useEffect(() => {
    const t = setTimeout(close, 10_000);
    return () => clearTimeout(t);
  }, [close]);
  return (
    <div className="balloon" role="status" onClick={open}>
      <header>
        <Icon name="shield" />
        <b>Your computer might be at risk</b>
        <button
          className="flat"
          aria-label="Close"
          onClick={(e) => {
            e.stopPropagation();
            close();
          }}
        />
      </header>
      <p>Antivirus software might not be installed</p>
      <p>Click this balloon to fix this problem.</p>
    </div>
  );
}

function Tray() {
  const sound = useSettings((s) => s.sound);
  const trayVolume = useSettings((s) => s.trayVolume);
  const now = useClock(60_000);
  const [expanded, setExpanded] = useState(false);
  const [volume, setVolume] = useState(false);
  const [balloon, setBalloon] = useState(false);
  const closeVolume = useCallback(() => setVolume(false), []),
    closeBalloon = useCallback(() => setBalloon(false), []);
  useEffect(() => {
    if (sessionStorage.getItem(BALLOON_KEY)) return;
    const t = setTimeout(() => {
      sessionStorage.setItem(BALLOON_KEY, "1");
      setBalloon(true);
      play("notify");
    }, 20_000); // after Messenger has signed in, so the two don't cover each other
    return () => clearTimeout(t);
  }, []);
  const open = (id: string) => useWindows.getState().open(id);
  const security = () => {
    closeBalloon();
    open("wscui");
  };
  return (
    <div className="tray">
      {/* XP hides inactive icons behind the chevron; "<" reveals them, ">" folds them away again. */}
      <button
        className={cls("tray-chevron", expanded && "open")}
        title={expanded ? "Hide" : "Show hidden icons"}
        onClick={() => setExpanded((v) => !v)}
      />
      {expanded && (
        <span className="tray-icon" title="Safely Remove Hardware">
          <Icon name="hardware" />
        </span>
      )}
      <MessengerTray />
      <button
        className="tray-icon"
        title={"Windows Security Alerts\nYour computer might be at risk"}
        onDoubleClick={security}
      >
        <Icon name="shield" />
      </button>
      <span className="tray-icon" title={"Local Area Connection\nSpeed: 100.0 Mbps\nStatus: Connected"}>
        <Icon name="network" />
      </span>
      <span className="tray-anchor" hidden={!trayVolume}>
        <button
          className="tray-icon"
          title="Volume"
          // The popup closes itself on an outside mousedown; without this the click would reopen it.
          onMouseDown={(e) => volume && e.stopPropagation()}
          onClick={() => setVolume((v) => !v)}
          onDoubleClick={() => {
            closeVolume();
            open("mmsys");
          }}
        >
          <Icon name={sound ? "volume" : "volume-mute"} />
        </button>
        {volume && <VolumePopup close={closeVolume} />}
      </span>
      <span
        className="clock"
        title={now.toLocaleDateString("en-US", { weekday: "long", month: "long", day: "2-digit", year: "numeric" })}
        onDoubleClick={() => open("timedate")}
        onContextMenu={(e) =>
          openMenu(e.clientX, e.clientY, [
            { label: "Adjust Date/Time", bold: true, onClick: () => open("timedate") },
            "-",
            ...taskbarMenu(),
          ])
        }
      >
        {clockText(now)}
      </span>
      {balloon && <Balloon open={security} close={closeBalloon} />}
    </div>
  );
}

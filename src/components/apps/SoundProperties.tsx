import { useState } from "react";
import type { AppProps } from "../../lib/registry";
import { play, type Sound } from "../../lib/sound";
import { Icon, cls } from "../../lib/ui";
import { useSettings } from "../../store/settings";
import { Check, PropertySheet } from "./PropertySheet";

const EVENTS: [label: string, sound: Sound][] = [
  ["Asterisk", "ding"],
  ["Critical Stop", "error"],
  ["Default Beep", "ding"],
  ["Empty Recycle Bin", "recycle"],
  ["Exclamation", "exclamation"],
  ["Exit Windows", "shutdown"],
  ["Start Navigation", "navigate"],
  ["Start Windows", "startup"],
  ["System Notification", "notify"],
  ["Windows Logoff", "logoff"],
  ["Windows Logon", "logon"],
];

export default function SoundProperties({ win }: AppProps) {
  const { volume, sound, trayVolume, update } = useSettings();
  const [event, setEvent] = useState(EVENTS[0]!);
  const [scheme, setScheme] = useState(sound);
  return (
    <PropertySheet
      win={win}
      dirty={scheme !== sound}
      apply={() => update({ sound: scheme })}
      tabs={{
        Volume: (
          <>
            <div className="sheet-intro">
              <Icon name="sounds" size={32} />
              <p>Speakers</p>
            </div>
            <fieldset>
              <legend>Device volume</legend>
              <div className="slider">
                <input
                  type="range"
                  className="has-box-indicator"
                  aria-label="Device volume"
                  min={0}
                  max={100}
                  value={Math.round(volume * 100)}
                  onChange={(e) => update({ volume: +e.target.value / 100 })}
                  onPointerUp={() => play("ding")}
                />
                <span>Low</span>
                <span>High</span>
              </div>
              <Check
                id="snd-mute"
                label="Mute"
                checked={!sound}
                onChange={(off) => {
                  update({ sound: !off });
                  setScheme(!off);
                }}
              />
              <Check
                id="snd-tray"
                label="Place volume icon in the taskbar"
                checked={trayVolume}
                onChange={(on) => update({ trayVolume: on })}
              />
            </fieldset>
          </>
        ),
        Sounds: (
          <>
            <p>
              A sound scheme is a set of sounds applied to events in Windows and programs. You can select an existing
              scheme or save one you have modified.
            </p>
            <label htmlFor="snd-scheme">Sound scheme:</label>
            <select
              id="snd-scheme"
              className="wide"
              value={scheme ? "default" : "none"}
              onChange={(e) => setScheme(e.target.value === "default")}
            >
              <option value="default">Windows Default</option>
              <option value="none">No Sounds</option>
            </select>
            <label>Program events:</label>
            <ul className="list-box" role="listbox" aria-label="Program events" tabIndex={0}>
              {EVENTS.map((e) => (
                <li
                  key={e[0]}
                  role="option"
                  aria-selected={event === e}
                  className={cls(event === e && "selected")}
                  onClick={() => setEvent(e)}
                  onDoubleClick={() => play(e[1])}
                >
                  <Icon name={scheme ? "volume" : "none"} />
                  {e[0]}
                </li>
              ))}
            </ul>
            <div className="sheet-actions">
              <button type="button" disabled={!scheme} onClick={() => play(event[1])}>
                Play sound
              </button>
            </div>
          </>
        ),
      }}
    />
  );
}

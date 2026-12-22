import { useRef, useState, type ReactNode } from "react";
import { useShallow } from "zustand/react/shallow";
import { msgBox } from "../shell/MessageBox";
import { SaverView, previewSaver } from "../shell/ScreenSaver";
import { Icon, cls } from "../../lib/ui";
import { PICS, childrenOf, extOf, useFs } from "../../store/fs";
import { SCHEMES, WALLPAPERS, useSettings, wallpaperStyle, type Scheme, type SettingsData } from "../../store/settings";
import { displayAdapter } from "../../lib/machine";
import { isImage, type AppProps } from "../../lib/registry";
import { SAVERS } from "../../lib/saver-options";
import { colorBox } from "../shell/ColorBox";
import { Check, PropertySheet } from "./PropertySheet";
import { saverSettings } from "./SaverSettings";
import "../../styles/display-properties.css";

const KEYS = [
  "wallpaper",
  "wallpaperImage",
  "wallpaperPos",
  "bgColor",
  "scheme",
  "saver",
  "saverWait",
  "saverResume",
  "savers",
] as const;
type Draft = Pick<SettingsData, (typeof KEYS)[number]>;
/** The "Windows XP" theme: how the desktop looks fresh from Setup. */
const THEME = { wallpaper: "Bliss", wallpaperPos: "stretch", scheme: "blue" } as const;

/** Big photos are shrunk before they go into localStorage, which only holds ~5 MB. */
async function shrink(file: File) {
  const img = new Image();
  img.src = URL.createObjectURL(file);
  await img.decode(); // rejects when the file isn't a picture
  const k = Math.min(1, 1920 / Math.max(img.width, img.height)),
    c = document.createElement("canvas");
  c.width = Math.round(img.width * k);
  c.height = Math.round(img.height * k);
  c.getContext("2d")!.drawImage(img, 0, 0, c.width, c.height);
  URL.revokeObjectURL(img.src);
  return c.toDataURL("image/jpeg", 0.85);
}

/** The little CRT the preview sits in. */
function Monitor({ children }: { children: ReactNode }) {
  return (
    <div className="monitor">
      <div className="monitor-screen">{children}</div>
    </div>
  );
}
/** A window to try colors on. The samples are `inert`, so its real caption buttons do nothing. */
function MiniWindow(p: { title: string; inactive?: boolean; dialog?: boolean; children?: ReactNode }) {
  return (
    <div className={cls("window", p.inactive && "inactive")}>
      <div className="title-bar">
        <div className="title-bar-text">{p.title}</div>
        <div className="title-bar-controls">
          {!p.dialog && <button type="button" aria-label="Minimize" />}
          {!p.dialog && <button type="button" aria-label="Maximize" />}
          <button type="button" aria-label="Close" />
        </div>
      </div>
      {p.children}
    </div>
  );
}

export default function DisplayProperties({ win }: AppProps) {
  const saved = useSettings(useShallow((s) => Object.fromEntries(KEYS.map((k) => [k, s[k]])) as Draft));
  const [draft, setDraft] = useState(saved);
  const upload = useRef<HTMLInputElement>(null);
  const pictures = useFs(useShallow((s) => childrenOf(s.nodes, PICS).filter((n) => isImage(extOf(n.name)))));
  const set = (p: Partial<Draft>) => setDraft((d) => ({ ...d, ...p }));
  const dirty = KEYS.some((k) => draft[k] !== saved[k]);

  const names = [...Object.keys(WALLPAPERS), ...pictures.map((n) => n.name)];
  if (!names.includes(draft.wallpaper)) names.push(draft.wallpaper); // an uploaded file keeps its own entry
  const choose = (name: string) => {
    const pic = pictures.find((n) => n.name === name);
    set(pic ? { wallpaper: name, wallpaperImage: pic.content } : { wallpaper: name });
  };
  const browse = async (file: File | undefined) => {
    if (!file) return;
    try {
      set({ wallpaper: file.name, wallpaperImage: await shrink(file) });
    } catch {
      msgBox(`${file.name}\nThis file is not a picture Windows can display.`, {
        title: "Display Properties",
        kind: "error",
      });
    }
  };
  const isTheme = (Object.keys(THEME) as (keyof typeof THEME)[]).every((k) => draft[k] === THEME[k]);
  // The 4:3 preview CRT shows the whole desktop, squeezed like XP does.
  const desktop = (w: number, h: number) => (
    <div
      style={{
        ...wallpaperStyle(draft),
        width: innerWidth,
        height: innerHeight,
        transform: `scale(${w / innerWidth}, ${h / innerHeight})`,
        transformOrigin: "0 0",
      }}
    />
  );

  return (
    <PropertySheet
      win={win}
      className="display-props"
      dirty={dirty}
      apply={() => useSettings.getState().update(draft)}
      tabs={{
        Themes: (
          <>
            <p>
              A theme is a background plus a set of sounds, icons, and other elements to help you personalize your
              computer with one click.
            </p>
            <label htmlFor="dp-theme">Theme:</label>
            <select
              id="dp-theme"
              value={isTheme ? "xp" : "mine"}
              onChange={(e) => e.target.value === "xp" && set(THEME)}
            >
              <option value="xp">Windows XP</option>
              {!isTheme && <option value="mine">Windows XP (Modified)</option>}
            </select>
            <label>Sample:</label>
            <div className={cls("theme-sample", `scheme-${draft.scheme}`)} inert>
              {desktop(354, 200)}
              <MiniWindow title="Active Window">
                <p>Window Text</p>
              </MiniWindow>
            </div>
          </>
        ),
        Desktop: (
          <>
            <Monitor>{desktop(154, 116)}</Monitor>
            <div>
              <label>Background:</label>
              <div className="dp-row">
                <ul className="list-box" role="listbox" aria-label="Background" tabIndex={0}>
                  {names.map((n) => (
                    <li
                      key={n}
                      role="option"
                      aria-selected={draft.wallpaper === n}
                      className={cls(draft.wallpaper === n && "selected")}
                      onClick={() => choose(n)}
                    >
                      <Icon name={n === "(None)" ? "none" : "file-img"} />
                      {n.replace(/\.\w+$/, "")}
                    </li>
                  ))}
                </ul>
                <div className="dp-side">
                  <button type="button" onClick={() => upload.current?.click()}>
                    Browse...
                  </button>
                  <input
                    ref={upload}
                    type="file"
                    accept="image/*"
                    hidden
                    onChange={(e) => {
                      void browse(e.target.files?.[0]);
                      e.target.value = "";
                    }}
                  />
                  <label htmlFor="dp-pos">Position:</label>
                  <select
                    id="dp-pos"
                    disabled={draft.wallpaper === "(None)"}
                    value={draft.wallpaperPos}
                    onChange={(e) => set({ wallpaperPos: e.target.value as Draft["wallpaperPos"] })}
                  >
                    <option value="center">Center</option>
                    <option value="tile">Tile</option>
                    <option value="stretch">Stretch</option>
                  </select>
                  <label htmlFor="dp-color">Color:</label>
                  <button
                    type="button"
                    id="dp-color"
                    onClick={async () => {
                      const bgColor = await colorBox(draft.bgColor);
                      if (bgColor) set({ bgColor });
                    }}
                  >
                    <i style={{ background: draft.bgColor }} />
                  </button>
                </div>
              </div>
            </div>
          </>
        ),
        "Screen Saver": (
          <>
            <Monitor>
              {draft.saver === "(None)" ? desktop(154, 116) : <SaverView name={draft.saver} options={draft.savers} />}
            </Monitor>
            <fieldset className="dp-saver">
              <legend>Screen saver</legend>
              <div className="field-row">
                <select aria-label="Screen saver" value={draft.saver} onChange={(e) => set({ saver: e.target.value })}>
                  {SAVERS.map((s) => (
                    <option key={s}>{s}</option>
                  ))}
                </select>
                <button
                  type="button"
                  disabled={draft.saver === "(None)"}
                  onClick={async () => {
                    const savers = await saverSettings(draft.saver, draft.savers);
                    if (savers) set({ savers });
                  }}
                >
                  Settings
                </button>
                <button
                  type="button"
                  disabled={draft.saver === "(None)"}
                  onClick={() => previewSaver(draft.saver, draft.savers)}
                >
                  Preview
                </button>
              </div>
              <div className="field-row">
                <label htmlFor="dp-wait">Wait:</label>
                <input
                  id="dp-wait"
                  type="number"
                  min={1}
                  max={60}
                  value={draft.saverWait}
                  onChange={(e) => set({ saverWait: Math.max(1, Math.min(60, +e.target.value || 1)) })}
                />
                <span>minutes</span>
                <Check
                  id="dp-resume"
                  label="On resume, display Welcome screen"
                  checked={draft.saverResume}
                  onChange={(on) => set({ saverResume: on })}
                />
              </div>
            </fieldset>
          </>
        ),
        Appearance: (
          <>
            <div className={cls("dp-appearance", `scheme-${draft.scheme}`)} inert style={{ background: draft.bgColor }}>
              <MiniWindow title="Inactive Window" inactive />
              <MiniWindow title="Active Window">
                <p>Window Text</p>
              </MiniWindow>
              <MiniWindow title="Message Box" dialog>
                <span className="mini-ok">OK</span>
              </MiniWindow>
            </div>
            <label htmlFor="dp-style">Windows and buttons:</label>
            <select id="dp-style">
              <option>Windows XP style</option>
            </select>
            <label htmlFor="dp-scheme">Color scheme:</label>
            <select id="dp-scheme" value={draft.scheme} onChange={(e) => set({ scheme: e.target.value as Scheme })}>
              {Object.entries(SCHEMES).map(([id, name]) => (
                <option key={id} value={id}>
                  {name}
                </option>
              ))}
            </select>
          </>
        ),
        Settings: (
          <>
            <Monitor>{desktop(154, 116)}</Monitor>
            <div>
              <label>Display:</label>
              <p>Plug and Play Monitor on {displayAdapter()}</p>
            </div>
            <div className="dp-settings">
              <fieldset>
                <legend>Screen resolution</legend>
                <div className="slider">
                  <input
                    type="range"
                    className="has-box-indicator"
                    aria-label="Screen resolution"
                    value={100}
                    disabled
                  />
                  <span>Less</span>
                  <span>More</span>
                </div>
                <p className="center">
                  {screen.width} by {screen.height} pixels
                </p>
              </fieldset>
              <fieldset>
                <legend>Color quality</legend>
                <select aria-label="Color quality" className="wide">
                  <option>Highest (32 bit)</option>
                </select>
                <div className="color-bar" />
              </fieldset>
            </div>
          </>
        ),
      }}
    />
  );
}

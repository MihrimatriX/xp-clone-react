import type { CSSProperties } from "react";
import { create } from "zustand";
import { persist } from "zustand/middleware";
import type { Font } from "../components/shell/FontBox";
import type { SavedOptions } from "../lib/saver-options";
import azul from "../assets/wallpapers/azul.svg";
import redMoon from "../assets/wallpapers/red-moon-desert.svg";
import windowsXp from "../assets/wallpapers/windows-xp.svg";

// Display name → CSS background-image. Any other name shows `wallpaperImage` (an upload or a picture).
export const WALLPAPERS: Record<string, string> = {
  "(None)": "none",
  Bliss: "url(wallpapers/bliss)", // served by index.ts: your own copy if present, else a drawn look-alike
  Azul: `url("${azul}")`,
  "Red Moon Desert": `url("${redMoon}")`,
  "Windows XP": `url("${windowsXp}")`,
};
/** Display Properties > Appearance > Color scheme. */
export const SCHEMES = { blue: "Default (blue)", olive: "Olive Green", silver: "Silver" };
export type Scheme = keyof typeof SCHEMES;

export interface MineSettings {
  w: number;
  h: number;
  mines: number;
  marks: boolean;
  records: Record<string, { time: number; name: string }>;
}

export interface SettingsData {
  userName: string;
  wallpaper: string;
  wallpaperImage: string; // data URL used when `wallpaper` is not a preset
  wallpaperPos: "center" | "tile" | "stretch";
  bgColor: string;
  saver: string;
  savers: SavedOptions; // what their Settings buttons changed
  saverWait: number; // minutes
  saverResume: boolean; // back to the Welcome screen when it ends
  scheme: Scheme; // Luna's color scheme
  bios: Record<string, string>; // what was changed in the BIOS Setup, by item
  sound: boolean;
  volume: number; // master volume, 0..1
  iconPos: Record<string, { x: number; y: number }>; // grid cells, keyed by icon id
  autoArrange: boolean;
  showIcons: boolean;
  recent: string[]; // app ids, most recent first
  recentDocs: string[]; // file ids behind My Recent Documents, most recent first
  hideExt: boolean; // Folder Options: hide extensions for known file types
  newWindow: boolean; // Folder Options: open each folder in its own window
  shownFolders: string[]; // system folders whose "These files are hidden" page was clicked away
  commonTasks: boolean; // Folder Options: the blue task pane, or classic folders
  cpClassic: boolean; // Control Panel in Classic View
  highContrast: boolean;
  toggleKeys: boolean; // a tone for Caps Lock, Num Lock and Scroll Lock
  clockOffset: number; // ms between Windows' clock and the real one
  trayVolume: boolean; // the speaker icon on the taskbar
  firewall: boolean;
  autoUpdate: boolean;
  userIcon: string; // the account picture, an icon name
  lastRun: string; // pre-filled in the Run dialog
  notepad: { wrap: boolean; status: boolean; font: Font };
  calc: { scientific: boolean; grouping: boolean };
  mines: MineSettings;
  sol: {
    draw: 1 | 3;
    back: number;
    // Added later, so an older saved game may lack them.
    scoring?: "standard" | "vegas" | "none";
    timed?: boolean;
    status?: boolean;
    outline?: boolean;
  };
  wmp: { volume: number; viz: string; shuffle: boolean; repeat: boolean };
}

export const useSettings = create<SettingsData & { update(p: Partial<SettingsData>): void }>()(
  persist(
    (set) => ({
      userName: "User",
      wallpaper: "Bliss",
      wallpaperImage: "",
      wallpaperPos: "stretch",
      bgColor: "#3a6ea5",
      saver: "Windows XP",
      savers: {},
      saverWait: 10,
      saverResume: false,
      scheme: "blue",
      bios: {},
      sound: true,
      volume: 0.8,
      iconPos: {},
      autoArrange: false,
      showIcons: true,
      recent: [],
      recentDocs: [],
      hideExt: true,
      newWindow: false,
      shownFolders: [],
      commonTasks: true,
      cpClassic: false,
      highContrast: false,
      toggleKeys: false,
      clockOffset: 0,
      trayVolume: true,
      firewall: true,
      autoUpdate: true,
      userIcon: "user",
      lastRun: "",
      notepad: { wrap: false, status: false, font: { name: "Lucida Console", size: 10, bold: false, italic: false } },
      calc: { scientific: false, grouping: false },
      mines: { w: 9, h: 9, mines: 10, marks: true, records: {} },
      sol: { draw: 1, back: 0 },
      wmp: { volume: 0.8, viz: "Bars", shuffle: false, repeat: false },
      // Braces: persist's set returns a promise.
      update: (p) => {
        set(p);
      },
    }),
    // persist's default shallow merge lets fields added later fall back to these defaults.
    {
      name: "xp-settings",
      version: 3,
      migrate: (state) => {
        const { marquee, ...s } = state as SettingsData & {
          update(p: Partial<SettingsData>): void;
          marquee?: string;
        };
        // Version 1 offered two backgrounds that no longer exist; without this they'd leave a bare desktop.
        if (["Follow", "Purple Flower"].includes(s.wallpaper)) s.wallpaper = "Bliss";
        // Until version 3, the Marquee's text was the only thing a screen saver could be told.
        if (marquee) s.savers = { Marquee: { text: marquee }, ...s.savers };
        return s;
      },
    },
  ),
);

type Wallpaper = Pick<SettingsData, "wallpaper" | "wallpaperImage" | "wallpaperPos" | "bgColor">;
export function wallpaperStyle(s: Wallpaper): CSSProperties {
  return {
    backgroundColor: s.bgColor,
    backgroundImage: WALLPAPERS[s.wallpaper] ?? (s.wallpaperImage ? `url(${s.wallpaperImage})` : "none"),
    backgroundPosition: "center",
    backgroundRepeat: s.wallpaperPos === "tile" ? "repeat" : "no-repeat",
    backgroundSize: s.wallpaperPos === "stretch" ? "cover" : "auto", // cover: a 4:3 or 3:2 photo keeps its proportions on a wide screen
  };
}

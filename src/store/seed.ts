import type { Nodes } from "./fs";
import aurora from "../assets/samples/aurora.svg" with { type: "text" };
import lake from "../assets/samples/lake.svg" with { type: "text" };
import mountains from "../assets/samples/mountains.svg" with { type: "text" };
import sunset from "../assets/samples/sunset.svg" with { type: "text" };
import { TUNES } from "./tunes";

// Original drawings, standing in for XP's Sample Pictures. Imported as text and stored as data URLs like any picture.
const picture = (svg: string) => `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg)}`;

// Initial disk content. The shell resolves these folders by id, so they stay fixed.
export const ROOT = "c",
  BIN = "bin",
  DESKTOP = "desktop",
  DOCS = "docs",
  PICS = "pics",
  SHARED = "shared";
// XP refuses to delete/rename/move these with "Access is denied".
export const SYSTEM = new Set([
  ROOT,
  BIN,
  "dset",
  "user",
  DESKTOP,
  DOCS,
  "allusers",
  SHARED,
  "prog",
  "win",
  "sys32",
  "fonts",
]);

// id, name, parentId, content — a row without content is a folder.
const SEED: [string, string, string | null, string?][] = [
  [ROOT, "Local Disk (C:)", null],
  [BIN, "Recycle Bin", null],
  ["dset", "Documents and Settings", ROOT],
  ["user", "User", "dset"],
  [DESKTOP, "Desktop", "user"],
  [DOCS, "My Documents", "user"],
  [PICS, "My Pictures", DOCS],
  ["music", "My Music", DOCS],
  ["prog", "Program Files", ROOT],
  ["ie", "Internet Explorer", "prog"],
  ["win", "WINDOWS", ROOT],
  [
    "notes",
    "notes.txt",
    DOCS,
    "To do\n\n- Back up My Documents to CD\n- Defragment drive C\n- Print the holiday pictures",
  ],
  ["pic-sunset", "Sunset.svg", PICS, picture(sunset)],
  ["pic-mountains", "Mountains.svg", PICS, picture(mountains)],
  ["pic-lake", "Lake.svg", PICS, picture(lake)],
  ["pic-aurora", "Aurora.svg", PICS, picture(aurora)],
  ...Object.entries(TUNES).map(([name, text], i): [string, string, string, string] => [
    `tune-${i + 1}`,
    name,
    "music",
    text,
  ]),
  [
    "welcome-doc",
    "Welcome.rtf",
    DOCS,
    '<h2 style="color: #1d3f87">Welcome to WordPad</h2><div>This document is <b>bold</b>, <i>italic</i> and <u>underlined</u> in places, and <span style="color: #c00000">colorful</span> in others.</div><div><br></div><ul><li>Pick a font and size from the format bar.</li><li>Align paragraphs with Ctrl+L, Ctrl+E and Ctrl+R.</li><li>Save with Ctrl+S; documents live in My Documents.</li></ul>',
  ],
  [
    "bootini",
    "boot.ini",
    ROOT,
    '[boot loader]\ntimeout=30\ndefault=multi(0)disk(0)rdisk(0)partition(1)\\WINDOWS\n[operating systems]\nmulti(0)disk(0)rdisk(0)partition(1)\\WINDOWS="Microsoft Windows XP Professional" /noexecute=optin /fastdetect',
  ],
  // Added in version 3 of the disk; ADDED_V3 below picks them up for older ones.
  ["allusers", "All Users", "dset"],
  [SHARED, "Shared Documents", "allusers"],
  ["sharedmusic", "Shared Music", SHARED],
  ["sharedpics", "Shared Pictures", SHARED],
  ["common", "Common Files", "prog"],
  ["iexe", "iexplore.exe", "ie", "MZ"],
  ["wmp", "Windows Media Player", "prog"],
  ["wmpexe", "wmplayer.exe", "wmp", "MZ"],
  ["winnt", "Windows NT", "prog"],
  ["ntacc", "Accessories", "winnt"],
  ["wpexe", "wordpad.exe", "ntacc", "MZ"],
  ["cursors", "Cursors", "win"],
  ["fonts", "Fonts", "win"],
  ["help", "Help", "win"],
  ["media", "Media", "win"],
  ["sys32", "system32", "win"],
  ["drivers", "drivers", "sys32"],
  ["etc", "etc", "drivers"],
  [
    "hosts",
    "hosts",
    "etc",
    "# Copyright (c) 1993-1999 Microsoft Corp.\n#\n# This is a sample HOSTS file used by Microsoft TCP/IP for Windows.\n\n127.0.0.1       localhost\n",
  ],
  ...["calc", "cmd", "mspaint", "sol", "taskmgr", "winmine"].map((app): [string, string, string, string] => [
    `exe-${app}`,
    `${app}.exe`,
    "sys32",
    "MZ",
  ]),
  ["web", "Web", "win"],
  ["exe-explorer", "explorer.exe", "win", "MZ"],
  ["exe-notepad", "notepad.exe", "win", "MZ"],
  ["sysini", "system.ini", "win", "; for 16-bit app support\n[drivers]\nwave=mmdrv.dll\ntimer=timer.drv\n\n[mci]"],
  ["winini", "win.ini", "win", "; for 16-bit app support\n[fonts]\n[extensions]\n[mci extensions]\n[files]"],
  // Added in version 4 of the disk. A shortcut's content is the id of what it points at.
  ["msn", "MSN Messenger", "prog"],
  ["exe-msnmsgr", "msnmsgr.exe", "msn", "MZ"],
  ["oe", "Outlook Express", "prog"],
  ["exe-msimn", "msimn.exe", "oe", "MZ"],
  ...(
    [
      ["Outlook Express", "exe-msimn"],
      ["MSN Messenger 7.5", "exe-msnmsgr"],
      ["Windows Media Player", "wmpexe"],
      ["Paint", "exe-mspaint"],
      ["WordPad", "wpexe"],
      ["Notepad", "exe-notepad"],
      ["Calculator", "exe-calc"],
      ["Minesweeper", "exe-winmine"],
      ["Solitaire", "exe-sol"],
      ["Command Prompt", "exe-cmd"],
    ] as const
  ).map(([name, target]): [string, string, string, string] => [`lnk-${target}`, `${name}.lnk`, DESKTOP, target]),
];
export const seed = (): Nodes =>
  Object.fromEntries(
    SEED.map(([id, name, parentId, content]) => [
      id,
      {
        id,
        name,
        parentId,
        type: content === undefined ? "folder" : "file",
        content: content ?? "",
        mtime: Date.now(),
      },
    ]),
  );
const FIRST_V3 = SEED.findIndex(([id]) => id === "allusers"),
  LAST_V3 = SEED.findIndex(([id]) => id === "sysini");
/** What a version 2 disk is missing. Anything else it lacks, its owner deleted. */
export const ADDED_V3 = new Set(SEED.slice(FIRST_V3, LAST_V3 + 1).map(([id]) => id));
export const ADDED_V4 = new Set(SEED.slice(SEED.findIndex(([id]) => id === "msn")).map(([id]) => id));
// Special folders get their own icons in Explorer and on the desktop.
export const FOLDER_ICONS: Record<string, string> = {
  [ROOT]: "drive",
  [DOCS]: "documents",
  [PICS]: "folder-pics",
  music: "folder-music",
  [SHARED]: "folder-shared",
  sharedmusic: "folder-music",
  sharedpics: "folder-pics",
  fonts: "folder-fonts",
};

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
  PICS = "pics";
// XP refuses to delete/rename/move these with "Access is denied".
export const SYSTEM = new Set([ROOT, BIN, "dset", "user", DESKTOP, DOCS]);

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
    "readme",
    "Read Me.txt",
    DESKTOP,
    "Welcome to the XP desktop clone!\n\n- Double-click an icon to open it.\n- Right-click the desktop for more options.\n- Everything you create is saved in this browser.",
  ],
  [
    "notes",
    "notes.txt",
    DOCS,
    "Things to try:\n* Minesweeper on Expert\n* Paint a picture and save it to My Pictures\n* Type 'help' in Command Prompt",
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
    '[boot loader]\ntimeout=30\ndefault=multi(0)disk(0)rdisk(0)partition(1)\\WINDOWS\n[operating systems]\nmulti(0)disk(0)rdisk(0)partition(1)\\WINDOWS="XP Desktop" /fastdetect',
  ],
  ["winini", "win.ini", "win", "; for 16-bit app support\n[fonts]\n[extensions]\n[mci extensions]\n[files]"],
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
// Special folders get their own icons in Explorer and on the desktop.
export const FOLDER_ICONS: Record<string, string> = {
  [ROOT]: "drive",
  [DOCS]: "documents",
  [PICS]: "folder-pics",
  music: "folder-music",
};

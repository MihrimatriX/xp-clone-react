import { useEffect, useState } from "react";
import type { FsNode } from "../store/fs";
import { useWindows } from "../store/windows";
import { customBox, msgBox } from "../components/shell/MessageBox";
import { Icon } from "./ui";

// Virtual folders Explorer can show; everything else is a folder on the disk.
export const MY_COMPUTER = "mycomputer",
  CONTROL = "control",
  PRINTERS = "printers",
  NETWORK = "network",
  NETPLACES = "netplaces",
  SEARCH = "search";

/** Something Explorer lists that isn't on the disk: an empty drive, a printer, a Control Panel icon. */
export interface VirtualItem extends FsNode {
  icon: string;
  kind: string; // the Type column
  about?: string;
  run(): void;
}
export const isVirtual = (n: FsNode): n is VirtualItem => "run" in n;

const item = (id: string, name: string, icon: string, kind: string, run: () => void, about?: string): VirtualItem => ({
  id,
  name,
  icon,
  kind,
  about,
  run,
  type: "file",
  parentId: null,
  content: "",
  mtime: 0,
});
const open = (app: string, page?: string) => () => void useWindows.getState().open(app, page ? { page } : {});
export const insertDisk = (drive: string) =>
  msgBox(`Please insert a disk into drive ${drive}:.`, { title: "Insert disk", kind: "warning", buttons: ["Cancel"] });

export const REMOVABLE = [
  item("drive-a", "3½ Floppy (A:)", "floppy", "3½-Inch Floppy Disk", () => insertDisk("A")),
  item("drive-d", "CD Drive (D:)", "cdrom", "CD Drive", () => insertDisk("D")),
];

const loggedOnAt = Date.now();
const clockTime = (ms: number) => new Date(ms).toISOString().slice(11, 19);
function LanStatus() {
  const [now, setNow] = useState(Date.now);
  useEffect(() => {
    const t = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(t);
  }, []);
  const secs = Math.floor((now - loggedOnAt) / 1000);
  return (
    <div className="lan-status">
      <fieldset>
        <legend>Connection</legend>
        <dl className="facts">
          <dt>Status:</dt>
          <dd>Connected</dd>
          <dt>Duration:</dt>
          <dd>{clockTime(now - loggedOnAt)}</dd>
          <dt>Speed:</dt>
          <dd>100.0 Mbps</dd>
        </dl>
      </fieldset>
      <fieldset>
        <legend>Activity</legend>
        <div className="lan-activity">
          <span>Sent</span>
          <Icon name="network" size={48} />
          <span>Received</span>
          <span>{(431 + secs * 3).toLocaleString("en-US")}</span>
          <span>Packets</span>
          <span>{(518 + secs * 4).toLocaleString("en-US")}</span>
        </div>
      </fieldset>
    </div>
  );
}
export const showLanStatus = () =>
  void customBox({ title: "Local Area Connection Status", buttons: ["Close"], body: <LanStatus /> });
const CONNECTIONS = [item("lan", "Local Area Connection", "network", "LAN or High-Speed Internet", showLanStatus)];
const FAX = [
  item("fax", "Fax", "printer", "0 documents", () =>
    msgBox("There are no documents in the print queue.", { title: "Fax" }),
  ),
];

/** Control Panel's icons, by the app each one opens. */
export const APPLETS: Record<string, VirtualItem> = Object.fromEntries(
  (
    [
      [
        "access",
        "Accessibility Options",
        "accessibility",
        "Adjust your computer settings for vision, hearing, and mobility.",
      ],
      ["appwiz", "Add or Remove Programs", "addremove", "Install or remove programs and Windows components."],
      ["timedate", "Date and Time", "datetime", "Set the date, time, and time zone for your computer."],
      [
        "display",
        "Display",
        "display",
        "Change the appearance of your desktop, such as the background, screen saver, colors, font sizes, and screen resolution.",
      ],
      [
        "folderopts",
        "Folder Options",
        "folders",
        "Customize the display of files and folders, change file associations, and make network files available offline.",
      ],
      [NETWORK, "Network Connections", "network-places", "Connects to other computers, networks, and the Internet."],
      [
        PRINTERS,
        "Printers and Faxes",
        "printer",
        "Shows installed printers and fax printers and helps you add new ones.",
      ],
      [
        "wscui",
        "Security Center",
        "security",
        "View your current security status and access important settings to help protect your computer.",
      ],
      [
        "mmsys",
        "Sounds and Audio Devices",
        "sounds",
        "Change the sound scheme for your computer, or configure the settings for your speakers and recording devices.",
      ],
      [
        "sysdm",
        "System",
        "computer",
        "See information about your computer system, and change settings for hardware, performance, and automatic updates.",
      ],
      [
        "nusrmgr",
        "User Accounts",
        "users",
        "Change user account settings and passwords for people who share this computer.",
      ],
    ] as const
  ).map(([id, name, icon, about]) => [
    id,
    item(
      `cp:${id}`,
      name,
      icon,
      about,
      id === NETWORK || id === PRINTERS
        ? () => void useWindows.getState().open("explorer", { folderId: id })
        : open(id),
      about,
    ),
  ]),
);

export interface Category {
  id: string; // also Explorer's location, prefixed with "control:"
  title: string;
  icon: string;
  tasks: [label: string, app: string, page?: string][];
  applets: string[];
}
/** Control Panel's Category View. A category without tasks opens its only applet straight away. */
export const CATEGORIES: Category[] = [
  {
    id: "appearance",
    title: "Appearance and Themes",
    icon: "appearance",
    tasks: [
      ["Change the computer's theme", "display", "Themes"],
      ["Change the desktop background", "display", "Desktop"],
      ["Choose a screen saver", "display", "Screen Saver"],
      ["Change the screen resolution", "display", "Settings"],
    ],
    applets: ["display", "folderopts"],
  },
  {
    id: "printers",
    title: "Printers and Other Hardware",
    icon: "printer",
    tasks: [["View installed printers or fax printers", PRINTERS]],
    applets: [PRINTERS],
  },
  {
    id: "network",
    title: "Network and Internet Connections",
    icon: "earth",
    tasks: [["View or change your Internet connection", NETWORK]],
    applets: [NETWORK],
  },
  { id: "users", title: "User Accounts", icon: "users", tasks: [], applets: ["nusrmgr"] },
  { id: "programs", title: "Add or Remove Programs", icon: "addremove", tasks: [], applets: ["appwiz"] },
  {
    id: "regional",
    title: "Date, Time, Language, and Regional Options",
    icon: "datetime",
    tasks: [["Change the date and time", "timedate"]],
    applets: ["timedate"],
  },
  {
    id: "sounds",
    title: "Sounds, Speech, and Audio Devices",
    icon: "sounds",
    tasks: [
      ["Adjust the system volume", "mmsys", "Volume"],
      ["Change the sound scheme", "mmsys", "Sounds"],
    ],
    applets: ["mmsys"],
  },
  {
    id: "access",
    title: "Accessibility Options",
    icon: "accessibility",
    tasks: [["Adjust the contrast for text and colors on your screen", "access", "Display"]],
    applets: ["access"],
  },
  {
    id: "performance",
    title: "Performance and Maintenance",
    icon: "performance",
    tasks: [
      ["See basic information about your computer", "sysdm", "General"],
      ["Change how Windows is updated", "sysdm", "Automatic Updates"],
    ],
    applets: ["sysdm"],
  },
  { id: "security", title: "Security Center", icon: "security", tasks: [], applets: ["wscui"] },
];
export const categoryOf = (loc: string) => CATEGORIES.find((c) => `${CONTROL}:${c.id}` === loc);

/** What each virtual folder lists. My Computer mixes these with real folders, so Explorer builds it itself. */
export const CONTENTS: Record<string, FsNode[]> = {
  [CONTROL]: Object.values(APPLETS).sort((a, b) => a.name.localeCompare(b.name)),
  [PRINTERS]: FAX,
  [NETWORK]: CONNECTIONS,
  [NETPLACES]: [],
};
/** Folders XP shows by name rather than by path: id → [name, icon]. */
export const VIRTUAL_NAMES: Record<string, [name: string, icon: string]> = {
  [MY_COMPUTER]: ["My Computer", "computer"],
  [CONTROL]: ["Control Panel", "control"],
  [PRINTERS]: ["Printers and Faxes", "printer"],
  [NETWORK]: ["Network Connections", "network-places"],
  [NETPLACES]: ["My Network Places", "network-places"],
  [SEARCH]: ["Search Results", "search"],
  ...Object.fromEntries(CATEGORIES.map((c) => [`${CONTROL}:${c.id}`, [c.title, c.icon]])),
};

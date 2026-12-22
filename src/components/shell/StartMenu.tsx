import { useState } from "react";
import { useShallow } from "zustand/react/shallow";
import { apps } from "../../lib/registry";
import { BIN, DOCS, PICS, useFs } from "../../store/fs";
import { useSettings } from "../../store/settings";
import { useWindows, type WinProps } from "../../store/windows";
import { MenuList, type MenuItem } from "./ContextMenu";
import { MY_COMPUTER, PRINTERS, SEARCH, displayName, iconFor, openNode } from "../../lib/files";
import { openEndDialog } from "./Session";
import { Icon, cls } from "../../lib/ui";

type Entry = { label: string; icon: string; app: string; props?: WinProps; sub?: string; bold?: boolean; tip?: string };

const PINNED: Entry[] = [
  { label: "Internet", sub: "Internet Explorer", icon: "globe", app: "iexplore", bold: true },
  { label: "E-mail", sub: "Outlook Express", icon: "oe", app: "msimn", bold: true },
];
const DEFAULT_FREQUENT = ["wmplayer", "msnmsgr", "notepad", "mspaint", "sol", "calc"];
const folder = (label: string, icon: string, folderId: string, tip: string): Entry => ({
  label,
  icon,
  app: "explorer",
  props: { folderId },
  bold: true,
  tip,
});
const PLACES: (Entry | "-" | "recent")[] = [
  folder(
    "My Documents",
    "documents",
    DOCS,
    "Opens the My Documents folder, where you can store letters, reports, notes, and other kinds of documents.",
  ),
  "recent",
  folder(
    "My Pictures",
    "folder-pics",
    PICS,
    "Opens the My Pictures folder, where you can store digital photos, images, and graphic files.",
  ),
  folder(
    "My Music",
    "folder-music",
    "music",
    "Opens the My Music folder, where you can store music and other audio files.",
  ),
  folder(
    "My Computer",
    "computer",
    MY_COMPUTER,
    "Gives access to, and information about, disk drives, cameras, scanners, and other hardware connected to your computer.",
  ),
  "-",
  {
    label: "Control Panel",
    icon: "control",
    app: "control",
    tip: "Provides options for you to customize the appearance and functionality of your computer, add or remove programs, and set up network connections and user accounts.",
  },
  {
    label: "Set Program Access and Defaults",
    icon: "addremove",
    app: "appwiz",
    props: { page: "Set Program Access and Defaults" },
    tip: "Choose default programs for certain activities, such as Web browsing and sending e-mail.",
  },
  {
    label: "Printers and Faxes",
    icon: "printer",
    app: "explorer",
    props: { folderId: PRINTERS },
    tip: "Shows installed printers and fax printers and helps you add new ones.",
  },
  "-",
  {
    label: "Help and Support",
    icon: "help",
    app: "helpctr",
    tip: "Opens a central location for Help topics, tutorials, troubleshooting, and other support services.",
  },
  {
    label: "Search",
    icon: "search",
    app: "explorer",
    props: { folderId: MY_COMPUTER, page: SEARCH },
    tip: "Opens a window where you can pick search options and work with search results.",
  },
  { label: "Run...", icon: "run", app: "run", tip: "Opens a program, folder, document, or Web site." },
];

type Group = { group: string; items: Program[] };
type Program = string | Group;
const PROGRAMS: (Program | "-")[] = [
  "appwiz",
  "-",
  {
    group: "Accessories",
    items: [
      { group: "Accessibility", items: ["access"] },
      { group: "Entertainment", items: ["mmsys", "wmplayer"] },
      { group: "System Tools", items: ["wscui", "sysdm", "taskmgr"] },
      "calc",
      "cmd",
      "notepad",
      "mspaint",
      "explorer",
      "wordpad",
    ],
  },
  { group: "Games", items: ["winmine", "sol"] },
  { group: "Startup", items: [] },
  "iexplore",
  "msimn",
  "wmplayer",
  "msnmsgr",
];
// Shortcuts whose Start menu name differs from the window's title.
const NAMES: Record<string, string> = {
  appwiz: "Set Program Access and Defaults",
  msnmsgr: "MSN Messenger 7.5",
  mmsys: "Volume Control",
  sysdm: "System Information",
  wscui: "Security Center",
  taskmgr: "Task Manager",
  access: "Accessibility Options",
};

export function StartMenu({ close }: { close: () => void }) {
  const { userName, userIcon, recent, recentDocs, update } = useSettings(
    useShallow((s) => ({
      userName: s.userName,
      userIcon: s.userIcon,
      recent: s.recent,
      recentDocs: s.recentDocs,
      update: s.update,
    })),
  );
  const nodes = useFs((s) => s.nodes);
  const [flyout, setFlyout] = useState<"programs" | "recent" | null>(null);
  const launch = (app: string, props?: WinProps, program = false) => {
    close();
    useWindows.getState().open(app, props);
    // The left column lists the programs used most recently, like XP's frequent list.
    if (program) update({ recent: [app, ...recent.filter((a) => a !== app)].slice(0, 6) });
  };
  const end = (dialog: "logoff" | "shutdown") => {
    close();
    openEndDialog(dialog);
  };
  const program = (p: Program | "-"): MenuItem =>
    p === "-"
      ? "-"
      : typeof p === "string"
        ? { label: NAMES[p] ?? apps[p]!.title, icon: apps[p]!.icon, onClick: () => launch(p, undefined, true) }
        : { label: p.group, icon: "folder", items: p.items.map(program) };
  const documents = recentDocs
    .map((id) => nodes[id])
    .filter((n) => n && n.parentId !== BIN)
    .map((n): MenuItem => ({ label: displayName(n!), icon: iconFor(n!), onClick: () => openNode(n!) }));
  // Recently used programs first; the defaults fill any gaps so the column never looks empty.
  const frequent = [...new Set([...recent, ...DEFAULT_FREQUENT])]
    .filter((id) => apps[id] && !PINNED.some((p) => p.app === id))
    .slice(0, 6);
  const row = (e: Entry, size: number, isProgram = false) => (
    <li
      key={e.label}
      className={cls("start-item", e.bold && "bold")}
      title={e.tip}
      onMouseEnter={() => setFlyout(null)}
      onClick={() => launch(e.app, e.props, isProgram)}
    >
      <Icon name={e.icon} size={size} />
      <span>
        {e.label}
        {e.sub && <small>{e.sub}</small>}
      </span>
    </li>
  );
  return (
    <div className="start-menu">
      <header>
        <Icon name={userIcon} size={48} />
        <b>{userName}</b>
      </header>
      <div className="start-body">
        <ul className="start-left">
          {PINNED.map((p) => row(p, 32, true))}
          <li className="sep" />
          {frequent.map((id) => row({ label: NAMES[id] ?? apps[id]!.title, icon: apps[id]!.icon, app: id }, 32, true))}
          <li className="grow" />
          <li className="sep" />
          <li
            className={cls("all-programs", flyout === "programs" && "open")}
            onMouseEnter={() => setFlyout("programs")}
            onClick={() => setFlyout("programs")}
          >
            <b>All Programs</b>
            <span className="go-arrow" />
            {flyout === "programs" && <MenuList items={PROGRAMS.map(program)} onPick={close} nested />}
          </li>
        </ul>
        <ul className="start-right">
          {PLACES.map((e, i) =>
            e === "-" ? (
              <li key={i} className="sep" />
            ) : e === "recent" ? (
              <li
                key={i}
                className={cls("start-item bold has-sub", flyout === "recent" && "open")}
                onMouseEnter={() => setFlyout("recent")}
                onClick={() => setFlyout("recent")}
              >
                <Icon name="folder-recent" size={24} />
                <span>My Recent Documents</span>
                {flyout === "recent" && (
                  <MenuList
                    items={documents.length ? documents : [{ label: "(Empty)", disabled: true }]}
                    onPick={close}
                    nested
                  />
                )}
              </li>
            ) : (
              row(e, 24)
            ),
          )}
        </ul>
      </div>
      <footer>
        <button onClick={() => end("logoff")}>
          <Icon name="logoff" size={24} />
          Log Off
        </button>
        <button onClick={() => end("shutdown")}>
          <Icon name="shutdown" size={24} />
          Turn Off Computer
        </button>
      </footer>
    </div>
  );
}

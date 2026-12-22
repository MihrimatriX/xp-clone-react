import { useWindows } from "../store/windows";
import { useSettings } from "../store/settings";
import { systemTime } from "./clock";
import { COMPUTER_NAME, DISK_SIZE, diskUsed } from "./machine";
import { processes } from "./taskmgr";
import { childrenOf, findChild, pathOf, resolvePath, useFs, type FsNode } from "../store/fs";

export const HOME_DIR = "user"; // C:\Documents and Settings\User, where XP's prompt starts
export const BANNER = ["Microsoft Windows XP [Version 5.1.2600]", "(C) Copyright 1985-2001 Microsoft Corp.", ""];
interface Result {
  out: string[];
  cwd?: string;
  clear?: boolean;
  color?: string; // `color 0a`: two digits for background and text
  title?: string;
  power?: "logoff" | "shutdown" | "restart";
  exit?: boolean;
  start?: string; // `start x`: the UI opens it through the shell
  tryRun?: string; // unknown command: the UI tries it as a program or file name before giving up
}

const HELP: [string, string][] = [
  ["CD", "Displays the name of or changes the current directory."],
  ["CLS", "Clears the screen."],
  ["COLOR", "Sets the default console foreground and background colors."],
  ["COPY", "Copies one or more files to another location."],
  ["DATE", "Displays the date."],
  ["DEL", "Deletes one or more files."],
  ["DIR", "Displays a list of files and subdirectories in a directory."],
  ["ECHO", "Displays messages."],
  ["EXIT", "Quits the CMD.EXE program (command interpreter)."],
  ["HELP", "Provides Help information for Windows commands."],
  ["MD", "Creates a directory."],
  ["MOVE", "Moves one or more files from one directory to another directory."],
  ["RD", "Removes a directory."],
  ["REN", "Renames a file or files."],
  ["START", "Starts a separate window to run a specified program or command."],
  ["TIME", "Displays the system time."],
  ["TITLE", "Sets the window title for a CMD.EXE session."],
  ["TREE", "Graphically displays the directory structure of a path."],
  ["TYPE", "Displays the contents of a text file."],
  ["VER", "Displays the Windows version."],
  ["VOL", "Displays a disk volume label and serial number."],
];
/** The sixteen console colors, by the hex digit `color` knows them by. */
export const CONSOLE_COLORS = (
  "#000000 #000080 #008000 #008080 #800000 #800080 #808000 #c0c0c0 " +
  "#808080 #0000ff #00ff00 #00ffff #ff0000 #ff00ff #ffff00 #ffffff"
).split(" ");
const VOLUME = [" Volume in drive C has no label.", " Volume Serial Number is 4C2F-1A07"];
const SYNTAX = "The syntax of the command is incorrect.";
/** Splits arguments at spaces, keeping "quoted names" together. */
const words = (s: string) => [...s.matchAll(/"([^"]*)"|(\S+)/g)].map((m) => m[1] ?? m[2]!);
const NO_PATH = "The system cannot find the path specified.",
  NO_FILE = "The system cannot find the file specified.";
const fs = () => useFs.getState();
const two = (n: number) => String(n).padStart(2, "0");
const stamp = (t: number) => {
  const d = new Date(t),
    h = d.getHours();
  return `${two(d.getMonth() + 1)}/${two(d.getDate())}/${d.getFullYear()}  ${two(h % 12 || 12)}:${two(d.getMinutes())} ${h < 12 ? "AM" : "PM"}`;
};
const num = (n: number) => n.toLocaleString("en-US");

/** XP's DIR listing of `folder`, or of just `only` when a file was named. */
function dir(folder: FsNode, only?: FsNode): string[] {
  const nodes = fs().nodes;
  const kids = only ? [only] : childrenOf(nodes, folder.id).sort((a, b) => a.name.localeCompare(b.name));
  const files = kids.filter((n) => n.type === "file"),
    bytes = files.reduce((s, n) => s + n.content.length, 0);
  const dots = !only && folder.parentId ? [".", ".."].map((name) => ({ ...folder, name })) : [];
  return [
    ...VOLUME,
    "",
    ` Directory of ${pathOf(nodes, folder.id)}`,
    "",
    ...[...dots, ...kids].map((n) =>
      n.type === "folder"
        ? `${stamp(n.mtime)}    <DIR>          ${n.name}`
        : `${stamp(n.mtime)} ${num(n.content.length).padStart(17)} ${n.name}`,
    ),
    `${String(files.length).padStart(16)} File(s) ${num(bytes).padStart(14)} bytes`,
    `${String(dots.length + kids.length - files.length).padStart(16)} Dir(s)  ${num(DISK_SIZE - diskUsed(nodes)).padStart(14)} bytes free`,
  ];
}

/** TREE: the folders below `id`, drawn with box characters. */
function tree(id: string, indent = ""): string[] {
  const folders = childrenOf(fs().nodes, id)
    .filter((n) => n.type === "folder")
    .sort((a, b) => a.name.localeCompare(b.name));
  return folders.flatMap((n, i) => {
    const last = i === folders.length - 1;
    return [`${indent}${last ? "└" : "├"}───${n.name}`, ...tree(n.id, `${indent}${last ? "    " : "│   "}`)];
  });
}

/** Runs one command line against the virtual disk. Pure apart from the file system store. */
export function exec(line: string, cwd: string): Result {
  const m = line.trim().match(/^([^\s\\/.]+)(.*)$/); // "cd.." and "cd\" work without a space, like DOS
  if (!m) return { out: [] };
  const cmd = m[1]!.toLowerCase(),
    raw = m[2]!.trim(),
    arg = raw.replace(/^"(.*)"$/, "$1");
  const nodes = fs().nodes,
    at = (p: string) => nodes[resolvePath(nodes, p, cwd) ?? ""];
  const attempt = (fn: () => void, error = "Access is denied."): string[] => {
    try {
      fn();
      return [];
    } catch {
      return [error];
    }
  };
  switch (cmd) {
    case "help":
      return {
        out: [
          "For more information on a specific command, type HELP command-name",
          ...HELP.filter(([c]) => !arg || c === arg.toUpperCase()).map(([c, d]) => c.padEnd(9) + d),
        ].slice(arg ? 1 : 0),
      };
    case "cls":
      return { out: [], clear: true };
    case "exit":
      return { out: [], exit: true };
    case "ver":
      return { out: ["", BANNER[0]!] };
    case "echo":
      return { out: [raw === "" ? "ECHO is on." : raw.replace(/^\./, "")] };
    case "date":
      return {
        out: [
          `The current date is: ${systemTime().toLocaleDateString("en-US", { weekday: "short", month: "2-digit", day: "2-digit", year: "numeric" }).replace(",", "")}`,
        ],
      };
    case "time":
      return {
        out: [
          `The current time is: ${systemTime().toLocaleTimeString("en-GB")}.${two((systemTime().getMilliseconds() / 10) | 0)}`,
        ],
      };
    case "start":
      return { out: [], start: arg };
    case "cd":
    case "chdir": {
      if (!arg) return { out: [pathOf(nodes, cwd)] };
      const n = at(arg);
      return n?.type === "folder" ? { out: [], cwd: n.id } : { out: [n ? "The directory name is invalid." : NO_PATH] };
    }
    case "dir": {
      const n = arg ? at(arg) : nodes[cwd];
      return { out: n?.type === "folder" ? dir(n) : n ? dir(nodes[n.parentId ?? ""]!, n) : ["File Not Found"] };
    }
    case "md":
    case "mkdir": {
      if (!arg) return { out: ["The syntax of the command is incorrect."] };
      const cut = arg.search(/[\\/][^\\/]*$/),
        parent = cut < 0 ? nodes[cwd] : at(arg.slice(0, cut) || "\\"),
        name = arg.slice(cut + 1);
      if (!parent || parent.type !== "folder") return { out: [NO_PATH] };
      if (findChild(nodes, parent.id, name)) return { out: [`A subdirectory or file ${arg} already exists.`] };
      const bad = "The filename, directory name, or volume label syntax is incorrect.";
      return { out: attempt(() => fs().create(parent.id, name, "folder"), bad) };
    }
    case "rd":
    case "rmdir": {
      const n = at(arg);
      if (!n) return { out: [NO_FILE] };
      if (n.type !== "folder") return { out: ["The directory name is invalid."] };
      if (childrenOf(nodes, n.id).length) return { out: ["The directory is not empty."] };
      return { out: attempt(() => fs().remove([n.id], true)) };
    }
    case "del":
    case "erase": {
      const n = at(arg);
      if (!n) return { out: [`Could Not Find ${pathOf(nodes, cwd).replace(/\\$/, "")}\\${arg}`] };
      return { out: n.type === "folder" ? ["Access is denied."] : attempt(() => fs().remove([n.id], true)) };
    }
    case "color":
      return /^([0-9a-f]{2})?$/i.test(arg) && !/^(.)\1$/.test(arg)
        ? { out: [], color: arg || "07" }
        : { out: ["Sets the default console foreground and background colors.", "", "COLOR [attr]"] };
    case "title":
      return { out: [], title: raw };
    case "vol":
      return { out: VOLUME };
    case "hostname":
      return { out: [COMPUTER_NAME.toLowerCase()] };
    case "path":
      return { out: ["PATH=C:\\WINDOWS\\system32;C:\\WINDOWS;C:\\WINDOWS\\System32\\Wbem"] };
    case "tree": {
      const n = arg ? at(arg) : nodes[cwd];
      if (n?.type !== "folder") return { out: [`Invalid path - ${arg}`, "No subfolders exist"] };
      const rows = tree(n.id);
      return {
        out: [
          "Folder PATH listing",
          "Volume serial number is 4C2F-1A07",
          pathOf(nodes, n.id),
          ...(rows.length ? rows : ["No subfolders exist", ""]),
        ],
      };
    }
    case "copy":
    case "move": {
      const [from, to = "."] = words(raw);
      const n = from && at(from),
        target = at(to);
      if (!from) return { out: [SYNTAX] };
      if (!n) return { out: [NO_FILE] };
      if (cmd === "copy" && n.type === "folder") return { out: [NO_FILE] };
      const done = cmd === "copy" ? "        1 file(s) copied." : "";
      if (target?.type === "folder") {
        const failed = attempt(
          () => void (cmd === "copy" ? fs().copy([n.id], target.id) : fs().move([n.id], target.id)),
        );
        return { out: failed.length ? failed : [done].filter(Boolean) };
      }
      // A new name instead of a folder.
      const cut = to.search(/[\\/][^\\/]*$/),
        parent = cut < 0 ? nodes[cwd] : at(to.slice(0, cut) || "\\");
      if (parent?.type !== "folder") return { out: [NO_PATH] };
      const failed = attempt(() => {
        if (target) fs().write(target.id, n.content);
        else fs().create(parent.id, to.slice(cut + 1), "file", n.content);
        if (cmd === "move" && target?.id !== n.id) fs().remove([n.id], true);
      });
      return { out: failed.length ? failed : [done].filter(Boolean) };
    }
    case "ren":
    case "rename": {
      const [from, to] = words(raw);
      const n = from && at(from);
      if (!from || !to) return { out: [SYNTAX] };
      if (!n) return { out: [NO_FILE] };
      return {
        out: attempt(() => fs().rename(n.id, to), "A duplicate file name exists, or the file cannot be found."),
      };
    }
    case "ipconfig":
      return {
        out: [
          "",
          "Windows IP Configuration",
          "",
          "",
          "Ethernet adapter Local Area Connection:",
          "",
          "        Connection-specific DNS Suffix  . :",
          "        IP Address. . . . . . . . . . . . : 192.168.1.100",
          "        Subnet Mask . . . . . . . . . . . : 255.255.255.0",
          "        Default Gateway . . . . . . . . . : 192.168.1.1",
        ],
      };
    case "tasklist": {
      const list = processes(useWindows.getState().wins, useSettings.getState().userName);
      return {
        out: [
          "",
          "Image Name                   PID Session Name     Session#    Mem Usage",
          "========================= ====== ================ ======== ============",
          ...list.map(
            (p) =>
              `${p.image.padEnd(25)} ${String(p.pid).padStart(6)} ${"Console".padEnd(16)} ${"0".padStart(8)} ${`${num(p.mem)} K`.padStart(12)}`,
          ),
        ],
      };
    }
    case "shutdown": {
      const power = { l: "logoff", s: "shutdown", r: "restart" } as const;
      const flag = /^[-/]([lsr])\b/i.exec(arg)?.[1]?.toLowerCase() as keyof typeof power | undefined;
      return flag
        ? { out: [], power: power[flag] }
        : {
            out: [
              "Usage: shutdown [-l | -s | -r]",
              "",
              "        -l    Log off",
              "        -s    Shutdown the computer",
              "        -r    Shutdown and restart the computer",
            ],
          };
    }
    case "type": {
      const n = at(arg);
      return { out: !n ? [NO_FILE] : n.type === "folder" ? ["Access is denied."] : n.content.split("\n") };
    }
  }
  return {
    out: [
      `'${line.trim().split(/\s+/)[0]}' is not recognized as an internal or external command,`,
      "operable program or batch file.",
    ],
    tryRun: line.trim(),
  };
}

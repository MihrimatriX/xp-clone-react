import type { DragEvent, KeyboardEvent } from "react";
import { create } from "zustand";
import { diskUsed, DISK_SIZE, formatBytes } from "./machine";
import { insertDisk, isVirtual } from "./places";
import { appForExt, appToEdit, apps } from "./registry";
import {
  BIN,
  DESKTOP,
  DOCS,
  ROOT,
  SHARED,
  childrenOf,
  extOf,
  findChild,
  resolvePath,
  useFs,
  type FsNode,
} from "../store/fs";
import { FOLDER_ICONS } from "../store/seed";
import { useSettings } from "../store/settings";
import { useWindows, type WinProps } from "../store/windows";
import type { MenuItem } from "../components/shell/ContextMenu";
import { confirmBox, msgBox } from "../components/shell/MessageBox";

export { CONTROL, MY_COMPUTER, NETPLACES, NETWORK, PRINTERS, SEARCH } from "./places";
const fs = () => useFs.getState();
const open = (appId: string, props?: WinProps) => useWindows.getState().open(appId, props);

const TYPES: Record<string, string> = {
  exe: "Application",
  txt: "Text Document",
  log: "Text Document",
  ini: "Configuration Settings",
  bat: "MS-DOS Batch File",
  png: "PNG Image",
  jpg: "JPEG Image",
  jpeg: "JPEG Image",
  bmp: "Bitmap Image",
  gif: "GIF Image",
  svg: "SVG Image",
  rtf: "Rich Text Document",
  tune: "Tune File",
  mp3: "MP3 Audio",
  wav: "Wave Sound",
  ogg: "OGG Audio",
  lnk: "Shortcut",
};
// Document icons by the app that opens them.
const FILE_ICONS: Record<string, string> = {
  notepad: "file-txt",
  imgview: "file-img",
  wordpad: "file-doc",
  wmplayer: "file-music",
};
export const isShortcut = (n: FsNode) => n.type === "file" && extOf(n.name) === "lnk";
/** What a shortcut points at. It holds the id, so moving or renaming the target doesn't break it. */
export const targetOf = (n: FsNode): FsNode | undefined => fs().nodes[n.content];
const programOf = (n: FsNode) => n.name.slice(0, -4).toLowerCase(); // "calc.exe" runs the app "calc"
/** The icon's name; a shortcut's also carries the class that draws the little arrow. */
export function iconFor(n: FsNode): string {
  if (isVirtual(n)) return n.icon;
  if (isShortcut(n)) {
    const target = targetOf(n);
    return `${target && !isShortcut(target) ? iconFor(target) : "file"} shortcut`;
  }
  if (n.type === "file" && extOf(n.name) === "exe") return apps[programOf(n)]?.icon ?? "app";
  if (n.type === "file" && ["ini", "bat"].includes(extOf(n.name))) return "file-ini";
  const app = n.type === "file" && appForExt(extOf(n.name))?.id;
  return FOLDER_ICONS[n.id] ?? (n.type === "folder" ? "folder" : (FILE_ICONS[app || ""] ?? "file"));
}
export function typeOf(n: FsNode) {
  if (isVirtual(n)) return n.kind;
  const ext = extOf(n.name);
  return n.id === ROOT
    ? "Local Disk"
    : n.parentId === null
      ? "System Folder"
      : n.type === "folder"
        ? "File Folder"
        : (TYPES[ext] ?? (ext ? `${ext.toUpperCase()} File` : "File"));
}
export const sizeOf = (n: FsNode) =>
  n.type === "file" && !isVirtual(n) ? `${Math.ceil(n.content.length / 1024).toLocaleString("en-US")} KB` : "";
/**
 * A file's name as Explorer shows it: known extensions stay hidden unless Folder Options says otherwise.
 * A shortcut never shows its own.
 */
export const displayName = (n: FsNode) =>
  isShortcut(n) || (n.type === "file" && useSettings.getState().hideExt && TYPES[extOf(n.name)])
    ? n.name.replace(/\.[^.]*$/, "")
    : n.name;
export const driveSpace = () => {
  const used = diskUsed(fs().nodes);
  return { used, free: DISK_SIZE - used, total: DISK_SIZE, text: `Free Space: ${formatBytes(DISK_SIZE - used)}` };
};
export const dateOf = (t: number) =>
  new Date(t).toLocaleString("en-US", { dateStyle: "short", timeStyle: "short" }).replace(",", "");

export const newItems = (create: (name: string, type: FsNode["type"]) => void): MenuItem[] => [
  { label: "Folder", icon: "folder", onClick: () => create("New Folder", "folder") },
  "-",
  { label: "Bitmap Image", icon: "file-img", onClick: () => create("New Bitmap Image.bmp", "file") },
  { label: "Rich Text Document", icon: "file-doc", onClick: () => create("New Rich Text Document.rtf", "file") },
  { label: "Text Document", icon: "file-txt", onClick: () => create("New Text Document.txt", "file") },
];

export type SortKey = "name" | "size" | "type" | "modified";
export const SORT_LABELS: Record<SortKey, string> = { name: "Name", size: "Size", type: "Type", modified: "Modified" };
const collator = new Intl.Collator(undefined, { numeric: true });
export function sortNodes(list: FsNode[], key: SortKey, desc = false) {
  // Sizes and times are whole numbers, which the numeric collator already orders by value.
  const by = (n: FsNode) =>
    String(key === "size" ? n.content.length : key === "modified" ? n.mtime : key === "type" ? typeOf(n) : n.name);
  // Folders always stay on top, whatever the order.
  return [...list].sort(
    (a, b) =>
      (a.type === b.type ? 0 : a.type === "folder" ? -1 : 1) || collator.compare(by(a), by(b)) * (desc ? -1 : 1),
  );
}

export const openFolder = (folderId: string) => open("explorer", { folderId });
export function openNode(n: FsNode) {
  if (isVirtual(n)) return n.run();
  if (isShortcut(n)) return void followShortcut(n);
  if (n.type === "folder") return openFolder(n.id);
  if (extOf(n.name) === "exe" && run(programOf(n))) return;
  const { recentDocs, update } = useSettings.getState();
  update({ recentDocs: [n.id, ...recentDocs.filter((id) => id !== n.id)].slice(0, 15) });
  const app = appForExt(extOf(n.name));
  if (app) open(app.id, { fileId: n.id });
  else
    msgBox(
      `Windows cannot open this file:\n\nFile: ${n.name}\n\nTo open this file, Windows needs to know what program created it.`,
      { kind: "warning" },
    );
}

async function followShortcut(n: FsNode) {
  const target = targetOf(n);
  if (target && target.parentId !== BIN) return openNode(target);
  const text = `The item that the shortcut '${displayName(n)}' refers to has been changed or moved, so this shortcut will no longer work properly.\n\nDo you want to delete this shortcut?`;
  if (await confirmBox(text, "Problem with Shortcut", "warning"))
    attempt("Error Deleting File", () => fs().remove([n.id]));
}
/** "Create Shortcut", "Paste Shortcut" and "Send To > Desktop". A shortcut to a shortcut is just a copy of it. */
export const createShortcuts = (ids: string[], to: string) =>
  attempt("Unable to Create Shortcut", () => {
    for (const id of ids) {
      const n = fs().nodes[id];
      if (!n) continue;
      const shown = displayName(n).replace(/[\\/:*?"<>|]/g, ""); // "Local Disk (C:)"
      let name = `Shortcut to ${shown}.lnk`;
      for (let i = 2; findChild(fs().nodes, to, name); i++) name = `Shortcut (${i}) to ${shown}.lnk`;
      fs().create(to, name, "file", isShortcut(n) ? n.content : n.id);
    }
  });

// Other names the same programs answer to in Start > Run.
const ALIASES: Record<string, string> = {
  desk: "display",
  pbrush: "mspaint",
  write: "wordpad",
  sndvol32: "mmsys",
  msinfo32: "sysdm",
};

/** Opens an app name, URL or path — what Start > Run and `start` in Command Prompt accept. */
export function run(command: string) {
  const c = command.trim(),
    typed = c.toLowerCase().replace(/\.(exe|cpl|msc)$/, ""),
    id = ALIASES[typed] ?? typed;
  const node = fs().nodes[resolvePath(fs().nodes, c) ?? ""];
  if (apps[id] && !apps[id].internal) open(id);
  else if (/^(https?:\/\/|www\.)/i.test(c) && apps.iexplore) open("iexplore", { url: c });
  else if (node) openNode(node);
  else return false;
  return true;
}
/** Run dialog flavor: shows XP's "cannot find" error on failure. */
export async function runOrComplain(command: string) {
  const c = command.trim();
  if (run(c)) return true;
  await msgBox(`Windows cannot find '${c}'. Make sure you typed the name correctly, and then try again.`, {
    title: c,
    kind: "error",
  });
  return false;
}

export const useClipboard = create<{ ids: string[]; cut: boolean }>(() => ({ ids: [], cut: false }));

export async function attempt(title: string, fn: () => void) {
  try {
    fn();
  } catch (e) {
    await msgBox(e instanceof Error ? e.message : String(e), { title, kind: "error" });
  }
}
export const renameNode = (id: string, name: string) =>
  attempt("Error Renaming File or Folder", () => fs().rename(id, name));
export const moveNodes = (ids: string[], to: string) =>
  attempt("Error Moving File or Folder", () => (to === BIN ? fs().remove(ids) : fs().move(ids, to)));
/** "Copy this file" and "Move this file" in the task pane, after the user picked a folder. */
export const copyNodes = (ids: string[], to: string) =>
  attempt("Error Copying File or Folder", () => void fs().copy(ids, to));
export function paste(to: string) {
  const { ids, cut } = useClipboard.getState();
  if (!ids.length) return;
  attempt(cut ? "Error Moving File or Folder" : "Error Copying File or Folder", () => {
    if (!cut) return void fs().copy(ids, to);
    fs().move(ids, to);
    useClipboard.setState({ ids: [] });
  });
}
export async function deleteNodes(ids: string[]) {
  const first = fs().nodes[ids[0] ?? ""];
  if (!first) return;
  const many = ids.length > 1,
    folder = !many && first.type === "folder";
  const what = many ? `these ${ids.length} items` : `'${isShortcut(first) ? displayName(first) : first.name}'`;
  const text =
    first.parentId === BIN
      ? `Are you sure you want to delete ${what}?`
      : folder
        ? `Are you sure you want to remove the folder '${first.name}' and move all its contents to the Recycle Bin?`
        : `Are you sure you want to send ${what} to the Recycle Bin?`;
  const title = many ? "Confirm Multiple File Delete" : folder ? "Confirm Folder Delete" : "Confirm File Delete";
  if (await confirmBox(text, title)) attempt("Error Deleting File or Folder", () => fs().remove(ids));
}
export async function emptyBin() {
  const n = childrenOf(fs().nodes, BIN).length;
  const what = n === 1 ? "this item" : `these ${n} items`;
  if (n && (await confirmBox(`Are you sure you want to delete ${what}?`, "Confirm Multiple File Delete")))
    fs().emptyBin();
}

/** "Edit" (Paint for pictures) and "Set as Desktop Background", where they apply. */
function editItems(n: FsNode): MenuItem[] {
  if (n.type !== "file") return [];
  const editor = appToEdit(extOf(n.name));
  const out: MenuItem[] = editor ? [{ label: "Edit", onClick: () => open(editor.id, { fileId: n.id }) }] : [];
  if (editor?.id === "mspaint") out.push({ label: "Set as Desktop Background", onClick: () => setWallpaper(n) });
  return out;
}
export function setWallpaper(n: FsNode) {
  useSettings.getState().update({ wallpaper: n.name, wallpaperImage: n.content, wallpaperPos: "stretch" });
}

export function showProperties(fileId: string) {
  const n = fs().nodes[fileId];
  open("fileprops", { fileId, page: n && isShortcut(n) ? "Shortcut" : undefined });
}

/** Right-click menu for files and folders, shared by the desktop and Explorer. */
export function nodeMenu(n: FsNode, sel: string[], rename: () => void): MenuItem[] {
  if (isVirtual(n)) return [{ label: "Open", bold: true, onClick: n.run }];
  if (n.parentId === BIN)
    return [
      { label: "Restore", bold: true, onClick: () => fs().restore(sel) },
      "-",
      { label: "Delete", onClick: () => deleteNodes(sel) },
      "-",
      { label: "Properties", onClick: () => showProperties(n.id) },
    ];
  return [
    {
      label: "Open",
      bold: true,
      onClick: () => sel.map((id) => fs().nodes[id]).forEach((x) => x && openNode(x)),
    },
    ...(n.type === "folder"
      ? [{ label: "Explore", onClick: () => open("explorer", { folderId: n.id, page: "folders" }) }]
      : []),
    ...editItems(n),
    "-",
    {
      label: "Send To",
      items: [
        { label: "Desktop (create shortcut)", icon: "desktop", onClick: () => createShortcuts(sel, DESKTOP) },
        { label: "My Documents", icon: "documents", onClick: () => copyNodes(sel, DOCS) },
        { label: "Shared Documents", icon: "folder-shared", onClick: () => copyNodes(sel, SHARED) },
        "-",
        { label: "3½ Floppy (A:)", icon: "floppy", onClick: () => insertDisk("A") },
        { label: "CD Drive (D:)", icon: "cdrom", onClick: () => insertDisk("D") },
      ],
    },
    "-",
    { label: "Cut", onClick: () => useClipboard.setState({ ids: sel, cut: true }) },
    { label: "Copy", onClick: () => useClipboard.setState({ ids: sel, cut: false }) },
    ...(n.type === "folder"
      ? [{ label: "Paste", disabled: !useClipboard.getState().ids.length, onClick: () => paste(n.id) }]
      : []),
    "-",
    { label: "Create Shortcut", onClick: () => createShortcuts(sel, n.parentId ?? DESKTOP) },
    { label: "Delete", onClick: () => deleteNodes(sel) },
    { label: "Rename", disabled: sel.length > 1, onClick: rename },
    "-",
    { label: "Properties", onClick: () => showProperties(n.id) },
  ];
}

/** Keys shared by the desktop and Explorer views. `sel` holds file system ids only. */
export function fileKeys(
  e: KeyboardEvent,
  sel: string[],
  folder: string,
  h: { open(): void; rename(id: string): void; selectAll(): void },
) {
  const k = e.key.toLowerCase();
  if (k === "enter") h.open();
  else if (k === "delete") deleteNodes(sel);
  else if (k === "f2" && sel[0]) h.rename(sel[0]);
  else if (e.ctrlKey && k === "a") h.selectAll();
  else if (e.ctrlKey && (k === "c" || k === "x")) useClipboard.setState({ ids: sel, cut: k === "x" });
  else if (e.ctrlKey && k === "v") paste(folder);
  else return;
  e.preventDefault();
}

// Every window lives in one document, so the dragged ids can sit in a module variable.
let drag = { ids: [] as string[], grab: "" };
export const getDrag = () => drag;
export function startDrag(e: DragEvent, ids: string[], grab: string) {
  drag = { ids, grab };
  e.dataTransfer.setData("text/plain", grab); // Firefox only starts a drag that carries data
  e.dataTransfer.effectAllowed = "move";
}
export const endDrag = () => {
  drag = { ids: [], grab: "" };
};
/** Handlers that let an icon accept dropped items (folders, the Recycle Bin). */
export const dropInto = (folderId: string, selfId = folderId) => ({
  onDragOver(e: DragEvent) {
    if (drag.ids.length && !drag.ids.includes(selfId)) {
      e.preventDefault();
      e.stopPropagation();
    }
  },
  onDrop(e: DragEvent) {
    e.preventDefault();
    e.stopPropagation();
    const ids = drag.ids.filter((id) => fs().nodes[id]);
    moveNodes(ids, folderId);
    endDrag();
  },
});

import { useMemo, useRef, useState, type ReactNode } from "react";
import {
  BIN,
  DESKTOP,
  DOCS,
  PICS,
  ROOT,
  SHARED,
  childrenOf,
  extOf,
  pathOf,
  resolvePath,
  useFs,
  type FsNode,
} from "../../store/fs";
import { useSettings } from "../../store/settings";
import { useWindows } from "../../store/windows";
import { aboutBox } from "../shell/AboutBox";
import { openMenu, openMenuUnder, type MenuItem } from "../shell/ContextMenu";
import { MenuBar } from "../shell/MenuBar";
import { msgBox } from "../shell/MessageBox";
import {
  CONTROL,
  MY_COMPUTER,
  NETPLACES,
  NETWORK,
  PRINTERS,
  SEARCH,
  SORT_LABELS,
  copyNodes,
  createShortcuts,
  dateOf,
  deleteNodes,
  displayName,
  driveSpace,
  emptyBin,
  iconFor,
  isShortcut,
  moveNodes,
  newItems,
  openNode,
  paste,
  setWallpaper,
  showProperties,
  sizeOf,
  sortNodes,
  targetOf,
  typeOf,
  useClipboard,
  type SortKey,
} from "../../lib/files";
import { formatBytes } from "../../lib/machine";
import { CONTENTS, REMOVABLE, VIRTUAL_NAMES, categoryOf, insertDisk, showLanStatus } from "../../lib/places";
import { Icon, cls } from "../../lib/ui";
import { useTitle } from "../shell/Window";
import { isImage, type AppProps } from "../../lib/registry";
import { CategoryPage, CategoryView } from "./ControlPanelView";
import { FileView, VIEWS, type Groups, type Sort, type View } from "./ExplorerFileView";
import { SearchPane } from "./ExplorerSearch";
import { TaskPane, type Section, type Task } from "./ExplorerTaskPane";
import { FolderTree, folderBox } from "./FolderTree";

// Real folders XP shows by name rather than by path.
const NAMED: Record<string, [string, string]> = {
  ...VIRTUAL_NAMES,
  [BIN]: ["Recycle Bin", "recycle-empty"],
  [DOCS]: ["My Documents", "documents"],
  [DESKTOP]: ["Desktop", "desktop"],
};
// Opening one of these shows a warning page instead of its files, until it is clicked away.
const PROTECTED = new Set([ROOT, "win", "sys32", "prog"]);
const PICTURE_FOLDERS = new Set([PICS, "sharedpics"]),
  MUSIC_FOLDERS = new Set(["music", "sharedmusic"]);
// Where "Up" leads when it isn't the folder's place on the disk. The Desktop is the top of everything.
const SHELL_PARENT: Record<string, string> = {
  [DESKTOP]: "",
  [DOCS]: DESKTOP,
  [MY_COMPUTER]: DESKTOP,
  [BIN]: DESKTOP,
  [NETPLACES]: DESKTOP,
  [ROOT]: MY_COMPUTER,
  [SHARED]: MY_COMPUTER,
};
const windows = () => useWindows.getState();

export default function Explorer({ win }: AppProps) {
  const nodes = useFs((s) => s.nodes);
  const clipboard = useClipboard((s) => s.ids);
  const { userName, commonTasks, cpClassic, newWindow, shownFolders, update } = useSettings();
  const from = win.props.folderId ?? (win.appId === "control" ? CONTROL : MY_COMPUTER);
  const start = win.props.page === SEARCH ? SEARCH : from;
  const [nav, setNav] = useState({ back: [] as string[], loc: start, fwd: [] as string[] });
  const [pane, setPane] = useState<"tasks" | "folders" | "search">(
    win.props.page === "folders" || win.props.page === SEARCH ? win.props.page : "tasks",
  );
  const [views, setViews] = useState<Record<string, View>>({}); // each folder remembers its own view
  const [bars, setBars] = useState({ buttons: true, address: true, status: false });
  const [sort, setSort] = useState<Sort>({ key: "name", desc: false });
  const [sel, setSel] = useState<string[]>([]);
  const [renaming, setRenaming] = useState<string | null>(null);
  const [found, setFound] = useState<string[]>([]); // search results
  const address = useRef<HTMLInputElement>(null);
  const { loc } = nav,
    here = nodes[loc];
  const binFull = childrenOf(nodes, BIN).length > 0;
  const nameOf = (id: string) => NAMED[id]?.[0] ?? nodes[id]?.name ?? "";
  const iconOf = (id: string) =>
    id === BIN && binFull ? "recycle-full" : (NAMED[id]?.[1] ?? (nodes[id] ? iconFor(nodes[id]) : "folder"));
  const title = nameOf(loc),
    titleIcon = iconOf(loc);
  useTitle(win.id, title, titleIcon);

  const pictures = PICTURE_FOLDERS.has(loc),
    music = MUSIC_FOLDERS.has(loc);
  const view =
    views[loc] ?? (pictures ? "thumbnails" : loc === SEARCH ? "details" : loc === CONTROL ? "icons" : "tiles");
  const setView = (v: View) => setViews({ ...views, [loc]: v });

  const groups: Groups | undefined =
    loc === MY_COMPUTER
      ? [
          ["Files Stored on This Computer", [nodes[SHARED], nodes[DOCS]].filter((n): n is FsNode => !!n)],
          ["Hard Disk Drives", [nodes[ROOT]!]],
          ["Devices with Removable Storage", REMOVABLE],
        ]
      : loc === NETWORK
        ? [["LAN or High-Speed Internet", CONTENTS[NETWORK]!]]
        : undefined;
  const items = useMemo(() => {
    if (loc === SEARCH)
      return sortNodes(
        found.map((id) => nodes[id]).filter((n): n is FsNode => !!n),
        sort.key,
        sort.desc,
      );
    return CONTENTS[loc] ?? sortNodes(childrenOf(nodes, loc), sort.key, sort.desc);
  }, [nodes, loc, found, sort]);
  const shownItems = loc === MY_COMPUTER ? groups!.flatMap(([, list]) => list) : items;

  const fsSel = sel.filter((id) => nodes[id] && shownItems.some((n) => n.id === id)); // a deleted item lingers in the bin, so check what is shown
  const picked = shownItems.filter((n) => sel.includes(n.id));
  const one = fsSel.length === 1 ? nodes[fsSel[0]!] : undefined;
  const writable = loc !== BIN && !!here; // virtual folders have no node, so `here` is undefined there
  const up = SHELL_PARENT[loc] ?? here?.parentId ?? (loc.startsWith(`${CONTROL}:`) ? CONTROL : MY_COMPUTER);

  const go = (to: string) => {
    if (to !== loc) setNav((n) => ({ back: [...n.back, n.loc], loc: to, fwd: [] }));
    setSel([]);
  };
  /** Goes `n` places back (or forward, when negative) through the history. */
  const travel = (n: number) => {
    const all = [...nav.back, loc, ...nav.fwd],
      at = nav.back.length - n;
    if (all[at] === undefined) return;
    setNav({ back: all.slice(0, at), loc: all[at], fwd: all.slice(at + 1) });
    setSel([]);
  };
  const history = (ids: string[], sign: 1 | -1): MenuItem[] =>
    ids.map((id, i) => ({ label: nameOf(id), icon: iconOf(id), onClick: () => travel((i + 1) * sign) }));
  const create = (name: string, type: FsNode["type"]) => {
    const id = useFs.getState().create(loc, name, type);
    setSel([id]);
    setRenaming(id);
  };
  const restore = () => useFs.getState().restore(fsSel.length ? fsSel : items.map((n) => n.id));
  const open = (n: FsNode) => {
    const folder = isShortcut(n) && targetOf(n);
    if (n.parentId === BIN) showProperties(n.id);
    else if (folder && folder.type === "folder" && folder.parentId !== BIN && !newWindow) go(folder.id);
    else if (n.type === "folder" && !newWindow) go(n.id);
    else if (n.id === `cp:${NETWORK}` || n.id === `cp:${PRINTERS}`) go(n.id.slice(3));
    else openNode(n);
  };
  const navigate = (text: string) => {
    const t = text.trim(),
      special = Object.keys(NAMED).find((id) => nameOf(id).toLowerCase() === t.toLowerCase());
    const id = special ?? resolvePath(nodes, t),
      n = id ? nodes[id] : undefined;
    if (id && (special || n?.type === "folder")) go(id);
    else if (n) openNode(n);
    else if (/^(https?:\/\/|www\.)/i.test(t)) windows().open("iexplore", { url: t });
    else msgBox(`Windows cannot find '${t}'. Check the spelling and try again.`, { title: t, kind: "error" });
  };
  const transfer = async (verb: "Copy" | "Move") => {
    const what = one ? `'${one.name}'` : `these ${fsSel.length} items`;
    const to = await folderBox(
      `${verb} Items`,
      `Select the place where you want to ${verb.toLowerCase()} ${what}. Then click the ${verb} button.`,
      verb,
    );
    if (to) void (verb === "Copy" ? copyNodes(fsSel, to) : moveNodes(fsSel, to));
  };
  const togglePane = (p: "folders" | "search") => setPane(pane === p ? "tasks" : p);

  const newMenu: MenuItem = { label: "New", disabled: !writable, items: newItems(create) };
  const viewItems: MenuItem[] = (Object.keys(VIEWS) as View[]).map((v) => ({
    label: VIEWS[v],
    checked: view === v && "radio",
    onClick: () => setView(v),
  }));
  const arrange: MenuItem = {
    label: "Arrange Icons by",
    items: (Object.keys(SORT_LABELS) as SortKey[]).map((k) => ({
      label: SORT_LABELS[k],
      checked: sort.key === k && "radio",
      onClick: () => setSort({ key: k, desc: false }),
    })),
  };
  const properties: MenuItem = {
    label: "Properties",
    disabled: !one && !here && loc !== MY_COMPUTER,
    onClick: () => (one || here ? showProperties((one ?? here)!.id) : windows().open("sysdm")),
  };
  const pasteShortcut: MenuItem = {
    label: "Paste Shortcut",
    disabled: !clipboard.length || !writable,
    onClick: () => createShortcuts(clipboard, loc),
  };
  const favorite = (label: string, icon: string, id: string): MenuItem => ({ label, icon, onClick: () => go(id) });
  const menus: Record<string, MenuItem[]> = {
    File: [
      ...(picked.length ? [{ label: "Open", bold: true, onClick: () => picked.forEach(open) }, "-" as const] : []),
      ...(loc === BIN
        ? [
            { label: "Empty Recycle Bin", disabled: !binFull, onClick: emptyBin },
            { label: "Restore", disabled: !fsSel.length, onClick: restore },
          ]
        : [newMenu]),
      "-",
      {
        label: "Create Shortcut",
        disabled: !fsSel.length || !writable,
        onClick: () => createShortcuts(fsSel, loc),
      },
      { label: "Delete", disabled: !fsSel.length, onClick: () => deleteNodes(fsSel) },
      { label: "Rename", disabled: !one || loc === BIN, onClick: () => setRenaming(one!.id) },
      properties,
      "-",
      { label: "Close", onClick: () => windows().requestClose(win.id) },
    ],
    Edit: [
      { label: "Undo", hint: "Ctrl+Z", disabled: true },
      "-",
      {
        label: "Cut",
        hint: "Ctrl+X",
        disabled: !fsSel.length || !writable,
        onClick: () => useClipboard.setState({ ids: fsSel, cut: true }),
      },
      {
        label: "Copy",
        hint: "Ctrl+C",
        disabled: !fsSel.length,
        onClick: () => useClipboard.setState({ ids: fsSel, cut: false }),
      },
      { label: "Paste", hint: "Ctrl+V", disabled: !clipboard.length || !writable, onClick: () => paste(loc) },
      pasteShortcut,
      "-",
      { label: "Copy To Folder...", disabled: !fsSel.length || loc === BIN, onClick: () => transfer("Copy") },
      { label: "Move To Folder...", disabled: !fsSel.length || loc === BIN, onClick: () => transfer("Move") },
      "-",
      { label: "Select All", hint: "Ctrl+A", onClick: () => setSel(shownItems.map((n) => n.id)) },
      {
        label: "Invert Selection",
        onClick: () => setSel(shownItems.map((n) => n.id).filter((id) => !sel.includes(id))),
      },
    ],
    View: [
      {
        label: "Toolbars",
        items: [
          {
            label: "Standard Buttons",
            checked: bars.buttons,
            onClick: () => setBars({ ...bars, buttons: !bars.buttons }),
          },
          { label: "Address Bar", checked: bars.address, onClick: () => setBars({ ...bars, address: !bars.address }) },
          "-",
          { label: "Lock the Toolbars", checked: true, disabled: true },
        ],
      },
      { label: "Status Bar", checked: bars.status, onClick: () => setBars({ ...bars, status: !bars.status }) },
      {
        label: "Explorer Bar",
        items: [
          { label: "Search", hint: "Ctrl+E", checked: pane === "search", onClick: () => togglePane("search") },
          { label: "Folders", checked: pane === "folders", onClick: () => togglePane("folders") },
        ],
      },
      "-",
      ...viewItems,
      "-",
      arrange,
      "-",
      {
        label: "Go To",
        items: [
          { label: "Back", hint: "Alt+Left Arrow", disabled: !nav.back.length, onClick: () => travel(1) },
          { label: "Forward", hint: "Alt+Right Arrow", disabled: !nav.fwd.length, onClick: () => travel(-1) },
          { label: "Up One Level", disabled: !up, onClick: () => up && go(up) },
        ],
      },
      { label: "Refresh", hint: "F5", onClick: () => setSel([]) },
    ],
    Favorites: [
      favorite("My Documents", "documents", DOCS),
      favorite("My Pictures", "folder-pics", PICS),
      favorite("My Music", "folder-music", "music"),
      favorite("Shared Documents", "folder-shared", SHARED),
      "-",
      { label: "Internet Explorer", icon: "globe", onClick: () => windows().open("iexplore") },
    ],
    Tools: [
      { label: "Network Connections", onClick: () => go(NETWORK) },
      "-",
      { label: "Folder Options...", onClick: () => windows().open("folderopts") },
    ],
    Help: [
      { label: "Help and Support Center", onClick: () => windows().open("helpctr") },
      "-",
      { label: "About Windows", onClick: () => aboutBox("Windows", "start") },
    ],
  };

  // ---------- The blue task pane ----------
  const app = (label: string, icon: string, id: string, page?: string): Task => ({
    label,
    icon,
    onClick: () => windows().open(id, page ? { page } : {}),
  });
  const controlTask = (label = "Change a setting"): Task => ({ label, icon: "control", onClick: () => go(CONTROL) });
  const kind = one?.type === "folder" ? "folder" : "file",
    what = one ? `this ${kind}` : "the selected items";
  const fileTasks: Section = {
    title: "File and Folder Tasks",
    tasks: !here
      ? []
      : !fsSel.length
        ? [
            { label: "Make a new folder", icon: "fd-newfolder", onClick: () => create("New Folder", "folder") },
            { label: "Share this folder", icon: "folder-shared", onClick: () => showProperties(loc) },
          ]
        : [
            ...(one ? [{ label: `Rename ${what}`, icon: "file-txt", onClick: () => setRenaming(one.id) }] : []),
            { label: `Move ${what}`, icon: "folder-open", onClick: () => transfer("Move") },
            { label: `Copy ${what}`, icon: "wp-copy", onClick: () => transfer("Copy") },
            { label: `Delete ${what}`, icon: "error", onClick: () => deleteNodes(fsSel) },
          ],
  };
  const firstOf = (test: (n: FsNode) => boolean) => (one && test(one) ? one : items.find(test));
  const firstPicture = firstOf((n) => n.type === "file" && isImage(extOf(n.name))),
    firstSong = firstOf((n) => n.type === "file" && iconFor(n) === "file-music");
  const copyToCd: Task = { label: "Copy to CD", icon: "cdrom", onClick: () => insertDisk("D") };
  const tasks: Section[] =
    loc === MY_COMPUTER
      ? [
          {
            title: "System Tasks",
            special: true,
            icon: "computer",
            tasks: [
              app("View system information", "info", "sysdm"),
              app("Add or remove programs", "addremove", "appwiz"),
              controlTask(),
            ],
          },
        ]
      : loc === BIN
        ? [
            {
              title: "Recycle Bin Tasks",
              special: true,
              icon: "recycle-empty",
              tasks: [
                { label: "Empty the Recycle Bin", icon: "recycle-empty", onClick: emptyBin },
                {
                  label: !fsSel.length ? "Restore all items" : one ? "Restore this item" : "Restore the selected items",
                  icon: "recycle-full",
                  onClick: restore,
                },
              ],
            },
          ]
        : loc.startsWith(CONTROL)
          ? [
              {
                title: "Control Panel",
                special: true,
                icon: "control",
                tasks: [
                  {
                    label: cpClassic ? "Switch to Category View" : "Switch to Classic View",
                    icon: "control",
                    onClick: () => {
                      update({ cpClassic: !cpClassic });
                      go(CONTROL);
                    },
                  },
                ],
              },
              {
                title: "See Also",
                tasks: [
                  {
                    label: "Windows Update",
                    icon: "earth",
                    onClick: () => windows().open("sysdm", { page: "Automatic Updates" }),
                  },
                  app("Help and Support", "help", "helpctr"),
                ],
              },
            ]
          : loc === PRINTERS
            ? [
                {
                  title: "Printer Tasks",
                  special: true,
                  icon: "printer",
                  tasks: items.map((n) => ({ label: "See what's printing", icon: "printer", onClick: () => open(n) })),
                },
              ]
            : loc === NETWORK || loc === NETPLACES
              ? [
                  {
                    title: "Network Tasks",
                    special: true,
                    icon: "network-places",
                    tasks: [
                      ...(loc === NETPLACES
                        ? [{ label: "View network connections", icon: "network", onClick: () => go(NETWORK) }]
                        : []),
                      { label: "View status of this connection", icon: "info", onClick: showLanStatus },
                      {
                        label: "Change Windows Firewall settings",
                        icon: "security",
                        onClick: () => windows().open("wscui"),
                      },
                    ],
                  },
                ]
              : pictures && firstPicture
                ? [
                    {
                      title: "Picture Tasks",
                      special: true,
                      icon: "folder-pics",
                      tasks: [
                        {
                          label: "View as a slide show",
                          icon: "pv-slideshow",
                          onClick: () => windows().open("imgview", { fileId: firstPicture.id, page: "slideshow" }),
                        },
                        ...(one?.type === "file"
                          ? [
                              {
                                label: "Set as desktop background",
                                icon: "display",
                                onClick: () => setWallpaper(one),
                              },
                            ]
                          : []),
                        copyToCd,
                      ],
                    },
                    fileTasks,
                  ]
                : music && firstSong
                  ? [
                      {
                        title: "Music Tasks",
                        special: true,
                        icon: "folder-music",
                        tasks: [
                          {
                            label: one ? "Play selection" : "Play all",
                            icon: "wmplayer",
                            onClick: () => openNode(firstSong),
                          },
                          copyToCd,
                        ],
                      },
                      fileTasks,
                    ]
                  : [fileTasks];
  const places = [
    ...new Set([
      ...(loc === MY_COMPUTER ? [] : [up]),
      ...(loc === MY_COMPUTER ? [NETPLACES, DOCS, SHARED, CONTROL] : [DOCS, SHARED, MY_COMPUTER, NETPLACES]),
    ]),
  ].filter((id) => id && id !== loc);

  const single = picked.length === 1 ? picked[0] : undefined;
  const shown = single ?? (picked.length ? undefined : here);
  const line = (text: ReactNode, key: string) => <span key={key}>{text}</span>;
  const detailsOf = (n: FsNode): ReactNode => {
    if (n.id === ROOT) {
      const s = driveSpace();
      return [
        line("Local Disk", "k"),
        line("File System: NTFS", "fs"),
        line(s.text, "free"),
        line(`Total Size: ${formatBytes(s.total)}`, "total"),
      ];
    }
    return [
      line(typeOf(n), "k"),
      n.mtime > 0 && line(`Date Modified: ${dateOf(n.mtime)}`, "date"),
      sizeOf(n) && line(`Size: ${sizeOf(n)}`, "size"),
    ];
  };
  const details =
    picked.length > 1 ? (
      <div className="task-details">
        <b>{picked.length} items selected.</b>
      </div>
    ) : (
      <div className="task-details">
        {shown && !NAMED[shown.id] ? (
          <>
            <b>{displayName(shown)}</b>
            {detailsOf(shown)}
          </>
        ) : (
          <>
            <b>{shown ? nameOf(shown.id) : title}</b>
            <span>System Folder</span>
          </>
        )}
      </div>
    );

  const guarded = PROTECTED.has(loc) && !shownFolders.includes(loc);
  const showGuarded = () => update({ shownFolders: [...shownFolders, loc] });
  const category = categoryOf(loc);
  const bytes = (picked.length ? picked : items).reduce((sum, n) => sum + n.content.length, 0);

  return (
    <div
      className="explorer"
      onKeyDown={(e) => {
        const typing = e.target instanceof HTMLInputElement || e.target instanceof HTMLTextAreaElement;
        if (e.altKey && e.key === "ArrowLeft") travel(1);
        else if (e.altKey && e.key === "ArrowRight") travel(-1);
        else if (e.ctrlKey && e.key.toLowerCase() === "e") togglePane("search");
        else if (e.key === "Backspace" && !typing && up) go(up);
        else return;
        e.preventDefault();
      }}
    >
      <div className="menu-row">
        <MenuBar menus={menus} />
        <span className="throbber">
          <Icon name="start" size={18} />
        </span>
      </div>
      {bars.buttons && (
        <div className="toolbar">
          <button className="tb" disabled={!nav.back.length} onClick={() => travel(1)}>
            <Icon name="back" size={24} />
            Back
          </button>
          <button
            className="tb drop"
            aria-label="Back history"
            disabled={!nav.back.length}
            onClick={(e) => openMenuUnder(e, history([...nav.back].reverse(), 1))}
          />
          <button className="tb" title="Forward" disabled={!nav.fwd.length} onClick={() => travel(-1)}>
            <Icon name="forward" size={24} />
          </button>
          <button
            className="tb drop"
            aria-label="Forward history"
            disabled={!nav.fwd.length}
            onClick={(e) => openMenuUnder(e, history(nav.fwd, -1))}
          />
          <button className="tb" disabled={!up} onClick={() => up && go(up)} title="Up">
            <Icon name="up" size={24} />
          </button>
          <span className="tb-sep" />
          <button className={cls("tb", pane === "search" && "on")} onClick={() => togglePane("search")}>
            <Icon name="search" size={24} />
            Search
          </button>
          <button className={cls("tb", pane === "folders" && "on")} onClick={() => togglePane("folders")}>
            <Icon name="folders" size={24} />
            Folders
          </button>
          <span className="tb-sep" />
          <button className="tb drop-in" title="Views" onClick={(e) => openMenuUnder(e, viewItems)}>
            <Icon name="views" size={24} />
          </button>
        </div>
      )}
      {bars.address && (
        <form
          className="addressbar"
          onSubmit={(e) => {
            e.preventDefault();
            navigate(address.current!.value);
          }}
        >
          <span>Address</span>
          <div className="address-field">
            <Icon name={titleIcon} />
            <input
              key={loc}
              ref={address}
              aria-label="Address"
              defaultValue={NAMED[loc]?.[0] ?? pathOf(nodes, loc)}
              onFocus={(e) => e.target.select()}
              spellCheck={false}
            />
            <button
              type="button"
              className="combo-arrow"
              aria-label="Show places"
              onClick={(e) => {
                const box = e.currentTarget.parentElement!.getBoundingClientRect();
                openMenu(
                  box.left,
                  box.bottom - 1,
                  [DESKTOP, DOCS, MY_COMPUTER, ROOT, SHARED, CONTROL, NETPLACES, BIN]
                    .filter((id) => NAMED[id] || nodes[id])
                    .map((id) => favorite(nameOf(id), iconOf(id), id) as MenuItem),
                );
              }}
            />
          </div>
          <button type="submit" className="go">
            <Icon name="go" />
            Go
          </button>
        </form>
      )}
      <div className="explorer-main">
        {pane === "folders" ? (
          <div className="tree-pane">
            <header>
              Folders
              <button className="pane-close flat" aria-label="Close Folders" onClick={() => setPane("tasks")} />
            </header>
            <FolderTree selected={loc} onSelect={go} />
          </div>
        ) : pane === "search" ? (
          <SearchPane
            from={loc === SEARCH ? from : loc}
            close={() => setPane("tasks")}
            onResults={(hits) => {
              setFound(hits.map((n) => n.id));
              go(SEARCH);
            }}
          />
        ) : (
          commonTasks && (
            <TaskPane
              sections={[
                ...tasks,
                ...(loc.startsWith(CONTROL)
                  ? []
                  : [
                      {
                        title: "Other Places",
                        tasks: places.map((id) => ({ label: nameOf(id), icon: iconOf(id), onClick: () => go(id) })),
                      },
                      { title: "Details", body: details },
                    ]),
              ]}
            />
          )
        )}
        {guarded ? (
          <div className="files guarded">
            <Icon name="warning" size={48} />
            <div>
              <h2>These files are hidden.</h2>
              <p>
                This folder contains files that keep your system working properly. You should not modify its contents.
              </p>
              <button className="task-link" onClick={showGuarded}>
                <Icon name="go" />
                Show the contents of this folder
              </button>
            </div>
          </div>
        ) : loc === CONTROL && !cpClassic ? (
          <CategoryView go={go} />
        ) : category ? (
          <CategoryPage category={category} go={go} />
        ) : (
          <FileView
            items={shownItems}
            groups={view === "details" || view === "list" ? undefined : groups}
            names={loc === MY_COMPUTER ? { [DOCS]: `${userName}'s Documents` } : undefined}
            empty={loc === SEARCH ? "To start your search, follow the instructions in the left pane." : undefined}
            view={view}
            folder={loc}
            sel={sel}
            setSel={setSel}
            renaming={renaming}
            setRenaming={setRenaming}
            sort={sort}
            setSort={setSort}
            onOpen={open}
            bgMenu={[
              { label: "View", items: viewItems },
              "-",
              arrange,
              { label: "Refresh", onClick: () => setSel([]) },
              "-",
              { label: "Paste", disabled: !clipboard.length || !writable, onClick: () => paste(loc) },
              pasteShortcut,
              ...(writable ? ["-" as const, newMenu] : []),
              "-",
              { ...properties, disabled: !here && loc !== MY_COMPUTER },
            ]}
          />
        )}
      </div>
      {bars.status && (
        <div className="status-bar">
          <p className="status-bar-field">
            {picked.length ? `${picked.length} objects selected` : `${shownItems.length} objects`}
          </p>
          <p className="status-bar-field status-size">{bytes > 0 && formatBytes(bytes)}</p>
          <p className="status-bar-field status-zone">
            <Icon name="computer" />
            My Computer
          </p>
        </div>
      )}
    </div>
  );
}

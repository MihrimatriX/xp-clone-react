import type { DragEvent, KeyboardEvent, MouseEvent } from "react";
import { BIN, ROOT, childrenOf, extOf, pathOf, useFs, type FsNode, type Nodes } from "../../store/fs";
import { useSettings } from "../../store/settings";
import { openMenu, type MenuItem } from "../shell/ContextMenu";
import {
  CONTROL,
  MY_COMPUTER,
  SEARCH,
  dateOf,
  displayName,
  driveSpace,
  dropInto,
  endDrag,
  fileKeys,
  iconFor,
  nodeMenu,
  sizeOf,
  startDrag,
  typeOf,
  useClipboard,
  type SortKey,
} from "../../lib/files";
import { formatBytes } from "../../lib/machine";
import { isVirtual } from "../../lib/places";
import { isImage } from "../../lib/registry";
import { RenameBox } from "../shell/RenameBox";
import { Icon, cls } from "../../lib/ui";

export type View = "thumbnails" | "tiles" | "icons" | "list" | "details";
export const VIEWS: Record<View, string> = {
  thumbnails: "Thumbnails",
  tiles: "Tiles",
  icons: "Icons",
  list: "List",
  details: "Details",
};
const ICON_SIZE: Record<View, number> = { thumbnails: 48, tiles: 48, icons: 32, list: 16, details: 16 };
export type Sort = { key: SortKey; desc: boolean };
export type Groups = [title: string, items: FsNode[]][];
const NONE: string[] = [];

interface Props {
  items: FsNode[];
  groups?: Groups; // My Computer sorts its items under headings
  names?: Record<string, string>; // items shown under another name than their own
  empty?: string; // shown when there is nothing to list
  view: View;
  folder: string;
  sel: string[];
  setSel: (ids: string[]) => void;
  renaming: string | null;
  setRenaming: (id: string | null) => void;
  sort: Sort;
  setSort: (s: Sort) => void;
  onOpen: (n: FsNode) => void;
  bgMenu: MenuItem[];
}

const pictureIn = (n: FsNode) => (n.type === "file" && isImage(extOf(n.name)) && n.content ? n.content : undefined);

/** A thumbnail: the picture itself, up to four of a folder's pictures on the folder, or the plain icon. */
function Thumb({ node, nodes }: { node: FsNode; nodes: Nodes }) {
  const picture = pictureIn(node);
  const inside = node.type === "folder" ? childrenOf(nodes, node.id).map(pictureIn).filter(Boolean).slice(0, 4) : [];
  return (
    <span className="thumb">
      {picture ? (
        <img src={picture} alt="" draggable={false} />
      ) : inside.length ? (
        <span className="thumb-folder">
          {inside.map((src, i) => (
            <img key={i} src={src} alt="" draggable={false} />
          ))}
        </span>
      ) : (
        <Icon name={iconFor(node)} size={ICON_SIZE.thumbnails} />
      )}
    </span>
  );
}

export function FileView(p: Props) {
  const nodes = useFs((s) => s.nodes);
  const cut = useClipboard((s) => (s.cut ? s.ids : NONE));
  useSettings((s) => s.hideExt); // displayName reads it
  const inBin = p.folder === BIN;
  const nameOf = (n: FsNode) => p.names?.[n.id] ?? displayName(n);
  const select = (e: MouseEvent, id: string) => {
    if (e.button !== 0 && p.sel.includes(id)) return;
    if (e.ctrlKey) p.setSel(p.sel.includes(id) ? p.sel.filter((x) => x !== id) : [...p.sel, id]);
    else if (e.shiftKey && p.sel[0]) {
      // Keep the anchor first so the next shift-click ranges from the same place.
      const ids = p.items.map((n) => n.id),
        a = ids.indexOf(p.sel[0]),
        b = ids.indexOf(id);
      p.setSel(a < 0 ? [id] : a <= b ? ids.slice(a, b + 1) : ids.slice(b, a + 1).reverse());
    } else if (!p.sel.includes(id) || e.button !== 0) p.setSel([id]);
  };
  const item = (n: FsNode) => ({
    className: cls("file", p.sel.includes(n.id) && "selected", cut.includes(n.id) && "cut"),
    draggable: p.renaming !== n.id && !isVirtual(n),
    title: isVirtual(n) ? n.about : undefined,
    onMouseDown: (e: MouseEvent) => select(e, n.id),
    onClick: (e: MouseEvent) => {
      if (!e.ctrlKey && !e.shiftKey) p.setSel([n.id]);
    },
    onDoubleClick: () => p.onOpen(n),
    onContextMenu: (e: MouseEvent) => {
      e.stopPropagation();
      const s = p.sel.includes(n.id) ? p.sel : [n.id];
      p.setSel(s);
      const menu = nodeMenu(n, s, () => p.setRenaming(n.id));
      openMenu(e.clientX, e.clientY, menu);
    },
    onDragStart: (e: DragEvent) => startDrag(e, p.sel.includes(n.id) ? p.sel : [n.id], n.id),
    onDragEnd: endDrag,
    ...(n.type === "folder" && !inBin ? dropInto(n.id) : {}),
  });
  const label = (n: FsNode) =>
    p.renaming === n.id ? (
      <RenameBox node={n} done={() => p.setRenaming(null)} />
    ) : (
      <span className="label">{nameOf(n)}</span>
    );
  const live = p.sel.filter((id) => nodes[id]);
  const bg = {
    tabIndex: 0,
    onMouseDown: (e: MouseEvent) => {
      if (!(e.target as Element).closest(".file, th")) p.setSel([]);
    },
    onContextMenu: (e: MouseEvent) => {
      p.setSel([]);
      openMenu(e.clientX, e.clientY, p.bgMenu);
    },
    onKeyDown: (e: KeyboardEvent) =>
      fileKeys(e, live, p.folder, {
        open: () => p.items.filter((n) => p.sel.includes(n.id)).forEach(p.onOpen),
        rename: p.setRenaming,
        selectAll: () => p.setSel(p.items.map((n) => n.id)),
      }),
    ...(nodes[p.folder] ? dropInto(p.folder, "") : {}), // My Computer is virtual: nothing drops there
  };
  if (p.empty && !p.items.length)
    return (
      <div className="files empty" {...bg}>
        <p>{p.empty}</p>
      </div>
    );

  if (p.view !== "details") {
    const card = (n: FsNode) => (
      <div key={n.id} {...item(n)}>
        {p.view === "thumbnails" ? (
          <Thumb node={n} nodes={nodes} />
        ) : (
          <Icon name={iconFor(n)} size={ICON_SIZE[p.view]} />
        )}
        {p.view === "tiles" ? (
          <span className="tile-text">
            {label(n)}
            {p.folder !== MY_COMPUTER && p.folder !== CONTROL && (
              <>
                <small>{typeOf(n)}</small>
                {n.type === "file" && <small>{sizeOf(n)}</small>}
              </>
            )}
          </span>
        ) : (
          label(n)
        )}
      </div>
    );
    if (p.groups)
      return (
        <div className="files grouped" {...bg}>
          {p.groups
            .filter(([, list]) => list.length)
            .map(([title, list]) => (
              <section key={title}>
                <h4>{title}</h4>
                <div className={`files ${p.view}`}>{list.map(card)}</div>
              </section>
            ))}
        </div>
      );
    return (
      <div className={`files ${p.view}`} {...bg}>
        {p.items.map(card)}
      </div>
    );
  }
  type Column = [title: string, key: SortKey | null, get: (n: FsNode) => string];
  const name: Column = ["Name", "name", nameOf],
    size: Column = ["Size", "size", sizeOf],
    type: Column = ["Type", "type", typeOf],
    date: Column = ["Date Modified", "modified", (n) => (n.mtime ? dateOf(n.mtime) : "")];
  const onC = (n: FsNode, k: "total" | "free") => (n.id === ROOT ? formatBytes(driveSpace()[k]) : "");
  const cols: Column[] =
    p.folder === MY_COMPUTER
      ? [name, type, ["Total Size", null, (n) => onC(n, "total")], ["Free Space", null, (n) => onC(n, "free")]]
      : p.folder === CONTROL
        ? [name, ["Comments", null, typeOf]]
        : inBin
          ? [name, ["Original Location", null, (n) => pathOf(nodes, n.origParentId ?? "")], size, type]
          : p.folder === SEARCH
            ? [name, ["In Folder", null, (n) => pathOf(nodes, n.parentId ?? "")], size, type, date]
            : [name, size, type, date];
  return (
    <div className="files details" {...bg}>
      <table>
        <thead>
          <tr>
            {cols.map(([title, key]) => (
              <th
                key={title}
                className={cls(title === "Size" && "right")}
                onClick={() => key && p.setSort({ key, desc: p.sort.key === key && !p.sort.desc })}
              >
                {title}
                {p.sort.key === key && <span className={cls("sort-arrow", p.sort.desc && "desc")} />}
              </th>
            ))}
            <th className="filler" />
          </tr>
        </thead>
        <tbody>
          {p.items.map((n) => (
            <tr key={n.id} {...item(n)}>
              {cols.map(([title, key, get], i) => (
                <td key={title} className={cls(title === "Size" && "right", !!key && p.sort.key === key && "sorted")}>
                  {i === 0 ? (
                    <>
                      <Icon name={iconFor(n)} />
                      {label(n)}
                    </>
                  ) : (
                    get(n)
                  )}
                </td>
              ))}
              <td />
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

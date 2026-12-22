import { useState } from "react";
import { appForExt, apps, type AppProps } from "../../lib/registry";
import {
  dateOf,
  displayName,
  driveSpace,
  iconFor,
  isShortcut,
  renameNode,
  sizeOf,
  targetOf,
  typeOf,
} from "../../lib/files";
import { formatBytes } from "../../lib/machine";
import { Icon } from "../../lib/ui";
import { BIN, ROOT, childrenOf, extOf, pathOf, useFs, type FsNode, type Nodes } from "../../store/fs";
import { useWindows } from "../../store/windows";
import { useTitle } from "../shell/Window";
import { PropertySheet } from "./PropertySheet";

/** Everything below a folder: "Contains: 4 Files, 2 Folders". */
function tally(nodes: Nodes, id: string) {
  const total = { files: 0, folders: 0, bytes: 0 };
  const walk = (parent: string) => {
    for (const n of childrenOf(nodes, parent)) {
      if (n.type === "folder") {
        total.folders++;
        walk(n.id);
      } else {
        total.files++;
        total.bytes += n.content.length;
      }
    }
  };
  walk(id);
  return total;
}
const bytesText = (n: number) => (n < 1000 ? `${n} bytes` : `${formatBytes(n)} (${n.toLocaleString("en-US")} bytes)`);
const long = (t: number) =>
  new Date(t).toLocaleString("en-US", { dateStyle: "full", timeStyle: "medium" }).replace(" at ", ", ");

export default function FileProperties({ win }: AppProps) {
  const nodes = useFs((s) => s.nodes);
  const node = nodes[win.props.fileId ?? ""];
  useTitle(win.id, `${node ? displayName(node) : "File"} Properties`, node && iconFor(node));
  if (!node) return <PropertySheet win={win} tabs={{ General: <p>This item is no longer here.</p> }} />;
  return node.id === ROOT ? <DriveSheet win={win} /> : <NodeSheet win={win} node={node} nodes={nodes} />;
}

function NodeSheet({ win, node, nodes }: AppProps & { node: FsNode; nodes: Nodes }) {
  const shown = displayName(node);
  const [name, setName] = useState(shown);
  const folder = node.type === "folder",
    inside = folder ? tally(nodes, node.id) : undefined,
    size = inside?.bytes ?? node.content.length;
  const opener = folder ? undefined : appForExt(extOf(node.name));
  const link = isShortcut(node),
    target = link ? targetOf(node) : undefined;
  const fixed = node.parentId === BIN || node.parentId === null;
  const rows: [string, string][] = [
    [folder ? "Type:" : "Type of file:", typeOf(node)],
    ...(folder
      ? []
      : ([
          link
            ? ["Description:", target ? displayName(target) : ""]
            : ["Opens with:", opener ? apps[opener.id]!.title : "Unknown application"],
        ] as [string, string][])),
    [
      "Location:",
      node.parentId === BIN ? pathOf(nodes, node.origParentId ?? "") : pathOf(nodes, node.parentId ?? ROOT),
    ],
    ["Size:", bytesText(size)],
    ["Size on disk:", bytesText(Math.ceil(size / 4096) * 4096)],
    ...(inside ? ([["Contains:", `${inside.files} Files, ${inside.folders} Folders`]] as [string, string][]) : []),
    ["Modified:", long(node.mtime)],
  ];
  return (
    <PropertySheet
      win={win}
      dirty={name.trim() !== shown}
      apply={() => {
        if (name.trim() !== shown) void renameNode(node.id, name.trim() + node.name.slice(shown.length));
      }}
      tabs={{
        General: (
          <>
            <div className="file-heading">
              <Icon name={iconFor(node)} size={32} />
              <input
                type="text"
                aria-label="Name"
                value={name}
                readOnly={fixed}
                onChange={(e) => setName(e.target.value)}
              />
            </div>
            <hr />
            <dl className="facts">
              {rows.map(([label, value]) => (
                <div key={label}>
                  <dt>{label}</dt>
                  <dd>{value}</dd>
                </div>
              ))}
            </dl>
          </>
        ),
        ...(folder
          ? {
              Sharing: (
                <p>
                  To share this folder with other users of this computer only, drag it to the Shared Documents folder.
                </p>
              ),
            }
          : {}),
        ...(link ? { Shortcut: <Shortcut node={node} target={target} nodes={nodes} /> } : {}),
        ...(folder || link ? {} : { Summary: <Summary node={node} /> }),
      }}
    />
  );
}

function Shortcut({ node, target, nodes }: { node: FsNode; target?: FsNode; nodes: Nodes }) {
  const quoted = (path: string) => (path.includes(" ") ? `"${path}"` : path);
  const folder = target?.parentId ? nodes[target.parentId] : undefined;
  const field = (label: string, value: string) => (
    <label key={label}>
      <span>{label}</span>
      <input type="text" readOnly value={value} />
    </label>
  );
  return (
    <div className="shortcut-page">
      <div className="file-heading">
        <Icon name={iconFor(node)} size={32} />
        <b>{displayName(node)}</b>
      </div>
      <hr />
      <dl className="facts">
        <dt>Target type:</dt>
        <dd>{target ? typeOf(target) : ""}</dd>
        <dt>Target location:</dt>
        <dd>{folder?.name ?? ""}</dd>
      </dl>
      {field("Target:", target ? quoted(pathOf(nodes, target.id)) : "")}
      <hr />
      {field("Start in:", target?.type === "file" && folder ? quoted(pathOf(nodes, folder.id)) : "")}
      {field("Shortcut key:", "None")}
      {field("Run:", "Normal window")}
      {field("Comment:", "")}
      <div className="shortcut-buttons">
        <button
          type="button"
          disabled={!folder}
          onClick={() => useWindows.getState().open("explorer", { folderId: folder!.id })}
        >
          Find Target...
        </button>
        <button type="button" disabled>
          Change Icon...
        </button>
        <button type="button" disabled>
          Advanced...
        </button>
      </div>
    </div>
  );
}

function Summary({ node }: { node: FsNode }) {
  return (
    <dl className="facts">
      <dt>Title:</dt>
      <dd>{displayName(node)}</dd>
      <dt>Kind:</dt>
      <dd>{typeOf(node)}</dd>
      <dt>Size:</dt>
      <dd>{sizeOf(node)}</dd>
      <dt>Date Modified:</dt>
      <dd>{dateOf(node.mtime)}</dd>
    </dl>
  );
}

/** A disk's sheet, with XP's blue and magenta pie. */
function DriveSheet({ win }: AppProps) {
  const { used, free, total } = driveSpace();
  // The pie is an ellipse; a slice runs clockwise from the left edge.
  const angle = Math.PI + (free / total) * 2 * Math.PI,
    [x, y] = [90 + 80 * Math.cos(angle), 34 + 28 * Math.sin(angle)];
  const slice = `M90 34L10 34A80 28 0 ${free > used ? 1 : 0} 1 ${x} ${y}z`;
  const row = (color: string, label: string, bytes: number) => (
    <tr>
      <td>
        <i className="swatch" style={{ background: color }} />
      </td>
      <td>{label}</td>
      <td>{bytes.toLocaleString("en-US")} bytes</td>
      <td>{formatBytes(bytes)}</td>
    </tr>
  );
  return (
    <PropertySheet
      win={win}
      tabs={{
        General: (
          <>
            <div className="file-heading">
              <Icon name="drive" size={32} />
              <input type="text" aria-label="Name" value="" readOnly />
            </div>
            <hr />
            <dl className="facts">
              <dt>Type:</dt>
              <dd>Local Disk</dd>
              <dt>File system:</dt>
              <dd>NTFS</dd>
            </dl>
            <hr />
            <table className="drive-space">
              <tbody>
                {row("#0000ff", "Used space:", used)}
                {row("#ff00ff", "Free space:", free)}
              </tbody>
              <tfoot>
                <tr>
                  <td />
                  <td>Capacity:</td>
                  <td>{total.toLocaleString("en-US")} bytes</td>
                  <td>{formatBytes(total)}</td>
                </tr>
              </tfoot>
            </table>
            <svg className="drive-pie" viewBox="0 0 180 76" role="img" aria-label="Used and free space">
              <path d="M10 34v12A80 28 0 0 0 170 46V34z" fill="#8000a0" stroke="#000" strokeWidth={0.6} />
              <ellipse cx={90} cy={34} rx={80} ry={28} fill="#0000ff" stroke="#000" strokeWidth={0.6} />
              <path d={slice} fill="#ff00ff" stroke="#000" strokeWidth={0.6} />
            </svg>
            <p className="center">Drive C</p>
          </>
        ),
      }}
    />
  );
}

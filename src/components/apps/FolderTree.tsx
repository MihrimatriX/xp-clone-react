import { useMemo, useState } from "react";
import { BIN, DESKTOP, DOCS, ROOT, SHARED, childrenOf, useFs, type Nodes } from "../../store/fs";
import { useSettings } from "../../store/settings";
import { CONTROL, MY_COMPUTER, NETPLACES, iconFor, sortNodes } from "../../lib/files";
import { VIRTUAL_NAMES } from "../../lib/places";
import { Tree, type TreeNode } from "../shell/Tree";
import { customBox } from "../shell/MessageBox";

const COPY = "copy:";
function buildTree(nodes: Nodes, userName: string, diskOnly: boolean): TreeNode[] {
  // My Documents and the Desktop turn up twice: at the top and at their real place on the disk. The second copy
  // gets marked ids, so only one of the two lights up.
  const folder = (id: string, label = nodes[id]?.name ?? "", mark = ""): TreeNode => {
    const icon = nodes[id] ? iconFor(nodes[id]) : "folder";
    return {
      id: mark + id,
      label,
      icon,
      openIcon: icon === "folder" ? "folder-open" : undefined,
      children: sortNodes(
        childrenOf(nodes, id).filter((n) => n.type === "folder"),
        "name",
      ).map((n) => folder(n.id, n.name, mark || (id !== DESKTOP && [DOCS, DESKTOP].includes(n.id) ? COPY : ""))),
    };
  };
  const place = (id: string, children?: TreeNode[]): TreeNode => ({
    id,
    label: VIRTUAL_NAMES[id]![0],
    icon: VIRTUAL_NAMES[id]![1],
    children,
  });
  const computer = place(MY_COMPUTER, [
    folder(ROOT),
    ...(diskOnly ? [] : [place(CONTROL)]),
    folder(SHARED),
    folder(DOCS, `${userName}'s Documents`, COPY),
  ]);
  return [
    {
      id: DESKTOP,
      label: "Desktop",
      icon: "desktop",
      children: [
        folder(DOCS, "My Documents"),
        computer,
        ...(diskOnly
          ? []
          : [
              place(NETPLACES),
              {
                id: BIN,
                label: "Recycle Bin",
                icon: childrenOf(nodes, BIN).length ? "recycle-full" : "recycle-empty",
              },
            ]),
        ...sortNodes(childrenOf(nodes, DESKTOP), "name")
          .filter((n) => n.type === "folder")
          .map((n) => folder(n.id)),
      ],
    },
  ];
}

export function FolderTree(p: { selected?: string; onSelect: (id: string) => void; diskOnly?: boolean }) {
  const nodes = useFs((s) => s.nodes);
  const userName = useSettings((s) => s.userName);
  const tree = useMemo(() => buildTree(nodes, userName, !!p.diskOnly), [nodes, userName, p.diskOnly]);
  // Open the way down to the folder being shown, plus My Computer.
  const expanded = [DESKTOP, MY_COMPUTER, DOCS];
  for (let n = nodes[p.selected ?? ""]; n?.parentId; n = nodes[n.parentId]) expanded.push(n.parentId);
  return (
    <Tree
      label="Folders"
      nodes={tree}
      selected={p.selected}
      onSelect={(id) => p.onSelect(id.replace(COPY, ""))}
      expanded={expanded}
    />
  );
}

/** Copy Items, Move Items, Browse For Folder: asks for a folder. Resolves with its id, or undefined on Cancel. */
export async function folderBox(title: string, text: string, ok = "OK") {
  let picked: string | undefined;
  const answer = await customBox({
    title,
    buttons: [ok, "Cancel"],
    className: "folder-box",
    body: (
      <Picker
        text={text}
        pick={(id) => {
          picked = id;
        }}
      />
    ),
  });
  return answer === ok ? picked : undefined;
}
function Picker({ text, pick }: { text: string; pick: (id: string) => void }) {
  const [selected, setSelected] = useState<string>();
  return (
    <div className="folder-picker">
      <p>{text}</p>
      <FolderTree
        diskOnly
        selected={selected}
        onSelect={(id) => {
          setSelected(id);
          pick(id);
        }}
      />
    </div>
  );
}

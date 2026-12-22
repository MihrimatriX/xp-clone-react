import { useState } from "react";
import { Icon, cls } from "../../lib/ui";

export interface TreeNode {
  id: string;
  label: string;
  icon: string;
  openIcon?: string; // while selected, like Explorer's open folder
  children?: TreeNode[];
}

/** Windows' tree control: dotted lines, plus and minus boxes. */
export function Tree(props: {
  nodes: TreeNode[];
  selected?: string;
  onSelect?: (id: string) => void;
  expanded: string[]; // open at first; later changes are the user's
  label: string;
}) {
  const [open, setOpen] = useState(() => new Set(props.expanded));
  const toggle = (id: string) =>
    setOpen((o) => {
      const next = new Set(o);
      if (!next.delete(id)) next.add(id);
      return next;
    });
  const branch = (list: TreeNode[], depth: number) => (
    <ul role={depth ? "group" : "tree"} aria-label={depth ? undefined : props.label}>
      {list.map((n) => {
        const on = n.id === props.selected,
          expanded = open.has(n.id),
          parent = !!n.children?.length;
        return (
          <li key={n.id} role="treeitem" aria-selected={on} aria-expanded={parent ? expanded : undefined}>
            <div className={cls("tree-row", on && "selected")}>
              {parent && <span className={cls("tree-box", expanded && "open")} onClick={() => toggle(n.id)} />}
              <span
                className="tree-node"
                onClick={() => props.onSelect?.(n.id)}
                onDoubleClick={() => parent && toggle(n.id)}
              >
                <Icon name={(on && n.openIcon) || n.icon} />
                <span className="label">{n.label}</span>
              </span>
            </div>
            {parent && expanded && branch(n.children!, depth + 1)}
          </li>
        );
      })}
    </ul>
  );
  return <div className="tree">{branch(props.nodes, 0)}</div>;
}

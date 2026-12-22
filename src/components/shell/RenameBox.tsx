import type { FsNode } from "../../store/fs";
import { displayName, renameNode } from "../../lib/files";

/** Inline label editor (F2): Enter or blur commits, Esc cancels. */
export function RenameBox({ node, done }: { node: FsNode; done: () => void }) {
  const shown = displayName(node),
    hidden = node.name.slice(shown.length); // an extension Explorer hides stays as it is
  return (
    <textarea
      className="rename"
      autoFocus
      defaultValue={shown}
      rows={1}
      spellCheck={false}
      onFocus={(e) => e.currentTarget.select()}
      onMouseDown={(e) => e.stopPropagation()}
      onDoubleClick={(e) => e.stopPropagation()}
      onKeyDown={(e) => {
        e.stopPropagation();
        if (e.key === "Escape") e.currentTarget.value = shown; // blur then renames to the same name: a no-op
        if (e.key === "Enter" || e.key === "Escape") {
          e.preventDefault();
          e.currentTarget.blur();
        }
      }}
      onBlur={(e) => {
        const name = e.currentTarget.value.trim();
        renameNode(node.id, name && name + hidden);
        done();
      }}
    />
  );
}

import { BIN, extOf, type FsNode, type Nodes } from "../store/fs";

/** "*.txt" and "no?es" are patterns over the whole name; anything else matches part of it. */
function nameTest(pattern: string) {
  const p = pattern.trim().toLowerCase();
  if (!/[*?]/.test(p)) return (name: string) => name.includes(p);
  const source = p
    .replace(/[.+^${}()|[\]\\]/g, "\\$&")
    .replace(/\*/g, ".*")
    .replace(/\?/g, ".");
  const re = new RegExp(`^${source}$`);
  return (name: string) => re.test(name);
}

// Pictures and sounds are stored as data URLs; a word search over those would only find noise.
const TEXT = new Set(["txt", "ini", "bat", "log", "rtf", "tune", ""]);
const plain = (n: FsNode) => (extOf(n.name) === "rtf" ? n.content.replace(/<[^>]*>/g, " ") : n.content);

/** Everything below `from` whose name and content match. Empty criteria match everything. */
export function findFiles(nodes: Nodes, from: string, name: string, text: string): FsNode[] {
  const fits = nameTest(name),
    phrase = text.trim().toLowerCase();
  const below = (n: FsNode) => {
    for (let id = n.parentId; id; id = nodes[id]?.parentId ?? null) if (id === from) return true;
    return false;
  };
  return Object.values(nodes).filter(
    (n) =>
      n.parentId !== BIN &&
      below(n) &&
      fits(n.name.toLowerCase()) &&
      (!phrase || (n.type === "file" && TEXT.has(extOf(n.name)) && plain(n).toLowerCase().includes(phrase))),
  );
}

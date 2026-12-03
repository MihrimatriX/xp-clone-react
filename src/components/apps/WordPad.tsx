import { useEffect, useRef, useState, type KeyboardEvent } from "react";
import type { MenuItem } from "../shell/ContextMenu";
import { fileDialog, type Filter } from "../shell/FileDialog";
import { MenuBar } from "../shell/MenuBar";
import { askSave, msgBox } from "../shell/MessageBox";
import { useCloseGuard, useTitle } from "../shell/Window";
import type { AppProps } from "../../lib/registry";
import { Icon, cls } from "../../lib/ui";
import { sanitize, textToHtml } from "../../lib/wordpad";
import { DOCS, extOf, useFs } from "../../store/fs";
import { useWindows } from "../../store/windows";
import "../../styles/wordpad.css";

const FILTERS: Filter[] = [
  { label: "Rich Text Format (*.rtf)", exts: ["rtf"] },
  { label: "Text Documents (*.txt)", exts: ["txt"] },
  { label: "All Documents", exts: [] },
];
const FONTS = [
  "Arial",
  "Comic Sans MS",
  "Courier New",
  "Georgia",
  "Tahoma",
  "Times New Roman",
  "Trebuchet MS",
  "Verdana",
];
// execCommand("fontSize") only takes the HTML sizes 1–7; these are their point sizes.
const SIZES = [8, 10, 12, 14, 18, 24, 36];
const COLORS = [
  "#000000",
  "#800000",
  "#008000",
  "#808000",
  "#000080",
  "#800080",
  "#008080",
  "#808080",
  "#ff0000",
  "#0000ff",
];
const fs = () => useFs.getState();
const STATES = [
  "bold",
  "italic",
  "underline",
  "justifyLeft",
  "justifyCenter",
  "justifyRight",
  "insertUnorderedList",
] as const;
// Bold / italic / underline toggled at a bare caret live only in the browser's "typing style", which
// Chrome drops on Enter or any paragraph command, so the old formatting creeps back. Snapshot and reapply it.
const INLINE = ["bold", "italic", "underline"] as const;
type Inline = (typeof INLINE)[number];
const inlineStyle = () => INLINE.map((c) => document.queryCommandState(c));
const restoreInline = (before: boolean[]) =>
  INLINE.forEach((c, i) => {
    if (document.queryCommandState(c) !== before[i]) document.execCommand(c);
  });
type Active = Partial<Record<(typeof STATES)[number], boolean>>;

const load = (id: string | undefined) => {
  const n = fs().nodes[id ?? ""];
  if (!n) return "";
  return extOf(n.name) === "rtf" ? sanitize(n.content) : textToHtml(n.content);
};

export default function WordPad({ win }: AppProps) {
  const [fileId, setFileId] = useState(win.props.fileId);
  const [initial] = useState(() => load(win.props.fileId));
  const [dirty, setDirty] = useState(false);
  const [active, setActive] = useState<Active>({});
  const [font, setFont] = useState({ name: "Arial", size: 10 });
  const [bars, setBars] = useState({ toolbar: true, format: true, ruler: true, status: true });
  const page = useRef<HTMLDivElement>(null);
  const name = useFs((s) => s.nodes[fileId ?? ""]?.name) ?? "Document";
  useTitle(win.id, `${name} - WordPad`);

  // The editable area is uncontrolled: React sets the first content, the browser owns it after that.
  useEffect(() => {
    if (page.current) page.current.innerHTML = initial;
    page.current?.focus();
    document.execCommand("styleWithCSS", false, "true");
  }, [initial]);
  // Reflect the caret's formatting in the format bar, like WordPad's pressed B / I / U buttons.
  useEffect(() => {
    const sync = () => {
      if (!page.current?.contains(document.getSelection()?.anchorNode ?? null)) return;
      setActive(Object.fromEntries(STATES.map((c) => [c, document.queryCommandState(c)])));
      const face = String(document.queryCommandValue("fontName")).replace(/["']/g, "").split(",")[0]!.trim();
      const size = Number(document.queryCommandValue("fontSize"));
      setFont((f) => ({
        name: FONTS.find((x) => x.toLowerCase() === face.toLowerCase()) ?? f.name,
        size: SIZES[size - 1] ?? f.size,
      }));
    };
    document.addEventListener("selectionchange", sync);
    return () => document.removeEventListener("selectionchange", sync);
  }, []);

  const html = () => page.current?.innerHTML ?? "";
  const exec = (command: string, value?: string) => {
    page.current?.focus();
    const typing = inlineStyle();
    document.execCommand(command, false, value);
    if (!INLINE.includes(command as Inline)) restoreInline(typing);
    setDirty(true);
  };
  const setContent = (id: string | undefined, content: string) => {
    if (page.current) page.current.innerHTML = content;
    setFileId(id);
    setDirty(false);
  };
  const writeTo = (id: string) => {
    // A .txt keeps only the text, as WordPad warns it will.
    fs().write(id, extOf(fs().nodes[id]?.name ?? "") === "txt" ? (page.current?.innerText ?? "") : html());
    setFileId(id);
    setDirty(false);
    return true;
  };
  const saveAs = async () => {
    const id = await fileDialog({ mode: "save", filters: FILTERS, name: fileId ? name : "Document.rtf", folder: DOCS });
    return !!id && writeTo(id);
  };
  const save = async () => (fileId && fs().nodes[fileId] ? writeTo(fileId) : saveAs());
  const settle = async () => !dirty || askSave(`Save changes to ${name}?`, "WordPad", save);
  useCloseGuard(win.id, settle);
  const newDoc = async () => {
    if (await settle()) setContent(undefined, "");
  };
  const open = async () => {
    if (!(await settle())) return;
    const id = await fileDialog({ mode: "open", filters: FILTERS, folder: DOCS });
    if (id) setContent(id, load(id));
  };
  const dateTime = () =>
    exec("insertText", new Date().toLocaleString("en-US", { dateStyle: "short", timeStyle: "short" }));
  const paste = async () => {
    const t = await navigator.clipboard.readText().catch(() => "");
    if (t) exec("insertText", t);
  };

  const keys = (e: KeyboardEvent) => {
    const k = e.key.toLowerCase();
    if (k === "enter" && !e.ctrlKey && !e.altKey) {
      const typing = inlineStyle();
      // The new paragraph exists once the browser's default action has run; restore the style there.
      requestAnimationFrame(() => restoreInline(typing));
      return;
    }
    const act = e.ctrlKey
      ? (
          {
            s: save,
            o: open,
            n: newDoc,
            b: () => exec("bold"),
            i: () => exec("italic"),
            u: () => exec("underline"),
            l: () => exec("justifyLeft"),
            e: () => exec("justifyCenter"),
            r: () => exec("justifyRight"),
          } as Record<string, () => unknown>
        )[k]
      : undefined;
    if (act) {
      e.preventDefault();
      void act();
    }
  };
  const toggle = (k: keyof typeof bars) => setBars((b) => ({ ...b, [k]: !b[k] }));
  const menus: Record<string, MenuItem[]> = {
    File: [
      { label: "New", hint: "Ctrl+N", onClick: newDoc },
      { label: "Open...", hint: "Ctrl+O", onClick: open },
      { label: "Save", hint: "Ctrl+S", onClick: save },
      { label: "Save As...", onClick: saveAs },
      "-",
      { label: "Exit", onClick: () => useWindows.getState().requestClose(win.id) },
    ],
    Edit: [
      { label: "Undo", hint: "Ctrl+Z", onClick: () => exec("undo") },
      { label: "Redo", hint: "Ctrl+Y", onClick: () => exec("redo") },
      "-",
      { label: "Cut", hint: "Ctrl+X", onClick: () => exec("cut") },
      { label: "Copy", hint: "Ctrl+C", onClick: () => exec("copy") },
      { label: "Paste", hint: "Ctrl+V", onClick: paste },
      { label: "Clear", hint: "Del", onClick: () => exec("delete") },
      { label: "Select All", hint: "Ctrl+A", onClick: () => exec("selectAll") },
    ],
    View: [
      { label: "Toolbar", checked: bars.toolbar, onClick: () => toggle("toolbar") },
      { label: "Format Bar", checked: bars.format, onClick: () => toggle("format") },
      { label: "Ruler", checked: bars.ruler, onClick: () => toggle("ruler") },
      { label: "Status Bar", checked: bars.status, onClick: () => toggle("status") },
    ],
    Insert: [{ label: "Date and Time...", onClick: dateTime }],
    Format: [
      { label: "Bullet Style", checked: !!active.insertUnorderedList, onClick: () => exec("insertUnorderedList") },
      "-",
      { label: "Align Left", hint: "Ctrl+L", onClick: () => exec("justifyLeft") },
      { label: "Center", hint: "Ctrl+E", onClick: () => exec("justifyCenter") },
      { label: "Align Right", hint: "Ctrl+R", onClick: () => exec("justifyRight") },
    ],
    Help: [
      {
        label: "About WordPad",
        onClick: () => msgBox("WordPad\nPart of the XP Desktop clone.", { title: "About WordPad" }),
      },
    ],
  };
  const fmt = (cmd: (typeof STATES)[number], icon: string, title: string) => (
    <button
      className={cls("wp-btn flat", active[cmd] && "on")}
      title={title}
      aria-label={title}
      aria-pressed={!!active[cmd]}
      onMouseDown={(e) => e.preventDefault()} // keep the selection in the page
      onClick={() => exec(cmd)}
    >
      <Icon name={icon} />
    </button>
  );
  return (
    <div className="wordpad">
      <MenuBar menus={menus} />
      {bars.toolbar && (
        <div className="wp-bar">
          <button className="wp-btn flat" title="New" onClick={newDoc}>
            <Icon name="file-doc" />
          </button>
          <button className="wp-btn flat" title="Open" onClick={open}>
            <Icon name="folder" />
          </button>
          <button className="wp-btn flat" title="Save" onClick={save}>
            <Icon name="wp-save" />
          </button>
          <span className="wp-sep" />
          <button className="wp-btn flat" title="Date/Time" onMouseDown={(e) => e.preventDefault()} onClick={dateTime}>
            <Icon name="wp-clock" />
          </button>
        </div>
      )}
      {bars.format && (
        <div className="wp-bar">
          <select
            className="wp-font"
            aria-label="Font"
            value={font.name}
            onChange={(e) => {
              setFont((f) => ({ ...f, name: e.target.value }));
              exec("fontName", e.target.value);
            }}
          >
            {FONTS.map((f) => (
              <option key={f} style={{ fontFamily: f }}>
                {f}
              </option>
            ))}
          </select>
          <select
            className="wp-size"
            aria-label="Font Size"
            value={font.size}
            onChange={(e) => {
              setFont((f) => ({ ...f, size: +e.target.value }));
              exec("fontSize", String(SIZES.indexOf(+e.target.value) + 1));
            }}
          >
            {SIZES.map((s) => (
              <option key={s} value={s}>
                {s}
              </option>
            ))}
          </select>
          <span className="wp-sep" />
          {fmt("bold", "wp-bold", "Bold (Ctrl+B)")}
          {fmt("italic", "wp-italic", "Italic (Ctrl+I)")}
          {fmt("underline", "wp-underline", "Underline (Ctrl+U)")}
          <span className="wp-colors" title="Color">
            {COLORS.map((c) => (
              <button
                key={c}
                className="wp-color flat"
                style={{ background: c }}
                aria-label={`Color ${c}`}
                onMouseDown={(e) => e.preventDefault()}
                onClick={() => exec("foreColor", c)}
              />
            ))}
          </span>
          <span className="wp-sep" />
          {fmt("justifyLeft", "wp-left", "Align Left (Ctrl+L)")}
          {fmt("justifyCenter", "wp-center", "Center (Ctrl+E)")}
          {fmt("justifyRight", "wp-right", "Align Right (Ctrl+R)")}
          {fmt("insertUnorderedList", "wp-bullets", "Bullets")}
        </div>
      )}
      {bars.ruler && <div className="wp-ruler" aria-hidden />}
      <div className="wp-scroll">
        <div
          ref={page}
          className="wp-page"
          contentEditable
          suppressContentEditableWarning
          spellCheck={false}
          role="textbox"
          aria-multiline
          aria-label="Document"
          onInput={() => setDirty(true)}
          onKeyDown={keys}
        />
      </div>
      {bars.status && (
        <div className="status-bar">
          <p className="status-bar-field">For Help, press F1</p>
          <p className="status-bar-field wp-num">NUM</p>
        </div>
      )}
    </div>
  );
}

import { useRef, useState, type KeyboardEvent } from "react";
import { aboutBox } from "../shell/AboutBox";
import type { MenuItem } from "../shell/ContextMenu";
import { fileDialog, type Filter } from "../shell/FileDialog";
import { useFind } from "../shell/FindBox";
import { fontBox } from "../shell/FontBox";
import { MenuBar } from "../shell/MenuBar";
import { askBox, askSave, msgBox } from "../shell/MessageBox";
import { pageSetup, printPage } from "../shell/PageSetup";
import { useCloseGuard, useTitle } from "../shell/Window";
import { useFs } from "../../store/fs";
import { useSettings } from "../../store/settings";
import { useWindows } from "../../store/windows";
import { clockText, systemTime } from "../../lib/clock";
import type { AppProps } from "../../lib/registry";
import { textToHtml } from "../../lib/wordpad";
import "../../styles/notepad.css";

const FILTERS: Filter[] = [
  { label: "Text Documents (*.txt)", exts: ["txt"] },
  { label: "All Files", exts: [] },
];
const fs = () => useFs.getState();
const stamp = () => {
  const now = systemTime();
  return `${clockText(now)} ${now.toLocaleDateString("en-US")}`;
};
/** A file's text. Notepad adds the time and date to files that start with .LOG. */
const read = (id: string | undefined) => {
  const content = fs().nodes[id ?? ""]?.content ?? "";
  return { content, text: content.startsWith(".LOG") ? `${content}\n${stamp()}\n` : content };
};

export default function Notepad({ win }: AppProps) {
  const [fileId, setFileId] = useState(win.props.fileId);
  const [initial] = useState(() => read(win.props.fileId));
  const [text, setText] = useState(initial.text);
  const [saved, setSaved] = useState(initial.content);
  const { wrap, status, font } = useSettings((s) => s.notepad);
  const setView = (p: Partial<{ wrap: boolean; status: boolean; font: typeof font }>) =>
    useSettings.getState().update({ notepad: { ...useSettings.getState().notepad, ...p } });
  const [caret, setCaret] = useState([0, 0]);
  const area = useRef<HTMLTextAreaElement>(null);
  const name = useFs((s) => s.nodes[fileId ?? ""]?.name) ?? "Untitled";
  useTitle(win.id, `${name} - Notepad`);

  const load = (id: string | undefined) => {
    const file = read(id);
    setFileId(id);
    setText(file.text);
    setSaved(file.content);
  };
  const saveAs = async () => {
    const id = await fileDialog({ mode: "save", filters: FILTERS, name: fileId ? name : "*.txt" });
    if (!id) return false;
    fs().write(id, text);
    setFileId(id);
    setSaved(text);
    return true;
  };
  const save = async () => {
    if (!fileId || !fs().nodes[fileId]) return saveAs();
    fs().write(fileId, text);
    setSaved(text);
    return true;
  };
  /** XP's "Do you want to save the changes?" — true when it's fine to throw the text away. */
  const settle = async () =>
    text === saved ||
    askSave(`The text in the ${name} file has changed.\n\nDo you want to save the changes?`, "Notepad", save);
  useCloseGuard(win.id, settle);
  const newFile = async () => {
    if (await settle()) load(undefined);
  };
  const open = async () => {
    if (!(await settle())) return;
    const id = await fileDialog({ mode: "open", filters: FILTERS });
    if (id) load(id);
  };
  const print = () =>
    printPage(
      name,
      textToHtml(text),
      `div { white-space: pre-wrap; font: ${font.italic ? "italic " : ""}${font.bold ? "bold " : ""}${font.size}pt "${font.name}" }`,
      true,
    );

  // execCommand keeps the textarea's own undo history intact, which setting `value` would wipe.
  const edit = (command: string, value?: string) => {
    area.current?.focus();
    document.execCommand(command, false, value);
  };
  const paste = async () => {
    const t = await navigator.clipboard.readText().catch(() => "");
    if (t) edit("insertText", t);
  };
  const select = (from: number, to: number) => {
    const a = area.current!;
    // Leaving and entering again is what makes the browser scroll the selection into view.
    a.blur();
    a.setSelectionRange(from, to);
    a.focus();
    setCaret([from, to]);
  };
  const find = useFind(
    win,
    {
      text: () => area.current?.value ?? "",
      selection: () => [area.current?.selectionStart ?? 0, area.current?.selectionEnd ?? 0],
      select,
      replace: (value) => edit(value ? "insertText" : "delete", value),
    },
    { title: "Notepad", notFound: (what) => `Cannot find "${what}"` },
  );
  const line = text.slice(0, caret[0]).split("\n").length;
  const goTo = async () => {
    const v = await askBox("Go To Line", { line: String(line) }, (v, set) => (
      <label className="field-row wide-field">
        <span>Line Number:</span>
        <input autoFocus value={v.line} onChange={(e) => set({ line: e.target.value.replace(/\D/g, "") })} />
      </label>
    ));
    if (!v) return;
    const lines = text.split("\n");
    if (+v.line < 1 || +v.line > lines.length)
      return void msgBox("Line number out of range", { title: "Notepad - Goto Line", kind: null });
    const at = lines.slice(0, +v.line - 1).join("\n").length + (+v.line > 1 ? 1 : 0);
    select(at, at);
  };
  const chooseFont = async () => {
    const f = await fontBox(font);
    if (f) setView({ font: f });
  };
  const timeDate = () => edit("insertText", stamp());
  const keys = (e: KeyboardEvent) => {
    if (find.onKey(e)) return;
    const k = e.key.toLowerCase();
    const act = e.ctrlKey
      ? {
          s: save,
          o: open,
          n: newFile,
          p: print,
          f: () => find.open("find"),
          h: () => find.open("replace"),
          g: () => !wrap && goTo(),
        }[k]
      : k === "f5"
        ? timeDate
        : undefined;
    if (act) {
      e.preventDefault();
      void act();
    }
  };

  const none = caret[0] === caret[1];
  const menus: Record<string, MenuItem[]> = {
    File: [
      { label: "New", hint: "Ctrl+N", onClick: newFile },
      { label: "Open...", hint: "Ctrl+O", onClick: open },
      { label: "Save", hint: "Ctrl+S", onClick: save },
      { label: "Save As...", onClick: saveAs },
      "-",
      { label: "Page Setup...", onClick: () => pageSetup(true) },
      { label: "Print...", hint: "Ctrl+P", onClick: print },
      "-",
      { label: "Exit", onClick: () => useWindows.getState().requestClose(win.id) },
    ],
    Edit: [
      { label: "Undo", hint: "Ctrl+Z", onClick: () => edit("undo") },
      "-",
      { label: "Cut", hint: "Ctrl+X", disabled: none, onClick: () => edit("cut") },
      { label: "Copy", hint: "Ctrl+C", disabled: none, onClick: () => edit("copy") },
      { label: "Paste", hint: "Ctrl+V", onClick: paste },
      { label: "Delete", hint: "Del", disabled: none, onClick: () => edit("delete") },
      "-",
      { label: "Find...", hint: "Ctrl+F", disabled: !text, onClick: () => find.open("find") },
      { label: "Find Next", hint: "F3", disabled: !text, onClick: find.next },
      { label: "Replace...", hint: "Ctrl+H", onClick: () => find.open("replace") },
      { label: "Go To...", hint: "Ctrl+G", disabled: wrap, onClick: goTo },
      "-",
      { label: "Select All", hint: "Ctrl+A", onClick: () => select(0, text.length) },
      { label: "Time/Date", hint: "F5", onClick: timeDate },
    ],
    Format: [
      { label: "Word Wrap", checked: wrap, onClick: () => setView({ wrap: !wrap }) },
      { label: "Font...", onClick: chooseFont },
    ],
    // Like XP, the status bar is unavailable while Word Wrap is on.
    View: [
      { label: "Status Bar", checked: status && !wrap, disabled: wrap, onClick: () => setView({ status: !status }) },
    ],
    Help: [
      { label: "Help Topics", onClick: () => useWindows.getState().open("helpctr") },
      "-",
      { label: "About Notepad", onClick: () => aboutBox("Notepad", "notepad") },
    ],
  };
  const before = text.slice(0, caret[0]);
  return (
    <div className="notepad">
      <MenuBar menus={menus} />
      <textarea
        ref={area}
        autoFocus
        spellCheck={false}
        value={text}
        wrap={wrap ? "soft" : "off"}
        style={{
          fontFamily: `"${font.name}", "Lucida Console", monospace`,
          fontSize: `${font.size}pt`,
          fontWeight: font.bold ? "bold" : "normal",
          fontStyle: font.italic ? "italic" : "normal",
        }}
        onChange={(e) => setText(e.target.value)}
        onKeyDown={keys}
        onSelect={(e) => setCaret([e.currentTarget.selectionStart, e.currentTarget.selectionEnd])}
      />
      {status && !wrap && (
        <div className="status-bar">
          <p className="status-bar-field" />
          <p className="status-bar-field">
            Ln {line}, Col {before.length - before.lastIndexOf("\n")}
          </p>
        </div>
      )}
      {find.box}
    </div>
  );
}

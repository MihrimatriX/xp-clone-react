import { useEffect, useRef, useState, type KeyboardEvent } from "react";
import { aboutBox } from "../shell/AboutBox";
import { openMenuUnder, type MenuItem } from "../shell/ContextMenu";
import { fileDialog, type Filter } from "../shell/FileDialog";
import { useFind } from "../shell/FindBox";
import { FONTS, FONT_SIZES, TEXT_COLORS, fontBox } from "../shell/FontBox";
import { MenuBar } from "../shell/MenuBar";
import { askBox, askSave, msgBox } from "../shell/MessageBox";
import { pageSetup, printPage } from "../shell/PageSetup";
import { useCloseGuard, useTitle } from "../shell/Window";
import { Check } from "./PropertySheet";
import { systemTime } from "../../lib/clock";
import type { AppProps } from "../../lib/registry";
import { Icon, cls } from "../../lib/ui";
import { sanitize, selectOffsets, selectedOffsets, textToHtml } from "../../lib/wordpad";
import { DOCS, extOf, useFs } from "../../store/fs";
import { useWindows } from "../../store/windows";
import "../../styles/wordpad.css";

const FILTERS: Filter[] = [
  { label: "Rich Text Format (*.rtf)", exts: ["rtf"] },
  { label: "Text Documents (*.txt)", exts: ["txt"] },
  { label: "All Documents", exts: [] },
];
const DOC_TYPES = ["Rich Text Document", "Text Document", "Unicode Text Document"];
const WRAPS = { none: "No wrap", window: "Wrap to window", ruler: "Wrap to ruler" };
const RULER = 6; // inches between the ruler's margins
const fs = () => useFs.getState();
const STATES = [
  "bold",
  "italic",
  "underline",
  "strikeThrough",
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
/** Every way WordPad offers to write a moment. */
const dateFormats = (d: Date) => {
  const f = (o: Intl.DateTimeFormatOptions, locale = "en-US") => d.toLocaleString(locale, o);
  const two = { day: "2-digit", month: "2-digit" } as const;
  return [
    f({ dateStyle: "short" }),
    f({ ...two, year: "2-digit" }),
    f({ ...two, year: "numeric" }),
    f({ ...two, year: "2-digit" }, "en-GB"),
    f({ ...two, year: "numeric" }, "sv-SE"),
    f({ day: "2-digit", month: "short", year: "2-digit" }, "en-GB").replace(/ /g, "-"),
    f({ dateStyle: "full" }),
    f({ dateStyle: "long" }),
    f({ dateStyle: "full" }, "en-GB"),
    f({ dateStyle: "long" }, "en-GB"),
    f({ timeStyle: "medium" }),
    f({ timeStyle: "medium" }, "en-GB"),
  ].filter((x, i, all) => all.indexOf(x) === i);
};

const load = (id: string | undefined) => {
  const n = fs().nodes[id ?? ""];
  if (!n) return "";
  return extOf(n.name) === "rtf" ? sanitize(n.content) : textToHtml(n.content);
};

function Tool(p: { icon: string; title: string; disabled?: boolean; onClick: () => unknown }) {
  return (
    <button
      className="wp-btn flat"
      title={p.title}
      disabled={p.disabled}
      onMouseDown={(e) => e.preventDefault()} // keep the selection in the page
      onClick={() => void p.onClick()}
    >
      <Icon name={p.icon} />
    </button>
  );
}

export default function WordPad({ win }: AppProps) {
  const [fileId, setFileId] = useState(win.props.fileId);
  const [initial] = useState(() => load(win.props.fileId));
  const [dirty, setDirty] = useState(false);
  const [active, setActive] = useState<Active>({});
  const [font, setFont] = useState({ name: "Arial", size: 10 });
  const [none, setNone] = useState(true); // nothing is selected
  const [plain, setPlain] = useState(false); // a text document: saved as .txt by default
  const [wrap, setWrap] = useState<keyof typeof WRAPS>("ruler");
  const typedSize = useRef(0);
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
      const node = document.getSelection()!.anchorNode!;
      const px = parseFloat(getComputedStyle(node instanceof Element ? node : node.parentElement!).fontSize);
      setNone(document.getSelection()!.isCollapsed);
      setFont({
        name: FONTS.find((x) => x.toLowerCase() === face.toLowerCase()) ?? "Arial",
        size: Math.round(px * 0.75),
      });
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
  // execCommand only knows seven sizes, so text is marked with the largest and then given the real one.
  const applySize = () =>
    page.current?.querySelectorAll<HTMLElement>("[style*='xxx-large']").forEach((el) => {
      el.style.fontSize = `${typedSize.current}pt`;
    });
  const setSize = (size: number) => {
    typedSize.current = size;
    exec("fontSize", "7");
    applySize();
    setFont((f) => ({ ...f, size }));
  };
  const find = useFind(
    win,
    {
      text: () => page.current?.textContent ?? "",
      selection: () => (page.current ? selectedOffsets(page.current) : [0, 0]),
      select: (from, to) => {
        page.current?.focus();
        if (page.current) selectOffsets(page.current, from, to);
      },
      replace: (value) => exec(value ? "insertText" : "delete", value),
    },
    { title: "WordPad", notFound: () => "WordPad has finished searching the document.", whole: true },
  );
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
    const id = await fileDialog({
      mode: "save",
      filters: FILTERS,
      name: fileId ? name : plain ? "Document.txt" : "Document.rtf",
      folder: DOCS,
    });
    return !!id && writeTo(id);
  };
  const save = async () => (fileId && fs().nodes[fileId] ? writeTo(fileId) : saveAs());
  const settle = async () => !dirty || askSave(`Save changes to ${name}?`, "WordPad", save);
  useCloseGuard(win.id, settle);
  const newDoc = async () => {
    const v = await askBox("New", { type: DOC_TYPES[0]! }, (v, set) => (
      <>
        <label>New document type:</label>
        {listOf(DOC_TYPES, v.type, (type) => set({ type }))}
      </>
    ));
    if (!v || !(await settle())) return;
    setContent(undefined, "");
    setPlain(v.type !== DOC_TYPES[0]);
  };
  const print = () =>
    printPage(name, sanitize(html()), "body { font: 10pt Arial } ul { margin: 0; padding-left: 24px }");
  const open = async () => {
    if (!(await settle())) return;
    const id = await fileDialog({ mode: "open", filters: FILTERS, folder: DOCS });
    if (id) setContent(id, load(id));
  };
  const dateTime = async () => {
    const formats = dateFormats(systemTime());
    const v = await askBox("Date and Time", { format: formats[0]! }, (v, set) => (
      <>
        <label>Available formats:</label>
        {listOf(formats, v.format, (format) => set({ format }))}
      </>
    ));
    if (v) exec("insertText", v.format);
  };
  const chooseFont = async () => {
    const now = {
      ...font,
      bold: !!active.bold,
      italic: !!active.italic,
      underline: !!active.underline,
      strike: !!active.strikeThrough,
      color: "#000000",
    };
    const range = document.getSelection()?.rangeCount ? document.getSelection()!.getRangeAt(0).cloneRange() : null;
    const f = await fontBox(now);
    if (!f) return;
    page.current?.focus();
    if (range) {
      document.getSelection()?.removeAllRanges();
      document.getSelection()?.addRange(range);
    }
    if (f.name !== now.name) exec("fontName", f.name);
    if (f.size !== now.size) setSize(f.size);
    if (f.bold !== now.bold) exec("bold");
    if (f.italic !== now.italic) exec("italic");
    if (f.underline !== now.underline) exec("underline");
    if (f.strike !== now.strike) exec("strikeThrough");
    if (f.color !== now.color) exec("foreColor", f.color);
  };
  const paragraph = async () => {
    const root = page.current;
    if (!root) return;
    // The first line starts out as bare text; indents need a block to sit on.
    if (!root.firstElementChild || root.firstChild instanceof Text) document.execCommand("formatBlock", false, "div");
    const range = document.getSelection()?.rangeCount ? document.getSelection()!.getRangeAt(0) : null;
    const blocks = [...root.children].filter(
      (el): el is HTMLElement => el instanceof HTMLElement && !!range?.intersectsNode(el),
    );
    const inches = (css: string | undefined) => `${+(parseFloat(css || "0") || 0).toFixed(2)}"`;
    const first = blocks[0]?.style;
    const align = active.justifyCenter ? "Center" : active.justifyRight ? "Right" : "Left";
    const v = await askBox(
      "Paragraph",
      { left: inches(first?.marginLeft), right: inches(first?.marginRight), line: inches(first?.textIndent), align },
      (v, set) => (
        <>
          <fieldset>
            <legend>Indentation</legend>
            {(["left", "right", "line"] as const).map((k) => (
              <label key={k} className="field-row">
                <span>{{ left: "Left:", right: "Right:", line: "First line:" }[k]}</span>
                <input value={v[k]} onChange={(e) => set({ [k]: e.target.value })} />
              </label>
            ))}
          </fieldset>
          <label>
            Alignment:
            <select value={v.align} onChange={(e) => set({ align: e.target.value })}>
              {["Left", "Right", "Center"].map((a) => (
                <option key={a}>{a}</option>
              ))}
            </select>
          </label>
        </>
      ),
    );
    if (!v) return;
    const sizes = [v.left, v.right, v.line].map((n) => parseFloat(n));
    if (sizes.some(Number.isNaN))
      return void msgBox("This is not a valid measurement.", { title: "WordPad", kind: "warning" });
    for (const b of blocks)
      Object.assign(b.style, {
        marginLeft: sizes[0] ? `${sizes[0]}in` : "",
        marginRight: sizes[1] ? `${sizes[1]}in` : "",
        textIndent: sizes[2] ? `${sizes[2]}in` : "",
      });
    if (v.align !== align) exec(`justify${v.align}`);
    setDirty(true);
  };
  const options = async () => {
    const v = await askBox("Options", { ...bars, wrap }, (v, set) => (
      <>
        <fieldset>
          <legend>Word wrap</legend>
          {(Object.keys(WRAPS) as (keyof typeof WRAPS)[]).map((w) => (
            <Check
              key={w}
              radio
              id={`wp-wrap-${w}`}
              label={WRAPS[w]}
              checked={v.wrap === w}
              onChange={() => set({ wrap: w })}
            />
          ))}
        </fieldset>
        <fieldset>
          <legend>Toolbars</legend>
          {(["toolbar", "format", "ruler", "status"] as const).map((b) => (
            <Check key={b} id={`wp-bar-${b}`} label={BARS[b]} checked={v[b]} onChange={(on) => set({ [b]: on })} />
          ))}
        </fieldset>
      </>
    ));
    if (!v) return;
    setWrap(v.wrap);
    setBars({ toolbar: v.toolbar, format: v.format, ruler: v.ruler, status: v.status });
  };
  const paste = async () => {
    const t = await navigator.clipboard.readText().catch(() => "");
    if (t) exec("insertText", t);
  };

  const keys = (e: KeyboardEvent) => {
    if (find.onKey(e)) return;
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
            p: print,
            f: () => find.open("find"),
            h: () => find.open("replace"),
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
      { label: "New...", hint: "Ctrl+N", onClick: newDoc },
      { label: "Open...", hint: "Ctrl+O", onClick: open },
      { label: "Save", hint: "Ctrl+S", onClick: save },
      { label: "Save As...", onClick: saveAs },
      "-",
      { label: "Print...", hint: "Ctrl+P", onClick: print },
      { label: "Page Setup...", onClick: () => pageSetup(false) },
      "-",
      { label: "Exit", onClick: () => useWindows.getState().requestClose(win.id) },
    ],
    Edit: [
      { label: "Undo", hint: "Ctrl+Z", onClick: () => exec("undo") },
      "-",
      { label: "Cut", hint: "Ctrl+X", disabled: none, onClick: () => exec("cut") },
      { label: "Copy", hint: "Ctrl+C", disabled: none, onClick: () => exec("copy") },
      { label: "Paste", hint: "Ctrl+V", onClick: paste },
      { label: "Clear", hint: "Del", disabled: none, onClick: () => exec("delete") },
      { label: "Select All", hint: "Ctrl+A", onClick: () => exec("selectAll") },
      "-",
      { label: "Find...", hint: "Ctrl+F", onClick: () => find.open("find") },
      { label: "Find Next", hint: "F3", onClick: find.next },
      { label: "Replace...", hint: "Ctrl+H", onClick: () => find.open("replace") },
    ],
    View: [
      { label: "Toolbar", checked: bars.toolbar, onClick: () => toggle("toolbar") },
      { label: "Format Bar", checked: bars.format, onClick: () => toggle("format") },
      { label: "Ruler", checked: bars.ruler, onClick: () => toggle("ruler") },
      { label: "Status Bar", checked: bars.status, onClick: () => toggle("status") },
      "-",
      { label: "Options...", onClick: options },
    ],
    Insert: [{ label: "Date and Time...", onClick: dateTime }],
    Format: [
      { label: "Font...", onClick: chooseFont },
      { label: "Bullet Style", checked: !!active.insertUnorderedList, onClick: () => exec("insertUnorderedList") },
      { label: "Paragraph...", onClick: paragraph },
    ],
    Help: [
      { label: "Help Topics", onClick: () => useWindows.getState().open("helpctr") },
      "-",
      { label: "About WordPad", onClick: () => aboutBox("WordPad", "wordpad") },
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
  const colors = () =>
    [...TEXT_COLORS, ["Automatic", "#000000"] as const].map(([label, c]) => ({
      label,
      swatch: c,
      onClick: () => exec("foreColor", c),
    }));
  return (
    <div className="wordpad">
      <MenuBar menus={menus} />
      {bars.toolbar && (
        <div className="wp-bar">
          <Tool icon="wp-new" title="New" onClick={newDoc} />
          <Tool icon="wp-open" title="Open" onClick={open} />
          <Tool icon="wp-save" title="Save" onClick={save} />
          <span className="wp-sep" />
          <Tool icon="wp-print" title="Print" onClick={print} />
          <span className="wp-sep" />
          <Tool icon="wp-find" title="Find" onClick={() => find.open("find")} />
          <span className="wp-sep" />
          <Tool icon="wp-cut" title="Cut" disabled={none} onClick={() => exec("cut")} />
          <Tool icon="wp-copy" title="Copy" disabled={none} onClick={() => exec("copy")} />
          <Tool icon="wp-paste" title="Paste" onClick={paste} />
          <Tool icon="wp-undo" title="Undo" onClick={() => exec("undo")} />
          <span className="wp-sep" />
          <Tool icon="wp-clock" title="Date/Time" onClick={dateTime} />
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
              setSize(+e.target.value);
            }}
          >
            {(FONT_SIZES.includes(font.size) ? FONT_SIZES : [font.size, ...FONT_SIZES]).map((s) => (
              <option key={s} value={s}>
                {s}
              </option>
            ))}
          </select>
          <select className="wp-script" aria-label="Font Script">
            <option>Western</option>
          </select>
          <span className="wp-sep" />
          {fmt("bold", "wp-bold", "Bold (Ctrl+B)")}
          {fmt("italic", "wp-italic", "Italic (Ctrl+I)")}
          {fmt("underline", "wp-underline", "Underline (Ctrl+U)")}
          <button
            className="wp-btn flat"
            title="Color"
            onMouseDown={(e) => e.preventDefault()}
            onClick={(e) => openMenuUnder(e, colors())}
          >
            <Icon name="wp-palette" />
          </button>
          <span className="wp-sep" />
          {fmt("justifyLeft", "wp-left", "Align Left (Ctrl+L)")}
          {fmt("justifyCenter", "wp-center", "Center (Ctrl+E)")}
          {fmt("justifyRight", "wp-right", "Align Right (Ctrl+R)")}
          {fmt("insertUnorderedList", "wp-bullets", "Bullets")}
        </div>
      )}
      {bars.ruler && (
        <div className="wp-ruler" aria-hidden>
          <div style={{ width: `${RULER}in` }} />
          {Array.from({ length: 12 }, (_, i) => (
            <span key={i} style={{ left: `${i + 1}in` }}>
              {i + 1}
            </span>
          ))}
          <i />
          <i style={{ left: `${RULER}in` }} />
        </div>
      )}
      <div className="wp-scroll">
        <div
          ref={page}
          className={cls("wp-page", `wrap-${wrap}`)}
          style={wrap === "ruler" ? { width: `${RULER}in` } : undefined}
          contentEditable
          suppressContentEditableWarning
          spellCheck={false}
          role="textbox"
          aria-multiline
          aria-label="Document"
          onInput={() => {
            applySize();
            setDirty(true);
          }}
          onKeyDown={keys}
        />
      </div>
      {bars.status && (
        <div className="status-bar">
          <p className="status-bar-field">For Help, press F1</p>
          <p className="status-bar-field wp-num">NUM</p>
        </div>
      )}
      {find.box}
    </div>
  );
}

const BARS = { toolbar: "Toolbar", format: "Format Bar", ruler: "Ruler", status: "Status Bar" };
const listOf = (items: string[], picked: string, pick: (item: string) => void) => (
  <ul className="list-box wp-list" role="listbox">
    {items.map((t) => (
      <li
        key={t}
        role="option"
        aria-selected={t === picked}
        className={cls(t === picked && "selected")}
        onClick={() => pick(t)}
      >
        {t}
      </li>
    ))}
  </ul>
);

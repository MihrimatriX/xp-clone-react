import { useRef, useState, type KeyboardEvent } from "react";
import { findText, type Query } from "../../lib/textsearch";
import type { Win } from "../../store/windows";
import { Check } from "../apps/PropertySheet";
import { FloatBox } from "./FloatBox";
import { msgBox } from "./MessageBox";

/** What the dialog searches: a text area in Notepad, a formatted page in WordPad. */
interface Target {
  text(): string;
  selection(): [from: number, to: number];
  /** Moves the focus to the document and marks the match. */
  select(from: number, to: number): void;
  /** Types over the selection. */
  replace(value: string): void;
}
type Mode = "find" | "replace";

/** The Find and Replace dialogs of Notepad and WordPad. They stay open beside the document they belong to. */
export function useFind(
  win: Win,
  target: Target,
  o: { title: string; notFound: (what: string) => string; whole?: boolean },
) {
  const [mode, setMode] = useState<Mode | null>(null);
  const [query, setQuery] = useState<Query>({ what: "", matchCase: false, whole: false, up: false });
  const [value, setValue] = useState("");
  // Marking a match moves the focus to the document, but Enter must still mean "Find Next", not a new line.
  const found = useRef(false);

  const open = (m: Mode) => {
    const [from, to] = target.selection();
    const selected = target.text().slice(from, to);
    if (selected && !selected.includes("\n")) setQuery((q) => ({ ...q, what: selected }));
    setMode(m);
  };
  const next = (q = query) => {
    if (!q.what) return open("find");
    const i = findText(target.text(), q, ...target.selection());
    found.current = i >= 0 && !!mode;
    if (i >= 0) target.select(i, i + q.what.length);
    else void msgBox(o.notFound(q.what), { title: o.title });
  };
  const same = (a: string) => (query.matchCase ? a === query.what : a.toLowerCase() === query.what.toLowerCase());
  const replace = () => {
    if (same(target.text().slice(...target.selection()))) target.replace(value);
    next({ ...query, up: false });
  };
  const replaceAll = () => {
    // From the end backwards, so earlier matches keep their place.
    let from = target.text().length;
    for (;;) {
      const i = findText(target.text(), { ...query, up: true }, from, from);
      if (i < 0) break;
      target.select(i, i + query.what.length);
      target.replace(value);
      from = i;
    }
    if (from === target.text().length) next({ ...query, up: false }); // nothing to replace: says so
  };
  /** Keys pressed in the document; true when they were meant for the dialog. */
  const onKey = (e: KeyboardEvent) => {
    const mine = found.current && !!mode;
    found.current = false;
    if (e.key === "F3") next();
    else if (mine && e.key === "Enter") next();
    else if (mine && e.key === "Escape") setMode(null);
    else return false;
    e.preventDefault();
    return true;
  };
  const box = mode && (
    <FindBox
      mode={mode}
      win={win}
      query={query}
      value={value}
      whole={o.whole}
      set={(p) => setQuery({ ...query, ...p })}
      setValue={setValue}
      next={() => next()}
      replace={replace}
      replaceAll={replaceAll}
      close={() => setMode(null)}
    />
  );
  return { box, open, next: () => next(), onKey };
}

function FindBox(p: {
  mode: Mode;
  win: Win;
  query: Query;
  value: string;
  whole?: boolean;
  set: (p: Partial<Query>) => void;
  setValue: (v: string) => void;
  next: () => void;
  replace: () => void;
  replaceAll: () => void;
  close: () => void;
}) {
  const { query, set, mode } = p;
  // The buttons must not take the focus: a text area only shows its selection while it has it.
  const keep = { onMouseDown: (e: { preventDefault(): void }) => e.preventDefault() };
  return (
    <FloatBox
      title={mode === "find" ? "Find" : "Replace"}
      win={p.win}
      className="find-box"
      at={[60, 90]}
      size={[370, 200]}
      close={p.close}
      submit={p.next}
    >
      <div className="find-body">
        <div>
          <label>
            Find what:
            <input
              autoFocus
              value={query.what}
              onFocus={(e) => e.target.select()}
              onChange={(e) => set({ what: e.target.value })}
            />
          </label>
          {mode === "replace" && (
            <label>
              Replace with:
              <input value={p.value} onChange={(e) => p.setValue(e.target.value)} />
            </label>
          )}
          <div className="find-options">
            <div>
              {p.whole && (
                <Check
                  id="find-whole"
                  label="Match whole word only"
                  checked={query.whole}
                  onChange={(whole) => set({ whole })}
                />
              )}
              <Check
                id="find-case"
                label="Match case"
                checked={query.matchCase}
                onChange={(matchCase) => set({ matchCase })}
              />
            </div>
            {mode === "find" && !p.whole && (
              <fieldset>
                <legend>Direction</legend>
                <Check radio id="find-up" label="Up" checked={query.up} onChange={() => set({ up: true })} />
                <Check radio id="find-down" label="Down" checked={!query.up} onChange={() => set({ up: false })} />
              </fieldset>
            )}
          </div>
        </div>
        <div className="find-buttons">
          <button type="submit" disabled={!query.what} {...keep}>
            Find Next
          </button>
          {mode === "replace" && (
            <>
              <button type="button" disabled={!query.what} onClick={p.replace} {...keep}>
                Replace
              </button>
              <button type="button" disabled={!query.what} onClick={p.replaceAll} {...keep}>
                Replace All
              </button>
            </>
          )}
          <button type="button" onClick={p.close}>
            Cancel
          </button>
        </div>
      </div>
    </FloatBox>
  );
}

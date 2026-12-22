import { useState, type ReactNode } from "react";
import { useWindows, type Win } from "../../store/windows";
import { cls } from "../../lib/ui";
import "../../styles/property-sheet.css";

interface Props {
  win: Win;
  tabs: Record<string, ReactNode>;
  /** Runs on OK and Apply. Returning false keeps the sheet open. */
  apply?: () => boolean | void;
  dirty?: boolean; // enables Apply
  className?: string;
}

/** XP's tabbed dialog: property pages above OK, Cancel and Apply. `win.props.page` picks the first tab. */
export function PropertySheet({ win, tabs, apply, dirty = false, className }: Props) {
  const names = Object.keys(tabs);
  const [picked, setPicked] = useState({ tab: win.props.page, at: win.props.openedAt });
  // Asked to open again on another page: the sheet that is already up turns to it.
  if (picked.at !== win.props.openedAt) setPicked({ tab: win.props.page, at: win.props.openedAt });
  const tab = picked.tab && picked.tab in tabs ? picked.tab : names[0]!;
  const close = () => useWindows.getState().close(win.id);
  return (
    <form
      className={cls("sheet", className)}
      onSubmit={(e) => {
        e.preventDefault();
        if (apply?.() !== false) close();
      }}
      onKeyDown={(e) => {
        if (e.key === "Escape") close();
      }}
    >
      <menu role="tablist">
        {names.map((t) => (
          <button
            key={t}
            type="button"
            role="tab"
            aria-selected={tab === t}
            onClick={() => setPicked({ ...picked, tab: t })}
          >
            {t}
          </button>
        ))}
      </menu>
      <article role="tabpanel">{tabs[tab]}</article>
      <div className="sheet-buttons">
        <button type="submit">OK</button>
        <button type="button" onClick={close}>
          Cancel
        </button>
        <button type="button" disabled={!dirty} onClick={() => apply?.()}>
          Apply
        </button>
      </div>
    </form>
  );
}

/** A labelled checkbox or radio button; xp.css draws the box from the label, so the two need a shared id. */
export function Check(p: {
  id: string;
  label: ReactNode;
  checked: boolean;
  onChange: (on: boolean) => void;
  radio?: boolean;
  disabled?: boolean;
}) {
  return (
    <div className="field-row">
      <input
        id={p.id}
        type={p.radio ? "radio" : "checkbox"}
        checked={p.checked}
        disabled={p.disabled}
        onChange={(e) => p.onChange(p.radio || e.target.checked)}
      />
      <label htmlFor={p.id}>{p.label}</label>
    </div>
  );
}

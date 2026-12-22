import { APPLETS, CATEGORIES, CONTROL, VIRTUAL_NAMES, type Category } from "../../lib/places";
import { useWindows } from "../../store/windows";
import { Icon } from "../../lib/ui";
import "../../styles/control-panel.css";

type Go = (loc: string) => void;
/** Folders such as Printers and Faxes open in the same window, everything else in its own. */
const launch = (id: string, go: Go, page?: string) =>
  id in VIRTUAL_NAMES ? go(id) : useWindows.getState().open(id, page ? { page } : {});

/** Control Panel's front page: "Pick a category". */
export function CategoryView({ go }: { go: Go }) {
  return (
    <div className="cp-view" tabIndex={0}>
      <h1>Pick a category</h1>
      <div className="cp-categories">
        {CATEGORIES.map((c) => (
          <button
            key={c.id}
            className="cp-category flat"
            onClick={() => (c.tasks.length ? go(`${CONTROL}:${c.id}`) : launch(c.applets[0]!, go))}
          >
            <Icon name={c.icon} size={48} />
            <span>{c.title}</span>
          </button>
        ))}
      </div>
    </div>
  );
}

/** One category: its everyday tasks, then the Control Panel icons behind them. */
export function CategoryPage({ category, go }: { category: Category; go: Go }) {
  return (
    <div className="cp-view" tabIndex={0}>
      <div className="cp-heading">
        <Icon name={category.icon} size={48} />
        <span>{category.title}</span>
      </div>
      <h1>Pick a task...</h1>
      <ul className="cp-tasks">
        {category.tasks.map(([label, app, page]) => (
          <li key={label}>
            <button className="flat" onClick={() => launch(app, go, page)}>
              <Icon name="go" />
              {label}
            </button>
          </li>
        ))}
      </ul>
      <h1>or pick a Control Panel icon</h1>
      <div className="cp-categories">
        {category.applets.map((id) => (
          <button key={id} className="cp-category flat" title={APPLETS[id]!.about} onClick={() => launch(id, go)}>
            <Icon name={APPLETS[id]!.icon} size={32} />
            <span>{APPLETS[id]!.name}</span>
          </button>
        ))}
      </div>
    </div>
  );
}

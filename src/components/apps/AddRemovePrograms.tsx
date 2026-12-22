import { useState } from "react";
import { insertDisk } from "../../lib/places";
import type { AppProps } from "../../lib/registry";
import { Icon, cls } from "../../lib/ui";
import { useWindows } from "../../store/windows";
import { msgBox } from "../shell/MessageBox";
import { Check } from "./PropertySheet";
import "../../styles/control-panel.css";

const PROGRAMS = [
  { name: "MSN Messenger 7.5", icon: "messenger", size: 15.6, used: "frequently" },
  { name: "Windows Internet Explorer 7", icon: "globe", size: 5.41, used: "frequently" },
  { name: "Windows Media Player 9 Series", icon: "wmplayer", size: 11.2, used: "occasionally" },
  { name: "Windows XP Service Pack 3", icon: "app", size: 331, used: "" },
];
const DEFAULTS = [
  [
    "Microsoft Windows",
    "Restores the settings that Windows came with: Internet Explorer, Windows Media Player and Notepad.",
  ],
  [
    "Non-Microsoft",
    "Removes access to the Microsoft programs above and uses the ones installed on this computer instead.",
  ],
  ["Custom", "Lets you choose a program for each activity."],
] as const;
const PAGES = [
  ["Change or Remove Programs", "addremove"],
  ["Add New Programs", "cdrom"],
  ["Set Program Access and Defaults", "globe"],
] as const;
type Page = (typeof PAGES)[number][0];

export default function AddRemovePrograms({ win }: AppProps) {
  const asked = PAGES.find(([p]) => p === win.props.page)?.[0];
  const [page, setPage] = useState<Page>(asked ?? "Change or Remove Programs");
  return (
    <div className="appwiz">
      <nav>
        {PAGES.map(([title, icon]) => (
          <button key={title} className={cls("flat", page === title && "on")} onClick={() => setPage(title)}>
            <Icon name={icon} size={32} />
            {title}
          </button>
        ))}
      </nav>
      <div className="appwiz-page">
        {page === "Change or Remove Programs" ? <Installed /> : page === "Add New Programs" ? <AddNew /> : <Defaults />}
        <div className="sheet-buttons">
          <button onClick={() => useWindows.getState().close(win.id)}>Close</button>
        </div>
      </div>
    </div>
  );
}

function Installed() {
  const [sort, setSort] = useState<"name" | "size">("name");
  const [picked, setPicked] = useState(PROGRAMS[0]!.name);
  const list = [...PROGRAMS].sort((a, b) => (sort === "name" ? a.name.localeCompare(b.name) : b.size - a.size));
  return (
    <>
      <header>
        <span>Currently installed programs:</span>
        <label htmlFor="appwiz-sort">Sort by:</label>
        <select id="appwiz-sort" value={sort} onChange={(e) => setSort(e.target.value as typeof sort)}>
          <option value="name">Name</option>
          <option value="size">Size</option>
        </select>
      </header>
      <ul className="list-box program-list" role="listbox" aria-label="Installed programs" tabIndex={0}>
        {list.map((p) => {
          const on = p.name === picked;
          return (
            <li
              key={p.name}
              role="option"
              aria-selected={on}
              className={cls(on && "selected")}
              onClick={() => setPicked(p.name)}
            >
              <Icon name={p.icon} />
              <div>
                <b>{p.name}</b>
                {on && p.used && (
                  <span>To change this program or remove it from your computer, click Change/Remove.</span>
                )}
              </div>
              <dl>
                <dt>Size</dt>
                <dd>{p.size.toFixed(p.size < 10 ? 2 : p.size < 100 ? 1 : 0)}MB</dd>
                {on && p.used && (
                  <>
                    <dt>Used</dt>
                    <dd>{p.used}</dd>
                  </>
                )}
              </dl>
              {on && (
                <button
                  onClick={() =>
                    msgBox(
                      `You do not have sufficient access to uninstall ${p.name}. Please contact your system administrator.`,
                      { title: "Add or Remove Programs", kind: "error" },
                    )
                  }
                >
                  {p.used ? "Change/Remove" : "Remove"}
                </button>
              )}
            </li>
          );
        })}
      </ul>
    </>
  );
}

function AddNew() {
  return (
    <div className="appwiz-add">
      <section>
        <Icon name="cdrom" size={32} />
        <p>
          <b>Add a program from CD-ROM or floppy disk</b>
          <br />
          To add a program from a CD-ROM or floppy disk, click CD or Floppy.
        </p>
        <button onClick={() => insertDisk("D")}>CD or Floppy</button>
      </section>
      <section>
        <Icon name="earth" size={32} />
        <p>
          <b>Add programs from Microsoft</b>
          <br />
          To add new Windows features, device drivers, and system updates over the Internet, click Windows Update.
        </p>
        <button onClick={() => useWindows.getState().open("sysdm", { page: "Automatic Updates" })}>
          Windows Update
        </button>
      </section>
    </div>
  );
}

function Defaults() {
  const [choice, setChoice] = useState<string>("Microsoft Windows");
  return (
    <div className="appwiz-defaults">
      <p>
        A program configuration specifies default programs for certain activities, such as Web browsing and sending
        e-mail, and which programs are accessible from the Start menu, desktop, and other locations.
      </p>
      <b>Choose a configuration:</b>
      <div className="list-box">
        {DEFAULTS.map(([name, about]) => (
          <div key={name} className={cls("config", choice === name && "on")}>
            <Check
              radio
              id={`cfg-${name}`}
              label={<b>{name}</b>}
              checked={choice === name}
              onChange={() => setChoice(name)}
            />
            {choice === name && <p>{about}</p>}
          </div>
        ))}
      </div>
    </div>
  );
}

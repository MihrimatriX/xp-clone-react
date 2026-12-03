import { useEffect, useRef, useState } from "react";
import type { MenuItem } from "../shell/ContextMenu";
import { MenuBar } from "../shell/MenuBar";
import { confirmBox, msgBox } from "../shell/MessageBox";
import { apps, type AppProps } from "../../lib/registry";
import { nextCpu, processes, storageBytes } from "../../lib/taskmgr";
import { Icon, cls } from "../../lib/ui";
import { useSettings } from "../../store/settings";
import { useWindows } from "../../store/windows";
import "../../styles/taskmgr.css";

type Tab = "Applications" | "Processes" | "Performance";
const TABS: Tab[] = ["Applications", "Processes", "Performance"];
const HISTORY = 60;
const QUOTA = 5 * 1024 * 1024; // what browsers give localStorage, so the "disk" fills up for real
const kb = (bytes: number) => `${Math.round(bytes / 1024).toLocaleString("en-US")} K`;

/** Scrolling green-on-black line graph, like XP's CPU Usage History. */
function Graph({ values, max = 100 }: { values: number[]; max?: number }) {
  const ref = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    const c = ref.current!,
      g = c.getContext("2d")!;
    const { width: w, height: h } = c;
    g.fillStyle = "#000";
    g.fillRect(0, 0, w, h);
    // The grid scrolls left with the samples, which is what makes XP's graph feel alive.
    g.strokeStyle = "#008040";
    g.lineWidth = 1;
    const step = 12,
      shift = values.length % step;
    g.beginPath();
    for (let x = w - shift * (w / HISTORY); x > 0; x -= step * (w / HISTORY)) {
      g.moveTo(Math.round(x) + 0.5, 0);
      g.lineTo(Math.round(x) + 0.5, h);
    }
    for (let y = 0; y <= h; y += h / 8) {
      g.moveTo(0, Math.round(y) + 0.5);
      g.lineTo(w, Math.round(y) + 0.5);
    }
    g.stroke();
    g.strokeStyle = "#00ff00";
    g.beginPath();
    values.forEach((v, i) => {
      const x = w - (values.length - 1 - i) * (w / (HISTORY - 1)),
        y = h - (v / max) * (h - 2) - 1;
      if (i) g.lineTo(x, y);
      else g.moveTo(x, y);
    });
    g.stroke();
  }, [values, max]);
  return <canvas ref={ref} width={240} height={96} className="tm-graph" />;
}

/** The LED-style bar next to each graph. */
function Meter({ value, label }: { value: number; label: string }) {
  const lit = Math.round(value / 5);
  return (
    <div className="tm-meter">
      <div className="tm-leds">
        {Array.from({ length: 20 }, (_, i) => (
          <i key={i} className={cls(19 - i < lit && "on")} />
        ))}
      </div>
      <span>{label}</span>
    </div>
  );
}

export default function TaskManager({ win }: AppProps) {
  const wins = useWindows((s) => s.wins);
  const userName = useSettings((s) => s.userName);
  const [tab, setTab] = useState<Tab>("Applications");
  const [sel, setSel] = useState<string | number | null>(null);
  const [cpu, setCpu] = useState<number[]>(() => Array(HISTORY).fill(0));
  const [disk, setDisk] = useState(() => storageBytes(localStorage));
  const s = useWindows.getState();

  const tasks = wins.filter((w) => w.appId !== "run"); // XP lists Task Manager itself too
  const procs = processes(wins, userName);
  const now = cpu.at(-1) ?? 0;
  useEffect(() => {
    const t = setInterval(() => {
      setCpu((h) => [...h.slice(1 - HISTORY), nextCpu(h.at(-1) ?? 0, useWindows.getState().wins.length)]);
      setDisk(storageBytes(localStorage));
    }, 1000);
    return () => clearInterval(t);
  }, []);
  // A process's CPU share: the idle process takes whatever the rest leaves.
  const share = (pid: number, winId?: string) =>
    pid === 0 ? 100 - now : winId ? Math.round(now / Math.max(1, procs.filter((p) => p.winId).length)) : 0;

  const newTask = () => s.open("run");
  const endTask = (id: string) => void s.requestClose(id);
  const endProcess = async (pid: number) => {
    const p = procs.find((x) => x.pid === pid);
    if (!p) return;
    if (!p.winId)
      return msgBox(`Unable to Terminate Process\n\nThe operation could not be completed.\nAccess is denied.`, {
        title: "Unable to Terminate Process",
        kind: "error",
      });
    const ok = await confirmBox(
      "WARNING: Terminating a process can cause undesired results including loss of data and system instability. The process will not be given the chance to save its state or data before it is terminated. Are you sure you want to terminate the process?",
      "Task Manager Warning",
      "warning",
    );
    if (ok) s.close(p.winId); // no close guard: that's the point of End Process
  };

  const menus: Record<string, MenuItem[]> = {
    File: [
      { label: "New Task (Run...)", onClick: newTask },
      "-",
      { label: "Exit Task Manager", onClick: () => s.close(win.id) },
    ],
    View: TABS.map((t) => ({ label: t, checked: tab === t ? "radio" : false, onClick: () => setTab(t) })),
    Help: [
      {
        label: "About Task Manager",
        onClick: () => msgBox("Windows Task Manager\nPart of the XP Desktop clone.", { title: "About Task Manager" }),
      },
    ],
  };

  return (
    <div className="taskmgr">
      <MenuBar menus={menus} />
      <div className="tm-body">
        <menu role="tablist">
          {TABS.map((t) => (
            <button
              key={t}
              role="tab"
              aria-selected={tab === t}
              onClick={() => {
                setTab(t);
                setSel(null);
              }}
            >
              {t}
            </button>
          ))}
        </menu>
        <article role="tabpanel">
          {tab === "Applications" && (
            <>
              <div className="sunken-panel tm-list" tabIndex={0}>
                <table className="interactive">
                  <thead>
                    <tr>
                      <th>Task</th>
                      <th className="tm-status">Status</th>
                    </tr>
                  </thead>
                  <tbody>
                    {tasks.map((w) => (
                      <tr
                        key={w.id}
                        className={cls(sel === w.id && "highlighted")}
                        onClick={() => setSel(w.id)}
                        onDoubleClick={() => s.focus(w.id)}
                      >
                        <td>
                          <Icon name={w.icon ?? apps[w.appId]?.icon ?? "app"} />
                          {w.title}
                        </td>
                        <td>Running</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
              <div className="tm-buttons">
                <button disabled={typeof sel !== "string"} onClick={() => typeof sel === "string" && endTask(sel)}>
                  End Task
                </button>
                <button disabled={typeof sel !== "string"} onClick={() => typeof sel === "string" && s.focus(sel)}>
                  Switch To
                </button>
                <button onClick={newTask}>New Task...</button>
              </div>
            </>
          )}
          {tab === "Processes" && (
            <>
              <div className="sunken-panel tm-list" tabIndex={0}>
                <table className="interactive">
                  <thead>
                    <tr>
                      <th>Image Name</th>
                      <th>User Name</th>
                      <th className="num">CPU</th>
                      <th className="num">Mem Usage</th>
                    </tr>
                  </thead>
                  <tbody>
                    {procs.map((p) => (
                      <tr key={p.pid} className={cls(sel === p.pid && "highlighted")} onClick={() => setSel(p.pid)}>
                        <td>{p.image}</td>
                        <td>{p.user}</td>
                        <td className="num">{String(share(p.pid, p.winId)).padStart(2, "0")}</td>
                        <td className="num">{p.mem.toLocaleString("en-US")} K</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
              <div className="tm-buttons">
                <button disabled={typeof sel !== "number"} onClick={() => typeof sel === "number" && endProcess(sel)}>
                  End Process
                </button>
              </div>
            </>
          )}
          {tab === "Performance" && (
            <div className="tm-perf">
              <fieldset>
                <legend>CPU Usage</legend>
                <Meter value={now} label={`${now} %`} />
              </fieldset>
              <fieldset>
                <legend>CPU Usage History</legend>
                <Graph values={cpu} />
              </fieldset>
              <fieldset>
                <legend>Disk Usage</legend>
                <Meter value={(disk / QUOTA) * 100} label={`${(disk / 1024 / 1024).toFixed(1)} MB`} />
              </fieldset>
              <fieldset>
                <legend>Local Disk (C:)</legend>
                <dl>
                  <dt>Used</dt>
                  <dd>{kb(disk)}</dd>
                  <dt>Free</dt>
                  <dd>{kb(Math.max(0, QUOTA - disk))}</dd>
                  <dt>Capacity</dt>
                  <dd>{kb(QUOTA)}</dd>
                </dl>
              </fieldset>
              <fieldset className="wide">
                <legend>Totals</legend>
                <dl>
                  <dt>Processes</dt>
                  <dd>{procs.length}</dd>
                  <dt>Windows</dt>
                  <dd>{wins.length}</dd>
                </dl>
              </fieldset>
            </div>
          )}
        </article>
      </div>
      <div className="status-bar">
        <p className="status-bar-field">Processes: {procs.length}</p>
        <p className="status-bar-field">CPU Usage: {now}%</p>
        <p className="status-bar-field">
          Disk: {kb(disk)} / {kb(QUOTA)}
        </p>
      </div>
    </div>
  );
}

import { useEffect, useEffectEvent, useRef, useState } from "react";
import { aboutBox } from "../shell/AboutBox";
import type { MenuItem } from "../shell/ContextMenu";
import { MenuBar } from "../shell/MenuBar";
import { confirmBox, msgBox } from "../shell/MessageBox";
import { apps, type AppProps } from "../../lib/registry";
import { nextCpu, processes, storageBytes } from "../../lib/taskmgr";
import { ramKb } from "../../lib/machine";
import { Icon, cls } from "../../lib/ui";
import { exitMessenger, useMessenger } from "../../store/messenger";
import { useSettings } from "../../store/settings";
import { useWindows, type Phase } from "../../store/windows";
import "../../styles/taskmgr.css";

const MESSENGER = "msnmsgr.exe"; // runs without a window as well
const TABS = ["Applications", "Processes", "Performance", "Networking", "Users"] as const;
type Tab = (typeof TABS)[number];
const HISTORY = 60;
const KERNEL_KB = 48_212;
// View > Update Speed, in ms; 0 is Paused.
const SPEEDS = { High: 500, Normal: 1000, Low: 4000, Paused: 0 };
const num = (n: number) => Math.round(n).toLocaleString("en-US");
const megabytes = (kb: number) => `${Math.round(kb / 1024)}M`;

/** A titled block of figures at the bottom of the Performance tab. */
function Figures({ title, rows }: { title: string; rows: [string, number][] }) {
  return (
    <fieldset>
      <legend>{title}</legend>
      <dl>
        {rows.map(([label, value]) => (
          <div key={label}>
            <dt>{label}</dt>
            <dd>{num(value)}</dd>
          </div>
        ))}
      </dl>
    </fieldset>
  );
}

/** Scrolling green-on-black line graph, like XP's CPU Usage History. */
function Graph({ values, max = 100 }: { values: number[]; max?: number }) {
  const ref = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    const c = ref.current!,
      g = c.getContext("2d")!;
    // One canvas pixel per screen pixel, or the thin lines come out uneven.
    const w = (c.width = c.clientWidth),
      h = (c.height = c.clientHeight);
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
  return <canvas ref={ref} className="tm-graph" />;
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
  const [pf, setPf] = useState<number[]>([]); // KB
  const [net, setNet] = useState<number[]>(() => Array(HISTORY).fill(0));
  const [speed, setSpeed] = useState<keyof typeof SPEEDS>("Normal");
  const s = useWindows.getState();

  const tasks = wins.filter((w) => w.appId !== "run"); // XP lists Task Manager itself too
  const messenger = useMessenger((m) => m.link !== "off");
  const procs = processes(wins, userName, messenger ? [MESSENGER] : []);
  const now = cpu.at(-1) ?? 0;
  const charge = procs.reduce((sum, p) => sum + p.mem, 0) + KERNEL_KB,
    limit = ramKb() * 1.4;
  const sampleNow = () => {
    setCpu((h) => [...h.slice(1 - HISTORY), nextCpu(h.at(-1) ?? 0, wins.length)]);
    // Everything saved on the disk counts towards the page file too.
    setPf((h) => [...h.slice(1 - HISTORY), charge + storageBytes(localStorage) / 1024]);
    setNet((h) => [...h.slice(1 - HISTORY), Math.random() < 0.15 ? Math.random() * 6 : 0]);
  };
  const sample = useEffectEvent(sampleNow);
  useEffect(() => {
    if (!SPEEDS[speed]) return;
    const t = setInterval(() => sample(), SPEEDS[speed]);
    return () => clearInterval(t);
  }, [speed]);
  const used = pf.at(-1) ?? charge,
    peak = Math.max(used, ...pf);
  // A process's CPU share: the idle process takes whatever the rest leaves.
  const share = (pid: number, winId?: string) =>
    pid === 0 ? 100 - now : winId ? Math.round(now / Math.max(1, procs.filter((p) => p.winId).length)) : 0;

  const newTask = () => s.open("run");
  const endTask = (id: string) => void s.requestClose(id);
  const endProcess = async (pid: number) => {
    const p = procs.find((x) => x.pid === pid);
    if (!p) return;
    if (!p.winId && p.image !== MESSENGER)
      return msgBox(`Unable to Terminate Process\n\nThe operation could not be completed.\nAccess is denied.`, {
        title: "Unable to Terminate Process",
        kind: "error",
      });
    const ok = await confirmBox(
      "WARNING: Terminating a process can cause undesired results including loss of data and system instability. The process will not be given the chance to save its state or data before it is terminated. Are you sure you want to terminate the process?",
      "Task Manager Warning",
      "warning",
    );
    if (!ok) return;
    if (p.winId)
      s.close(p.winId); // no close guard: that's the point of End Process
    else exitMessenger();
  };

  const target = typeof sel === "string" ? sel : undefined; // the window the Windows menu acts on
  const leave = (phase: Phase, closeAll: boolean) => {
    if (closeAll) s.closeAll();
    s.setPhase(phase);
  };
  const menus: Record<string, MenuItem[]> = {
    File: [
      { label: "New Task (Run...)", onClick: newTask },
      "-",
      { label: "Exit Task Manager", onClick: () => s.close(win.id) },
    ],
    Options: [
      { label: "Always On Top", disabled: true },
      { label: "Minimize On Use", checked: true, disabled: true },
      { label: "Hide When Minimized", disabled: true },
    ],
    View: [
      { label: "Refresh Now", hint: "F5", onClick: () => sampleNow() },
      {
        label: "Update Speed",
        items: (Object.keys(SPEEDS) as (keyof typeof SPEEDS)[]).map((v) => ({
          label: v,
          checked: speed === v && "radio",
          onClick: () => setSpeed(v),
        })),
      },
    ],
    Windows: [
      { label: "Tile Horizontally", onClick: () => s.arrange("horizontal") },
      { label: "Tile Vertically", onClick: () => s.arrange("vertical") },
      { label: "Minimize", disabled: !target, onClick: () => s.minimize(target!) },
      { label: "Maximize", disabled: !target, onClick: () => s.show(target!, "max") },
      { label: "Cascade", onClick: () => s.arrange("cascade") },
      { label: "Bring To Front", disabled: !target, onClick: () => s.focus(target!) },
    ],
    "Shut Down": [
      { label: "Stand By", onClick: () => leave("standby", false) },
      { label: "Turn Off", onClick: () => leave("shutdown", true) },
      { label: "Restart", onClick: () => leave("restart", true) },
      { label: `Log Off ${userName}`, onClick: () => leave("logoff", true) },
      { label: "Switch User", onClick: () => leave("login", false) },
    ],
    Help: [
      { label: "Task Manager Help Topics", onClick: () => s.open("helpctr", { page: "performance" }) },
      "-",
      { label: "About Task Manager", onClick: () => aboutBox("Windows Task Manager", "taskmgr") },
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
              <div className="list-view" tabIndex={0}>
                <table>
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
              <div className="list-view" tabIndex={0}>
                <table>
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
                <legend>PF Usage</legend>
                <Meter value={(used / limit) * 100} label={`${Math.round(used / 1024)} MB`} />
              </fieldset>
              <fieldset>
                <legend>Page File Usage History</legend>
                <Graph values={pf} max={limit} />
              </fieldset>
              <div className="tm-figures">
                <Figures
                  title="Totals"
                  rows={[
                    ["Handles", procs.length * 211 + 1043],
                    ["Threads", procs.length * 9 + 87],
                    ["Processes", procs.length],
                  ]}
                />
                <Figures
                  title="Physical Memory (K)"
                  rows={[
                    ["Total", ramKb()],
                    ["Available", ramKb() - used * 1.3],
                    ["System Cache", ramKb() * 0.18],
                  ]}
                />
                <Figures
                  title="Commit Charge (K)"
                  rows={[
                    ["Total", used],
                    ["Limit", limit],
                    ["Peak", peak],
                  ]}
                />
                <Figures
                  title="Kernel Memory (K)"
                  rows={[
                    ["Total", KERNEL_KB],
                    ["Paged", KERNEL_KB * 0.8],
                    ["Nonpaged", KERNEL_KB * 0.2],
                  ]}
                />
              </div>
            </div>
          )}
          {tab === "Networking" && (
            <>
              <fieldset className="tm-net">
                <legend>Local Area Connection</legend>
                <Graph values={net} max={25} />
              </fieldset>
              <div className="list-view" tabIndex={0}>
                <table>
                  <thead>
                    <tr>
                      <th>Adapter Name</th>
                      <th>Network Utilization</th>
                      <th>Link Speed</th>
                      <th>State</th>
                    </tr>
                  </thead>
                  <tbody>
                    <tr>
                      <td>Local Area Connection</td>
                      <td>{(net.at(-1) ?? 0).toFixed(2)} %</td>
                      <td>100 Mbps</td>
                      <td>Operational</td>
                    </tr>
                  </tbody>
                </table>
              </div>
            </>
          )}
          {tab === "Users" && (
            <>
              <div className="list-view" tabIndex={0}>
                <table>
                  <thead>
                    <tr>
                      <th>User</th>
                      <th>ID</th>
                      <th>Status</th>
                      <th>Client Name</th>
                      <th>Session</th>
                    </tr>
                  </thead>
                  <tbody>
                    <tr>
                      <td>
                        <Icon name="users" />
                        {userName}
                      </td>
                      <td>0</td>
                      <td>Active</td>
                      <td />
                      <td>Console</td>
                    </tr>
                  </tbody>
                </table>
              </div>
              <div className="tm-buttons">
                <button onClick={() => leave("login", false)}>Disconnect</button>
                <button onClick={() => leave("logoff", true)}>Logoff</button>
              </div>
            </>
          )}
        </article>
      </div>
      <div className="status-bar">
        <p className="status-bar-field">Processes: {procs.length}</p>
        <p className="status-bar-field">CPU Usage: {now}%</p>
        <p className="status-bar-field">
          Commit Charge: {megabytes(used)} / {megabytes(limit)}
        </p>
      </div>
    </div>
  );
}

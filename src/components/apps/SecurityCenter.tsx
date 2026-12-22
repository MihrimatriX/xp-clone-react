import { useState } from "react";
import { Icon, cls } from "../../lib/ui";
import { useSettings } from "../../store/settings";
import { useWindows } from "../../store/windows";
import { customBox } from "../shell/MessageBox";
import { Check } from "./PropertySheet";
import "../../styles/control-panel.css";

async function firewallSettings() {
  let on = useSettings.getState().firewall;
  const answer = await customBox({
    title: "Windows Firewall",
    className: "firewall-box",
    buttons: ["OK", "Cancel"],
    body: <FirewallPage initial={on} pick={(v) => (on = v)} />,
  });
  if (answer === "OK") useSettings.getState().update({ firewall: on });
}
function FirewallPage({ initial, pick }: { initial: boolean; pick: (on: boolean) => void }) {
  const [on, setOn] = useState(initial);
  const choose = (v: boolean) => {
    setOn(v);
    pick(v);
  };
  return (
    <div className="firewall">
      <div className="sheet-intro">
        <Icon name={on ? "shield-ok" : "shield"} size={32} />
        <p>
          <b>{on ? "Your PC is protected" : "Your PC is not protected: turn on Windows Firewall"}</b>
        </p>
      </div>
      <p>
        Windows Firewall helps protect your computer by preventing unauthorized users from gaining access to your
        computer through the Internet or a network.
      </p>
      <Check radio id="fw-on" label={<b>On (recommended)</b>} checked={on} onChange={() => choose(true)} />
      <p className="indent">This setting blocks all outside sources from connecting to this computer.</p>
      <Check radio id="fw-off" label={<b>Off (not recommended)</b>} checked={!on} onChange={() => choose(false)} />
      <p className="indent">
        Avoid using this setting. Turning off Windows Firewall may make this computer more vulnerable to viruses and
        intruders.
      </p>
    </div>
  );
}

export default function SecurityCenter() {
  const firewall = useSettings((s) => s.firewall),
    autoUpdate = useSettings((s) => s.autoUpdate);
  const [open, setOpen] = useState<string[]>(["Virus Protection"]);
  const show = (id: string, page?: string) => useWindows.getState().open(id, page ? { page } : {});
  const updates = () => show("sysdm", "Automatic Updates");
  const essentials = [
    {
      name: "Firewall",
      ok: firewall,
      state: firewall ? "ON" : "OFF",
      about: firewall
        ? "Your computer is protected by Windows Firewall. A firewall helps protect your computer against viruses and other security threats."
        : "Windows Firewall is turned off. Your computer is at risk.",
      action: ["Windows Firewall...", firewallSettings] as const,
    },
    {
      name: "Automatic Updates",
      ok: autoUpdate,
      state: autoUpdate ? "ON" : "OFF",
      about: autoUpdate
        ? "Automatic Updates is turned on. Windows will download and install important updates by itself."
        : "Automatic Updates is turned off. Your computer is more vulnerable to viruses and other security threats.",
      action: ["Automatic Updates...", updates] as const,
    },
    {
      name: "Virus Protection",
      ok: false,
      state: "NOT FOUND",
      about:
        "Windows did not find antivirus software on this computer. Antivirus software helps protect your computer against viruses and other security threats.",
      action: ["Recommendations...", () => show("helpctr", "security")] as const,
    },
  ];
  return (
    <div className="security-center">
      <header>
        <Icon name="security" size={48} />
        <div>
          <h1>Security Center</h1>
          <span>Help protect your PC</span>
        </div>
      </header>
      <div className="security-main">
        <aside>
          <section>
            <h2>Resources</h2>
            <button className="task-link" onClick={updates}>
              Check for the latest updates from Windows Update
            </button>
            <button className="task-link" onClick={() => show("helpctr", "security")}>
              Get help about Security Center
            </button>
          </section>
        </aside>
        <article>
          <h2>Security essentials</h2>
          <p>
            Security Center helps you manage your Windows security settings. To help protect your computer, make sure
            the three security essentials below are marked ON.
          </p>
          {essentials.map((e) => {
            const shown = open.includes(e.name);
            return (
              <section key={e.name} className={cls("essential", !e.ok && "bad")}>
                <header onClick={() => setOpen(shown ? open.filter((n) => n !== e.name) : [...open, e.name])}>
                  <Icon name={e.name === "Automatic Updates" ? "earth" : e.ok ? "shield-ok" : "shield"} />
                  <b>{e.name}</b>
                  <span className="state">{e.state}</span>
                  <span className={cls("chevron", !shown && "down")} />
                </header>
                {shown && (
                  <div>
                    <p>{e.about}</p>
                    <button onClick={() => void e.action[1]()}>{e.action[0]}</button>
                  </div>
                )}
              </section>
            );
          })}
          <h2>Manage security settings for:</h2>
          <div className="security-links">
            <button className="task-link" onClick={updates}>
              <Icon name="earth" size={32} />
              Automatic Updates
            </button>
            <button className="task-link" onClick={() => void firewallSettings()}>
              <Icon name="security" size={32} />
              Windows Firewall
            </button>
          </div>
        </article>
      </div>
    </div>
  );
}

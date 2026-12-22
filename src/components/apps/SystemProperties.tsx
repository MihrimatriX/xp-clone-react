import { useState } from "react";
import { ramGb, displayAdapter, processors, COMPUTER_NAME } from "../../lib/machine";
import type { AppProps } from "../../lib/registry";
import { Icon } from "../../lib/ui";
import { useSettings } from "../../store/settings";
import { Logo } from "../shell/Session";
import { Tree, type TreeNode } from "../shell/Tree";
import { customBox } from "../shell/MessageBox";
import { Check, PropertySheet } from "./PropertySheet";

/** Device Manager: the parts of the real machine a browser can see, among the ones every PC has. */
function deviceManager() {
  const device = (id: string, label: string, icon: string, children: string[]): TreeNode => ({
    id,
    label,
    icon,
    children: children.map((name, i) => ({ id: `${id}-${i}`, label: name, icon })),
  });
  const root: TreeNode = {
    id: "pc",
    label: COMPUTER_NAME,
    icon: "computer",
    children: [
      device("disk", "Disk drives", "drive", ["Local Disk"]),
      device("gpu", "Display adapters", "display", [displayAdapter()]),
      device("dvd", "DVD/CD-ROM drives", "cdrom", ["CD Drive"]),
      device("fdd", "Floppy disk drives", "floppy", ["Floppy disk drive"]),
      device("mon", "Monitors", "display", [`Plug and Play Monitor (${screen.width} x ${screen.height})`]),
      device("net", "Network adapters", "network", ["Fast Ethernet Adapter"]),
      device("cpu", "Processors", "hardware", Array<string>(processors()).fill("ACPI Multiprocessor PC")),
      device("snd", "Sound, video and game controllers", "volume", ["Audio Codecs", "Legacy Audio Drivers"]),
    ],
  };
  void customBox({
    title: "Device Manager",
    className: "device-manager",
    buttons: ["Close"],
    body: <Tree label="Devices" nodes={[root]} expanded={["pc"]} />,
  });
}

export default function SystemProperties({ win }: AppProps) {
  const saved = useSettings((s) => s.autoUpdate),
    userName = useSettings((s) => s.userName);
  const [auto, setAuto] = useState(saved);
  return (
    <PropertySheet
      win={win}
      dirty={auto !== saved}
      apply={() => useSettings.getState().update({ autoUpdate: auto })}
      tabs={{
        General: (
          <div className="sys-general">
            <Logo edition="Professional" />
            <dl>
              <dt>System:</dt>
              <dd>
                Microsoft Windows XP
                <br />
                Professional
                <br />
                Version 2002
                <br />
                Service Pack 3
              </dd>
              <dt>Registered to:</dt>
              <dd>
                {userName}
                <br />
                55274-000-0000000-00000
              </dd>
              <dt>Computer:</dt>
              <dd>
                {processors()} x86 Family processors
                <br />
                {ramGb().toFixed(2)} GB of RAM
              </dd>
            </dl>
          </div>
        ),
        "Computer Name": (
          <>
            <div className="sheet-intro">
              <Icon name="computer" size={32} />
              <p>Windows uses the following information to identify your computer on the network.</p>
            </div>
            <dl className="facts">
              <dt>Full computer name:</dt>
              <dd>{COMPUTER_NAME}</dd>
              <dt>Workgroup:</dt>
              <dd>WORKGROUP</dd>
            </dl>
          </>
        ),
        Hardware: (
          <fieldset>
            <legend>Device Manager</legend>
            <div className="sheet-intro">
              <Icon name="hardware" size={32} />
              <p>
                The Device Manager lists all the hardware devices installed on your computer. Use the Device Manager to
                change the properties of any device.
              </p>
            </div>
            <div className="sheet-actions">
              <button type="button" onClick={deviceManager}>
                Device Manager
              </button>
            </div>
          </fieldset>
        ),
        "Automatic Updates": (
          <>
            <div className="sheet-intro">
              <Icon name="earth" size={32} />
              <p>
                <b>Help protect your PC</b>
                <br />
                Windows can regularly check for important updates and install them for you.
              </p>
            </div>
            <Check
              radio
              id="au-on"
              label={<b>Automatic (recommended)</b>}
              checked={auto}
              onChange={() => setAuto(true)}
            />
            <p className="indent">
              Automatically download recommended updates for my computer and install them every day at 3:00 AM.
            </p>
            <Check
              radio
              id="au-off"
              label="Turn off Automatic Updates."
              checked={!auto}
              onChange={() => setAuto(false)}
            />
            <p className="indent">Your computer will be more vulnerable unless you install updates regularly.</p>
          </>
        ),
      }}
    />
  );
}

import { useEffect, useEffectEvent, useRef, useState, type ReactNode } from "react";
import energy from "../../assets/energy-star.png";
import { ramGb } from "../../lib/machine";
import { play } from "../../lib/sound";
import { cls } from "../../lib/ui";
import { useSettings } from "../../store/settings";
import "../../styles/bios.css";

const VERSION = "Award Modular BIOS v6.00PG, An Energy Star Ally";
const DRIVES: [where: string, what: string][] = [
  ["IDE Primary Master", "WDC WD400BB-00DEA0 05.03E05"],
  ["IDE Primary Slave", "None"],
  ["IDE Secondary Master", "CD-ROM 52X MAX 1.20"],
  ["IDE Secondary Slave", "None"],
];
const memory = () => ramGb() * 1024 * 1024;

// ---------- Setup ----------
// The first value of an item is its default; an item with one value only tells.
type Item = [label: string, ...values: string[]];
const QUICK = "Quick Power On Self Test",
  LOGO = "Small Logo(EPA) Show",
  BOOT = "First Boot Device";
const PAGES: Record<string, () => Item[]> = {
  "Standard CMOS Features": () => [
    [
      "Date (mm:dd:yy)",
      new Date().toLocaleDateString("en-US", { weekday: "short", month: "short", day: "numeric", year: "numeric" }),
    ],
    ["Time (hh:mm:ss)", new Date().toLocaleTimeString("en-GB")],
    ...DRIVES.map(([where, what]): Item => [where, what]),
    ["Drive A", "1.44M, 3.5 in.", "None"],
    ["Halt On", "All Errors", "No Errors"],
    ["Base Memory", "640K"],
    ["Total Memory", `${memory()}K`],
  ],
  "Advanced BIOS Features": () => [
    [QUICK, "Enabled", "Disabled"],
    [BOOT, "HDD-0", "CDROM", "Floppy"],
    ["Boot Up Floppy Seek", "Disabled", "Enabled"],
    ["Boot Up NumLock Status", "On", "Off"],
    [LOGO, "Enabled", "Disabled"],
  ],
  "Power Management Setup": () => [
    ["ACPI Function", "Enabled", "Disabled"],
    ["ACPI Suspend Type", "S3(STR)", "S1(POS)"],
    ["Soft-Off by PWR-BTTN", "Instant-Off", "Delay 4 Sec"],
    ["Resume by Alarm", "Disabled", "Enabled"],
  ],
  "PC Health Status": () => [
    ["Current System Temp", "33°C / 91°F"],
    ["Current CPU Temperature", "41°C / 105°F"],
    ["Current CPU FAN Speed", "2836 RPM"],
    ["Vcore", "1.47 V"],
    ["+3.3 V", "3.29 V"],
    ["+ 5 V", "5.05 V"],
    ["+12 V", "11.97 V"],
    ["Shutdown Temperature", "Disabled", "70°C / 158°F", "75°C / 167°F"],
  ],
};
const COMMANDS = {
  "Load Optimized Defaults": "Load Optimized Defaults (Y/N)?",
  "Save & Exit Setup": "SAVE to CMOS and EXIT (Y/N)?",
  "Exit Without Saving": "Quit Without Saving (Y/N)?",
};
type Command = keyof typeof COMMANDS;
const MENU = [...Object.keys(PAGES), ...Object.keys(COMMANDS)];

/** The blue CMOS Setup Utility behind DEL. What it saves really changes how the computer starts. */
function Setup({ leave }: { leave: () => void }) {
  const [values, setValues] = useState(useSettings.getState().bios);
  const [page, setPage] = useState<string | null>(null);
  const [at, setAt] = useState(0);
  const [ask, setAsk] = useState<Command | null>(null);
  const root = useRef<HTMLDivElement>(null);
  const items = page ? PAGES[page]!() : null;
  const count = items?.length ?? MENU.length;
  const open = (name: string) => {
    if (name in COMMANDS) return setAsk(name as Command);
    setPage(name);
    setAt(0);
  };
  const back = () => {
    if (!page) return setAsk("Exit Without Saving");
    setAt(MENU.indexOf(page));
    setPage(null);
  };
  const change = (i: number, step: number) => {
    const [label, ...options] = items![i]!;
    if (options.length < 2) return;
    const now = Math.max(0, options.indexOf(values[label] ?? options[0]!));
    setValues({ ...values, [label]: options[(now + step + options.length) % options.length]! });
  };
  const answer = (yes: boolean) => {
    setAsk(null);
    if (!yes) return;
    if (ask === "Load Optimized Defaults") return setValues({});
    if (ask === "Save & Exit Setup") useSettings.getState().update({ bios: values });
    leave();
  };
  const onKey = useEffectEvent((e: KeyboardEvent) => {
    if (e.ctrlKey || e.altKey || e.metaKey) return;
    const k = e.key;
    if (ask) {
      if (/^(y|enter)$/i.test(k)) answer(true);
      else if (/^(n|escape)$/i.test(k)) answer(false);
    } else if (k === "Escape") back();
    else if (k === "F10") setAsk("Save & Exit Setup");
    else if (k === "ArrowDown") setAt((at + 1) % count);
    else if (k === "ArrowUp") setAt((at + count - 1) % count);
    else if (!items && (k === "ArrowLeft" || k === "ArrowRight")) {
      const half = Object.keys(PAGES).length; // the menu has two columns
      setAt(at < half ? Math.min(at + half, count - 1) : at - half);
    } else if (!items && k === "Enter") open(MENU[at]!);
    else if (items && /^(\+|PageUp|Enter|ArrowRight| )$/.test(k)) change(at, 1);
    else if (items && /^(-|PageDown|ArrowLeft)$/.test(k)) change(at, -1);
    else return;
    e.preventDefault();
  });
  useEffect(() => {
    addEventListener("keydown", onKey);
    return () => removeEventListener("keydown", onKey);
  }, []);
  return (
    <div className="bios bios-setup" ref={root}>
      <h1>{page ?? "Phoenix - AwardBIOS CMOS Setup Utility"}</h1>
      {items ? (
        <ul className="bios-page">
          {items.map(([label, ...options], i) => (
            <li key={label} className={cls(at === i && "on")} onClick={() => (setAt(i), change(i, 1))}>
              <span>{label}</span>
              <b className={cls(options.length < 2 && "fixed")}>
                {options.length > 1 ? `[${values[label] ?? options[0]}]` : options[0]}
              </b>
            </li>
          ))}
        </ul>
      ) : (
        <ul className="bios-menu">
          {MENU.map((name, i) => (
            <li key={name} className={cls(at === i && "on")} onClick={() => (setAt(i), open(name))}>
              {name in PAGES ? "► " : "  "}
              {name}
            </li>
          ))}
        </ul>
      )}
      <footer>
        <button className="flat" onClick={back}>
          Esc : {page ? "Back" : "Quit"}
        </button>
        <span>↑ ↓ → ← : Select Item</span>
        <button className="flat" onClick={() => setAsk("Save & Exit Setup")}>
          F10 : Save & Exit Setup
        </button>
        {page && <span>+/-/PU/PD : Value</span>}
      </footer>
      {ask && (
        <div className="bios-ask" role="alertdialog" aria-label={ask}>
          {COMMANDS[ask]}{" "}
          <button className="flat" onClick={() => answer(true)}>
            Y
          </button>
          {" / "}
          <button className="flat" onClick={() => answer(false)}>
            N
          </button>
        </div>
      )}
    </div>
  );
}

// ---------- Power-on self test ----------
const TICK = 50; // ms
/** What a PC of 2003 shows before Windows: the memory count, the drives, and the Energy Star in the corner. */
export function Bios({ done }: { done: () => void }) {
  const bios = useSettings((s) => s.bios);
  const [t, setT] = useState(0); // seconds since the power came on
  const [setup, setSetup] = useState<"" | "entering" | "open">("");
  const test = bios[QUICK] === "Disabled" ? 3.2 : 0.9; // seconds the memory count takes
  const memoryDone = 0.8 + test,
    drives = memoryDone + 0.5,
    table = drives + 1.7,
    end = table + (bios[BOOT] === "CDROM" ? 2.4 : 1.6);
  const finish = useEffectEvent(done);
  const beeped = t >= memoryDone;
  useEffect(() => {
    if (setup) return;
    const timer = setInterval(() => setT((v) => v + TICK / 1000), TICK);
    return () => clearInterval(timer);
  }, [setup]);
  useEffect(() => {
    if (beeped) play("beep");
  }, [beeped]);
  const over = t >= end;
  useEffect(() => {
    if (over) finish();
  }, [over]);
  useEffect(() => {
    if (setup !== "entering") return;
    const timer = setTimeout(() => setSetup("open"), 700);
    return () => clearTimeout(timer);
  }, [setup]);
  const onKey = useEffectEvent((e: KeyboardEvent) => {
    if (setup) return;
    if (e.key === "Delete" || e.key === "Backspace") setSetup("entering");
    else if (["Escape", "Enter", " "].includes(e.key)) done();
  });
  useEffect(() => {
    addEventListener("keydown", onKey);
    return () => removeEventListener("keydown", onKey);
  }, []);
  if (setup === "open")
    return (
      <Setup
        leave={() => {
          setT(0); // the computer starts over with the new settings
          setSetup("");
        }}
      />
    );
  const line = (from: number, content: ReactNode) => t >= from && <p>{content}</p>;
  const total = memory();
  const counted = Math.min(total, Math.floor(((t - 0.8) / test) * (total / 1024)) * 1024);
  if (t >= table)
    return (
      <div className="bios" onClick={done}>
        <p className="bios-title">{VERSION}</p>
        <div className="bios-table">
          <h2>System Configurations</h2>
          <dl>
            {[
              ["CPU Type", "Pentium 4"],
              ["Base Memory", "640K"],
              ["CPU Clock", "2400MHz"],
              ["Extended Memory", `${total - 1024}K`],
              ["CPU ID / ucode", "0F27/37"],
              ["Cache Memory", "512K"],
              ["Diskette Drive A", bios["Drive A"] ?? "1.44M, 3.5 in."],
              ["Display Type", "EGA/VGA"],
              ["Pri. Master Disk", "LBA,ATA 100,40GB"],
              ["Serial Port(s)", "3F8 2F8"],
              ["Pri. Slave Disk", "None"],
              ["Parallel Port(s)", "378"],
              ["Sec. Master Disk", "CDROM,ATA 33"],
              ["DDR at Row(s)", "0 1 2 3"],
            ].map(([k, v]) => (
              <div key={k}>
                <dt>{k}</dt>
                <dd>: {v}</dd>
              </div>
            ))}
          </dl>
        </div>
        <p>Verifying DMI Pool Data {".".repeat(Math.min(12, Math.floor((t - table) * 14)))}</p>
        {line(table + 1.2, bios[BOOT] === "CDROM" ? "Boot from CD :" : "Update Success")}
      </div>
    );
  return (
    <div className="bios" onClick={done}>
      {bios[LOGO] !== "Disabled" && <img src={energy} alt="Energy Star, EPA Pollution Preventer" />}
      {line(0.25, VERSION)}
      {line(0.25, "Copyright (C) 1984-2003, Phoenix Technologies, LTD")}
      <br />
      {line(0.4, "i845PE XP-CLONE BIOS Rev. F7")}
      <br />
      {line(0.6, "Main Processor : Intel(R) Pentium(R) 4 CPU 2.40GHz (133x18)")}
      {line(0.8, `Memory Testing : ${String(counted).padStart(8)}K${beeped ? " OK" : ""}`)}
      <br />
      {line(memoryDone + 0.2, "Award Plug and Play BIOS Extension v1.0A")}
      {line(memoryDone + 0.3, "Initialize Plug and Play Cards...")}
      {line(memoryDone + 0.4, "PNP Init Completed")}
      <br />
      {DRIVES.map(([where, what], i) => (
        <div key={where}>
          {line(drives + i * 0.32, `Detecting ${where.padEnd(20)} ... ${t >= drives + i * 0.32 + 0.22 ? what : ""}`)}
        </div>
      ))}
      <footer>
        {setup ? (
          "Entering SETUP ..."
        ) : (
          <>
            Press{" "}
            <button
              className="flat"
              onClick={(e) => {
                e.stopPropagation();
                setSetup("entering");
              }}
            >
              DEL
            </button>{" "}
            to enter SETUP, ESC to skip
          </>
        )}
        <br />
        10/25/2001-i845PE-W83627-6A69VG01C-00
      </footer>
    </div>
  );
}

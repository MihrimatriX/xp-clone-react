// Task Manager's data, kept free of React so `bun test` can check it.

export interface Proc {
  pid: number;
  image: string;
  user: string;
  mem: number; // KB
  winId?: string; // set for processes that own a window, so End Process can close it
}

// What a fresh XP box runs before anything is opened.
const SYSTEM_PROCS: [string, string, number][] = [
  ["System Idle Process", "SYSTEM", 16],
  ["System", "SYSTEM", 236],
  ["smss.exe", "SYSTEM", 388],
  ["csrss.exe", "SYSTEM", 3_412],
  ["winlogon.exe", "SYSTEM", 4_920],
  ["services.exe", "SYSTEM", 3_284],
  ["lsass.exe", "SYSTEM", 1_396],
  ["svchost.exe", "SYSTEM", 4_656],
  ["svchost.exe", "NETWORK SERVICE", 4_012],
  ["svchost.exe", "SYSTEM", 18_340],
  ["svchost.exe", "LOCAL SERVICE", 3_008],
  ["spoolsv.exe", "SYSTEM", 4_908],
  ["explorer.exe", "", 21_316],
  ["ctfmon.exe", "", 3_120],
];

/** A stable number from a string, so a window keeps the same PID and memory figure on every render. */
export function hash(s: string) {
  let h = 2166136261;
  for (let i = 0; i < s.length; i++) h = Math.imul(h ^ s.charCodeAt(i), 16777619);
  return h >>> 0;
}

/** Programs that run inside another process instead of their own .exe, as on XP. */
const IMAGE: Record<string, string> = {
  run: "",
  oemsg: "", // a window of msimn.exe
  msnmsgr: "", // Messenger also runs without a window; see `background`
  msnchat: "",
  folderopts: "",
  fileprops: "",
  explorer: "", // folder windows and Control Panel live in the shell's own explorer.exe
  control: "",
  imgview: "rundll32.exe",
  wscui: "rundll32.exe",
  nusrmgr: "mshta.exe",
  helpctr: "helpctr.exe",
  ...Object.fromEntries(
    ["display", "sysdm", "timedate", "mmsys", "access", "appwiz"].map((id) => [id, "rundll32.exe"]),
  ),
};

/** The Processes tab: system processes, programs without a window, then one per open window (shell dialogs like Run have none). */
export function processes(wins: { id: string; appId: string }[], user: string, background: string[] = []): Proc[] {
  const sys = SYSTEM_PROCS.map(([image, owner, mem], i) => ({
    pid: i * 4 + (i ? 100 : 0),
    image,
    user: owner || user,
    mem,
  }));
  const own = wins.flatMap((w) => {
    const image = IMAGE[w.appId] ?? `${w.appId}.exe`;
    if (!image) return [];
    const h = hash(w.id);
    return [{ pid: 1000 + (h % 3000) * 4, image, user, mem: 2_000 + (h % 9_000), winId: w.id }];
  });
  const quiet = background.map((image) => ({
    pid: 1002 + (hash(image) % 3000) * 4,
    image,
    user,
    mem: 9_000 + (hash(image) % 6_000),
  }));
  return [...sys, ...quiet, ...own];
}

/** Next CPU reading: a busy-ish baseline that drifts, plus a bump for every open window. */
export function nextCpu(prev: number, windows: number, rand = Math.random) {
  const target = Math.min(95, 2 + windows * 3);
  const v = prev + (target - prev) * 0.3 + (rand() - 0.5) * 12;
  return Math.round(Math.max(0, Math.min(100, v)));
}

/** Bytes this site keeps in localStorage — the "disk" every app writes to. Strings count as UTF-16. */
export function storageBytes(store: Pick<Storage, "length" | "key" | "getItem">) {
  let total = 0;
  for (let i = 0; i < store.length; i++) {
    const k = store.key(i) ?? "";
    total += (k.length + (store.getItem(k)?.length ?? 0)) * 2;
  }
  return total;
}

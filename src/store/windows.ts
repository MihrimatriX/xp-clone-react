import { create } from "zustand";
import { createJSONStorage, persist } from "zustand/middleware";
import { apps } from "../lib/registry";

type WinState = "normal" | "min" | "max";
export type Phase = "bios" | "boot" | "login" | "desktop" | "logoff" | "shutdown" | "restart" | "standby" | "off";
export interface WinProps {
  fileId?: string;
  folderId?: string;
  url?: string;
  /** Which page a property sheet or Explorer starts on. */
  page?: string;
  /** Whose conversation a Messenger window shows. */
  contact?: string;
  /** Bumped when a single-instance app is asked to open a file again, so it reacts even to the same file. */
  openedAt?: number;
}
export interface Win {
  id: string;
  appId: string;
  title: string;
  icon?: string; // icon overrides the app default (Explorer shows the folder's)
  x: number;
  y: number;
  w: number;
  h: number;
  z: number;
  state: WinState;
  prev: WinState; // what restoring from the taskbar returns to
  props: WinProps;
  flash?: boolean; // the taskbar button asks for attention until the window is opened
}

export const TASKBAR_H = 30;
/** Below this width (phones), resizable windows open maximized; a floating window wouldn't fit anyway. */
export const COMPACT_W = 640;
const CASCADE = 24,
  KEEP_VISIBLE = 40;

const clamp = (v: number, lo: number, hi: number) => Math.max(lo, Math.min(hi, v));
const topZ = (wins: Win[]) => Math.max(0, ...wins.map((w) => w.z)) + 1;

/** How much a window that can't be resized has to shrink to be seen whole; 1 on an ordinary screen. */
export const fitScale = (appId: string, w: number, h: number) =>
  apps[appId]?.resizable === false ? Math.min(1, innerWidth / w, (innerHeight - TASKBAR_H) / h) : 1;

/** The focused window: highest z among the ones not minimized. */
export const activeId = (wins: Win[]) =>
  wins.reduce<Win | undefined>((top, w) => (w.state !== "min" && (!top || w.z > top.z) ? w : top), undefined)?.id;

// Apps with unsaved work register a guard; resolving false keeps the window open.
const guards = new Map<string, () => Promise<boolean>>();
export const setCloseGuard = (id: string, guard?: () => Promise<boolean>) => {
  if (guard) guards.set(id, guard);
  else guards.delete(id);
};

interface WinStore {
  wins: Win[];
  phase: Phase;
  setPhase(phase: Phase): void;
  /** `quiet` leaves the new window minimized, for programs that open one by themselves. */
  open(appId: string, props?: WinProps, quiet?: boolean): string;
  requestClose(id: string): Promise<void>;
  close(id: string): void;
  show(id: string, state: WinState): void;
  focus(id: string): void;
  minimize(id: string): void;
  flash(id: string): void;
  toggleMax(id: string): void;
  move(id: string, x: number, y: number): void;
  resize(id: string, w: number, h: number, x: number, y: number): void;
  /** Brings windows, or just one, back onto the screen after the browser window or the window itself changed size. */
  refit(id?: string): void;
  setTitle(id: string, title: string, icon?: string): void;
  closeAll(): void;
  /** Taskbar menu: Cascade Windows / Tile Windows Horizontally / Vertically. */
  arrange(how: "cascade" | "horizontal" | "vertical"): void;
}

export const useWindows = create<WinStore>()(
  persist(
    (set, get) => {
      const find = (id: string) => get().wins.find((w) => w.id === id);
      // Braces matter: persist's set returns a promise, which would leak out of actions used inside effects.
      const patch = (id: string, p: Partial<Win>) => {
        set((s) => ({ wins: s.wins.map((w) => (w.id === id ? { ...w, ...p } : w)) }));
      };
      return {
        wins: [],
        phase: "bios",
        setPhase: (phase) => {
          set({ phase });
        },
        open(appId, props = {}, quiet = false) {
          const app = apps[appId];
          if (!app) throw new Error(`Unknown app: ${appId}`);
          const { wins } = get();
          const single = app.singleInstance && wins.find((w) => w.appId === appId);
          if (single) {
            // A file opened while the app runs goes to the existing window, like XP's Media Player.
            if (Object.keys(props).length) patch(single.id, { props: { ...props, openedAt: Date.now() } });
            get().focus(single.id);
            return single.id;
          }
          const [W, H] = [innerWidth, innerHeight - TASKBAR_H];
          // A window of fixed size keeps it: if that is too much for the screen, the whole window is drawn smaller.
          const fixed = app.resizable === false;
          const w = Math.min(app.defaultSize.w, fixed ? W / Math.min(1, H / app.defaultSize.h) : W),
            h = fixed ? app.defaultSize.h : Math.min(app.defaultSize.h, H);
          const k = fitScale(appId, w, h);
          const last = wins.at(-1);
          const at = app.place?.(W, H, w * k, h * k);
          let [x, y] = at ?? (last ? [last.x + CASCADE, last.y + CASCADE] : [40, 30]);
          if (x + w * k > W || y + h * k > H) x = y = CASCADE; // XP wraps the cascade back to the top-left
          // On narrow screens the cascade start alone can push the window off the right edge.
          [x, y] = [clamp(x, 0, Math.max(0, W - w * k)), clamp(y, 0, Math.max(0, H - h * k))];
          const state: WinState = W < COMPACT_W && app.resizable !== false ? "max" : "normal";
          const id = crypto.randomUUID();
          set({
            wins: [
              ...wins,
              {
                ...{ id, appId, title: app.title, x, y, w, h, z: topZ(wins), props },
                state: quiet ? "min" : state,
                prev: state,
              },
            ],
          });
          return id;
        },
        async requestClose(id) {
          const guard = guards.get(id);
          if (!guard || (await guard())) get().close(id);
        },
        close(id) {
          guards.delete(id);
          set((s) => ({ wins: s.wins.filter((w) => w.id !== id) }));
        },
        // Every state change funnels through here so `prev` and z-order stay consistent.
        show(id, state) {
          const w = find(id);
          if (!w) return;
          if (state === "min") patch(id, { state, prev: w.state === "min" ? w.prev : w.state });
          // Clicking a window that is already on top changes nothing; skipping the patch skips a re-render and a storage write.
          else if (w.state !== state || w.z < topZ(get().wins) - 1)
            patch(id, { state, z: topZ(get().wins), flash: false });
        },
        focus(id) {
          const w = find(id);
          if (w) get().show(id, w.state === "min" ? w.prev : w.state);
        },
        minimize: (id) => get().show(id, "min"),
        flash: (id) => patch(id, { flash: true }),
        toggleMax(id) {
          const w = find(id);
          if (w) get().show(id, w.state === "max" ? "normal" : "max");
        },
        move(id, x, y) {
          const w = find(id);
          if (w)
            patch(id, {
              x: clamp(x, KEEP_VISIBLE - w.w, innerWidth - KEEP_VISIBLE),
              y: clamp(y, 0, innerHeight - TASKBAR_H - KEEP_VISIBLE / 2),
            });
        },
        resize: (id, w, h, x, y) => patch(id, { w, h, x, y }),
        refit(id) {
          const [W, H] = [innerWidth, innerHeight - TASKBAR_H];
          const fit = (w: Win): Win => {
            const fixed = apps[w.appId]?.resizable === false,
              k = fitScale(w.appId, w.w, w.h);
            const size = fixed ? { w: w.w, h: w.h } : { w: Math.min(w.w, W), h: Math.min(w.h, H) };
            // Only what hangs over the edge is pulled back.
            const x = clamp(w.x, Math.min(w.x, 0), Math.max(0, W - size.w * k)),
              y = clamp(w.y, 0, Math.max(0, H - size.h * k));
            const max = W < COMPACT_W && !fixed;
            const state = max && w.state === "normal" ? "max" : w.state;
            return { ...w, ...size, x, y, state, prev: max && w.prev === "normal" ? "max" : w.prev };
          };
          set((s) => ({ wins: s.wins.map((w) => (!id || w.id === id ? fit(w) : w)) }));
        },
        setTitle: (id, title, icon) => patch(id, { title, icon }),
        arrange(how) {
          const [W, H] = [innerWidth, innerHeight - TASKBAR_H];
          const open = get()
            .wins.filter((w) => w.state !== "min")
            .sort((a, b) => a.z - b.z);
          const place = new Map<string, Partial<Win>>();
          const cols = how === "vertical" ? Math.ceil(Math.sqrt(open.length)) : Math.floor(Math.sqrt(open.length)) || 1;
          open.forEach((w, i) => {
            const fixed = apps[w.appId]?.resizable === false;
            let r: { x: number; y: number; w: number; h: number };
            if (how === "cascade") {
              r = { x: (i % 10) * CASCADE, y: (i % 10) * CASCADE, w: Math.round(W * 0.7), h: Math.round(H * 0.7) };
            } else {
              // Fill column by column; the last column takes the leftovers, like user32's TileWindows.
              const per = Math.floor(open.length / cols),
                col = Math.min(cols - 1, Math.floor(i / per)),
                rows = col === cols - 1 ? open.length - per * (cols - 1) : per,
                row = i - col * per;
              r = {
                x: Math.round((col * W) / cols),
                y: Math.round((row * H) / rows),
                w: Math.round(W / cols),
                h: Math.round(H / rows),
              };
            }
            place.set(w.id, { state: "normal", x: r.x, y: r.y, ...(fixed ? {} : { w: r.w, h: r.h }) });
          });
          set((s) => ({ wins: s.wins.map((w) => (place.has(w.id) ? { ...w, ...place.get(w.id) } : w)) }));
        },
        closeAll() {
          guards.clear();
          set({ wins: [] });
        },
      };
    },
    {
      // Windows live for the login session only; Log Off / Restart clears them.
      name: "xp-windows",
      storage: createJSONStorage(() => sessionStorage),
    },
  ),
);

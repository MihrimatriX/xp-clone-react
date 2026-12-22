import { useSyncExternalStore } from "react";

/** Icons are CSS classes (.ico-*) mapped to SVG files in styles/global.css. */
export function Icon({ name, size = 16 }: { name: string; size?: number }) {
  return <i className={`ico ico-${name}`} style={{ width: size, height: size }} />;
}

const onResize = (run: () => void) => {
  addEventListener("resize", run);
  return () => removeEventListener("resize", run);
};
/** Renders the component again whenever the browser window changes size. */
export const useScreenSize = () => useSyncExternalStore(onResize, () => `${innerWidth}x${innerHeight}`);

export const cls = (...names: (string | false | null | undefined)[]) => names.filter(Boolean).join(" ");

/**
 * Wraps a dialog's resolve so closing it hands focus back to whatever had it when the dialog opened,
 * like XP returning to the owner window. Without it focus lands on <body> and app shortcuts stop working.
 */
export function returnFocus<A extends unknown[]>(resolve: (...args: A) => void) {
  const owner = document.activeElement;
  return (...args: A) => {
    if (owner instanceof HTMLElement && owner !== document.body && owner.isConnected)
      owner.focus({ preventScroll: true });
    resolve(...args);
  };
}

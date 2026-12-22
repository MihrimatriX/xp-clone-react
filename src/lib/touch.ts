const HOLD = 600, // ms, a little after Android's own long press
  SLIP = 10; // px a finger may move and still be holding

/**
 * Holding a finger down is the right mouse button of a touch screen. Android says so by itself with a `contextmenu`
 * event; iPhones and iPads don't, so there it is sent from here.
 */
export function longPress(signal: AbortSignal) {
  let timer: ReturnType<typeof setTimeout> | undefined;
  let from = { x: 0, y: 0 };
  const stop = () => clearTimeout(timer);
  const swallow = (e: Event) => {
    e.preventDefault();
    e.stopPropagation();
  };
  const opts = { signal, capture: true, passive: true };
  window.addEventListener(
    "touchstart",
    (e) => {
      stop();
      const [t, more] = [e.touches[0]!, e.touches.length > 1];
      if (more || (t.target as Element).closest("input, textarea, [contenteditable]")) return;
      from = { x: t.clientX, y: t.clientY };
      timer = setTimeout(() => {
        const at = { clientX: from.x, clientY: from.y, button: 2, bubbles: true, cancelable: true };
        t.target.dispatchEvent(new MouseEvent("contextmenu", at));
        // Lifting the finger must not click what the menu just covered.
        addEventListener("touchend", swallow, { once: true, capture: true, passive: false, signal });
      }, HOLD);
    },
    opts,
  );
  window.addEventListener(
    "touchmove",
    (e) => {
      const t = e.touches[0]!;
      if (Math.hypot(t.clientX - from.x, t.clientY - from.y) > SLIP) stop();
    },
    opts,
  );
  for (const over of ["touchend", "touchcancel"]) addEventListener(over, stop, opts);
  window.addEventListener("contextmenu", stop, opts); // the browser's own came first
}

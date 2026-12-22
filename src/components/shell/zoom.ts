interface Box {
  left: number;
  top: number;
  width: number;
  height: number;
}
const MS = 200;

/** XP's minimize/restore/maximize effect: only the title bar flies between the two places, never the window. */
export function zoomCaption(from: Box, to: Box, title: string) {
  if (matchMedia("(prefers-reduced-motion: reduce)").matches) return;
  const el = document.createElement("div");
  el.className = "zoom-caption";
  el.textContent = title;
  document.body.append(el);
  const frame = (b: Box) => ({ transform: `translate(${b.left}px, ${b.top}px)`, width: `${b.width}px` });
  el.animate([frame(from), frame(to)], MS).onfinish = () => el.remove();
}
/** Keeps a window out of sight until its title bar has landed. */
export const hideWhileZooming = (el: HTMLElement) => {
  if (!matchMedia("(prefers-reduced-motion: reduce)").matches)
    el.animate([{ visibility: "hidden" }, { visibility: "hidden" }], MS);
};

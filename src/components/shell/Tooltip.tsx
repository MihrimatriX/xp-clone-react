import { useEffect, useLayoutEffect, useRef, useState } from "react";

interface Tip {
  text: string;
  x: number;
  y: number;
}

/**
 * XP's cream-colored tooltips for every `title` on the page. The browser's own bubble is suppressed by lifting the
 * attribute off while the pointer rests on the element and putting it back afterwards.
 */
export function TooltipHost() {
  const [tip, setTip] = useState<Tip | null>(null);
  const box = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (!matchMedia("(hover: hover)").matches) return;
    let owner: Element | null = null,
      text = "",
      at = { x: 0, y: 0 },
      timer: ReturnType<typeof setTimeout> | undefined;
    const drop = () => {
      clearTimeout(timer);
      if (owner && !owner.hasAttribute("title")) owner.setAttribute("title", text);
      owner = null;
      setTip(null);
    };
    const over = (e: MouseEvent) => {
      const target = e.target as Element;
      if (owner?.contains(target)) return;
      drop();
      const next = target.closest?.("[title]");
      if (!next || next.tagName === "IFRAME" || !next.getAttribute("title")) return;
      owner = next;
      text = next.getAttribute("title")!;
      // An icon-only button is named by its title, so keep that name for assistive technology.
      if (!next.hasAttribute("aria-label") && !next.textContent?.trim()) next.setAttribute("aria-label", text);
      next.removeAttribute("title");
      timer = setTimeout(() => {
        setTip({ text, ...at });
        timer = setTimeout(() => setTip(null), 5000);
      }, 500);
    };
    const move = (e: MouseEvent) => {
      at = { x: e.clientX, y: e.clientY };
    };
    const hide = () => {
      clearTimeout(timer);
      setTip(null);
    };
    document.addEventListener("mouseover", over);
    document.addEventListener("mousemove", move);
    document.addEventListener("mousedown", hide, true);
    document.addEventListener("keydown", hide, true);
    return () => {
      drop();
      document.removeEventListener("mouseover", over);
      document.removeEventListener("mousemove", move);
      document.removeEventListener("mousedown", hide, true);
      document.removeEventListener("keydown", hide, true);
    };
  }, []);
  useLayoutEffect(() => {
    const el = box.current;
    if (!el || !tip) return;
    el.style.left = `${Math.max(0, Math.min(tip.x, innerWidth - el.offsetWidth - 2))}px`;
    const below = tip.y + 20;
    el.style.top = `${below + el.offsetHeight > innerHeight ? tip.y - el.offsetHeight - 4 : below}px`;
  }, [tip]);
  return (
    tip && (
      <div ref={box} className="tooltip" role="tooltip">
        {tip.text}
      </div>
    )
  );
}

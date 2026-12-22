import { useRef, useState, type ReactNode } from "react";
import { createPortal } from "react-dom";
import { cls } from "../../lib/ui";
import type { Win } from "../../store/windows";

/** A small dialog that stays open beside the window it belongs to, like Find or the calculator's Statistics Box. */
export function FloatBox(p: {
  title: string;
  win: Win;
  className?: string;
  /** Where it opens, measured from the corner of its window. */
  at: [x: number, y: number];
  size: [w: number, h: number]; // roughly, to keep it on the screen
  close: () => void;
  submit?: () => void;
  children: ReactNode;
}) {
  const [at, setAt] = useState(() => ({
    x: Math.max(0, Math.min(innerWidth - p.size[0], p.win.x + p.at[0])),
    y: Math.max(0, Math.min(innerHeight - p.size[1], p.win.y + p.at[1])),
  }));
  const grab = useRef({ x: 0, y: 0 });
  if (p.win.state === "min") return null;
  return createPortal(
    <form
      className={cls("window msgbox float-box", p.className)}
      role="dialog"
      aria-label={p.title}
      style={{ left: at.x, top: at.y }}
      onSubmit={(e) => {
        e.preventDefault();
        p.submit?.();
      }}
      onKeyDown={(e) => {
        e.stopPropagation();
        if (e.key === "Escape") p.close();
      }}
    >
      <div
        className="title-bar"
        onPointerDown={(e) => {
          if ((e.target as Element).closest("button")) return;
          grab.current = { x: e.clientX - at.x, y: e.clientY - at.y };
          e.currentTarget.setPointerCapture(e.pointerId);
        }}
        onPointerMove={(e) => {
          if (e.currentTarget.hasPointerCapture(e.pointerId))
            setAt({ x: e.clientX - grab.current.x, y: Math.max(0, e.clientY - grab.current.y) });
        }}
      >
        <div className="title-bar-text">{p.title}</div>
        <div className="title-bar-controls">
          <button type="button" aria-label="Close" onClick={p.close} />
        </div>
      </div>
      {p.children}
    </form>,
    document.body,
  );
}

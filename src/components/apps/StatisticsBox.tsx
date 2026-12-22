import { useState } from "react";
import { shown } from "../../lib/calculator";
import { cls } from "../../lib/ui";
import type { Win } from "../../store/windows";
import { FloatBox } from "../shell/FloatBox";

/** The numbers collected with Dat, opened with Sta. */
export function StatisticsBox(p: {
  win: Win;
  data: number[];
  change: (data: number[] | null) => void;
  /** Puts a number of the list on the display. */
  load: (n: number) => void;
  back: () => void; // RET: the keyboard goes to the calculator
}) {
  const [at, setAt] = useState(0);
  const n = p.data.length,
    selected = Math.min(at, n - 1);
  return (
    <FloatBox
      title="Statistics Box"
      win={p.win}
      className="calc-stats"
      at={[p.win.w + 6, 0]}
      size={[200, 190]}
      close={() => p.change(null)}
    >
      <ul role="listbox" aria-label="Numbers">
        {p.data.map((x, i) => (
          <li
            key={i}
            role="option"
            aria-selected={i === selected}
            className={cls(i === selected && "highlighted")}
            onClick={() => setAt(i)}
          >
            {shown(String(x))}
          </li>
        ))}
      </ul>
      <div className="calc-stat-buttons">
        <button type="button" onClick={p.back}>
          RET
        </button>
        <button type="button" disabled={!n} onClick={() => p.load(p.data[selected]!)}>
          LOAD
        </button>
        <button type="button" disabled={!n} onClick={() => p.change(p.data.filter((_, i) => i !== selected))}>
          CD
        </button>
        <button type="button" disabled={!n} onClick={() => p.change([])}>
          CAD
        </button>
      </div>
      <p>n={n}</p>
    </FloatBox>
  );
}

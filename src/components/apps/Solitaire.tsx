import {
  useEffect,
  useEffectEvent,
  useLayoutEffect,
  useRef,
  useState,
  type PointerEvent as ReactPointerEvent,
} from "react";
import { aboutBox } from "../shell/AboutBox";
import type { MenuItem } from "../shell/ContextMenu";
import { MenuBar } from "../shell/MenuBar";
import { askBox, confirmBox } from "../shell/MessageBox";
import { Check } from "./PropertySheet";
import type { AppProps } from "../../lib/registry";
import {
  RANKS,
  SUITS,
  autoStep,
  canDrop,
  canRecycle,
  cardsOf,
  deal,
  drawCards,
  isRed,
  isWon,
  move,
  pickUp,
  timeBonus,
  toFoundation,
  vegasScore,
  type Card,
  type Game,
  type Pile,
} from "../../lib/solitaire";
import { play } from "../../lib/sound";
import { cls } from "../../lib/ui";
import { useSettings } from "../../store/settings";
import { useWindows } from "../../store/windows";
import "../../styles/cards.css";
import "../../styles/solitaire.css";

const CW = 71,
  CH = 96,
  GAP = 11,
  TOP = 8,
  DOWN = 5, // fan offset under face-down cards
  UP = 18; // and under face-up ones; shrinks when a column would run off the bottom
const BOARD_W = 7 * CW + 8 * GAP;
const TAB_Y = TOP + CH + 18;
const BACKS = ["Blue weave", "Red weave", "Fish", "Beach", "Castle", "Robot", "Roses", "Shells"];
const idOf = (c: Card) => `${c.suit}-${c.rank}`;
const pileKey = (p: Pile) => ("i" in p ? `${p.kind}${p.i}` : p.kind);
const colX = (i: number) => GAP + i * (CW + GAP);
const newSeed = () => Math.floor(Math.random() * 32000) + 1;

// Pip positions (x %, y %, upside down) for the number cards, laid out like a standard deck.
const P = (x: number, y: number, f = false) => [x, y, f] as const;
const CORNERS = [P(28, 18), P(72, 18), P(28, 82, true), P(72, 82, true)];
const PIPS: Record<number, (readonly [number, number, boolean])[]> = {
  1: [P(50, 50)],
  2: [P(50, 18), P(50, 82, true)],
  3: [P(50, 18), P(50, 50), P(50, 82, true)],
  4: CORNERS,
  5: [...CORNERS, P(50, 50)],
  6: [...CORNERS, P(28, 50), P(72, 50)],
  7: [...CORNERS, P(28, 50), P(72, 50), P(50, 34)],
  8: [...CORNERS, P(28, 50), P(72, 50), P(50, 34), P(50, 66, true)],
  9: [...CORNERS, P(28, 39), P(72, 39), P(28, 61, true), P(72, 61, true), P(50, 50)],
  10: [...CORNERS, P(28, 39), P(72, 39), P(28, 61, true), P(72, 61, true), P(50, 29), P(50, 71, true)],
};

function Face({ card }: { card: Card }) {
  const suit = SUITS[card.suit],
    rank = RANKS[card.rank];
  return (
    <>
      <span className="sol-index">
        {rank}
        <br />
        {suit}
      </span>
      <span className="sol-index flip">
        {rank}
        <br />
        {suit}
      </span>
      {card.rank > 10 ? (
        <span className={`sol-court card-court-${card.suit}-${card.rank}`} />
      ) : (
        PIPS[card.rank]!.map(([x, y, f], k) => (
          <span
            key={k}
            className={cls("sol-pip", f && "flip", card.rank === 1 && "ace")}
            style={{ left: `${x}%`, top: `${y}%` }}
          >
            {suit}
          </span>
        ))
      )}
    </>
  );
}

interface Drag {
  from: Pile;
  index: number;
  ids: string[];
  x0: number;
  y0: number;
  dx: number;
  dy: number;
  moved: boolean;
}

/** Windows' win: cards leap off the foundations and bounce away, leaving trails. */
function Celebration({ game, scale, onDone }: { game: Game; scale: number; onDone: () => void }) {
  const ref = useRef<HTMLCanvasElement>(null);
  const done = useEffectEvent(onDone); // a fresh callback on re-render must not restart the animation
  useEffect(() => {
    const c = ref.current!,
      g = c.getContext("2d")!;
    c.width = c.clientWidth;
    c.height = c.clientHeight;
    const w = CW * scale,
      h = CH * scale;
    const queue: { card: Card; x: number }[] = [];
    for (let rank = 13; rank >= 1; rank--)
      for (let f = 0; f < 4; f++) {
        const card = game.foundations[f]!.find((x) => x.rank === rank);
        if (card) queue.push({ card, x: colX(3 + f) * scale });
      }
    let cur: { card: Card; x: number; y: number; vx: number; vy: number } | undefined;
    let raf = 0;
    // Every card lies face up on a foundation now, so the court pictures can be taken from the page.
    const courts = new Map<string, HTMLImageElement>();
    for (const { card } of queue) {
      if (card.rank < 11) continue;
      const el = document.querySelector(`.card-court-${card.suit}-${card.rank}`);
      const img = new Image();
      img.src = el ? getComputedStyle(el).backgroundImage.replace(/^url\("?|"?\)$/g, "") : "";
      courts.set(idOf(card), img);
    }
    const drawCard = (card: Card, x: number, y: number) => {
      g.fillStyle = "#fff";
      g.strokeStyle = "#000";
      g.beginPath();
      g.roundRect(x + 0.5, y + 0.5, w - 1, h - 1, 4 * scale);
      g.fill();
      g.stroke();
      g.fillStyle = isRed(card) ? "#d00" : "#000";
      g.font = `bold ${Math.round(14 * scale)}px Arial`;
      g.fillText(RANKS[card.rank]!, x + 4 * scale, y + 15 * scale);
      g.fillText(SUITS[card.suit], x + 4 * scale, y + 27 * scale);
      const court = courts.get(idOf(card));
      if (court?.complete && court.naturalWidth)
        return g.drawImage(court, x + 13 * scale, y + 12 * scale, 45 * scale, 72 * scale);
      g.textAlign = "center";
      g.textBaseline = "middle";
      g.font = `${Math.round((card.rank === 1 ? 42 : 15) * scale)}px Arial`;
      for (const [px, py] of PIPS[card.rank] ?? [])
        g.fillText(SUITS[card.suit], x + (w * px) / 100, y + (h * py) / 100);
      g.textAlign = "start";
      g.textBaseline = "alphabetic";
    };
    const tick = () => {
      if (!cur) {
        const next = queue.shift();
        if (!next) return done();
        cur = {
          ...next,
          y: TOP * scale,
          vx: (Math.random() < 0.5 ? -1 : 1) * (2 + Math.random() * 5),
          vy: -Math.random() * 6,
        };
      }
      cur.vy += 0.6;
      cur.x += cur.vx;
      cur.y += cur.vy;
      if (cur.y + h > c.height) {
        cur.y = c.height - h;
        cur.vy *= -0.75;
      }
      drawCard(cur.card, cur.x, cur.y);
      if (cur.x + w < 0 || cur.x > c.width) cur = undefined;
      raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [game, scale]);
  return <canvas ref={ref} className="sol-celebrate" onClick={onDone} />;
}

export default function Solitaire({ win }: AppProps) {
  const saved = useSettings((s) => s.sol);
  const { draw, back, scoring = "standard", timed = true, status = true, outline = false } = saved;
  const set = (p: Partial<typeof saved>) =>
    useSettings.getState().update({ sol: { ...useSettings.getState().sol, ...p } });
  const [sending, setSending] = useState(false); // a right-click is sending cards to the foundations
  const [game, setGame] = useState(() => deal(newSeed(), draw));
  const [history, setHistory] = useState<Game[]>([]);
  const [drag, setDrag] = useState<Drag | null>(null);
  const [started, setStarted] = useState<number | null>(null);
  const [now, setNow] = useState(() => Date.now());
  const [won, setWon] = useState<{ bonus: number; seconds: number } | null>(null);
  const [celebrate, setCelebrate] = useState(false);
  const [size, setSize] = useState({ w: BOARD_W, h: 480 });
  const board = useRef<HTMLDivElement>(null);
  const lastClick = useRef({ id: "", t: 0 });

  // Cards scale down on narrow windows (phones); the layout itself is in board units.
  useLayoutEffect(() => {
    const el = board.current!;
    const ro = new ResizeObserver(() => setSize({ w: el.clientWidth, h: el.clientHeight }));
    ro.observe(el);
    return () => ro.disconnect();
  }, []);
  const scale = Math.min(1, size.w / BOARD_W);
  const seconds = started ? Math.floor(((won ? started + won.seconds * 1000 : now) - started) / 1000) : 0;
  useEffect(() => {
    if (!started || won) return;
    const t = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(t);
  }, [started, won]);

  const commit = (next: Game | null) => {
    if (!next) return false;
    setHistory((h) => [...h.slice(-99), game]);
    setGame(next);
    if (!started) {
      setStarted(Date.now());
      setNow(Date.now());
    }
    if (isWon(next)) {
      const secs = Math.max(1, Math.floor((Date.now() - (started ?? Date.now())) / 1000));
      const bonus = timed && scoring === "standard" ? timeBonus(secs) : 0;
      setGame({ ...next, score: next.score + bonus });
      setWon({ bonus, seconds: secs });
      setCelebrate(true);
      play("ding");
    }
    return true;
  };
  const newGame = (d = draw) => {
    setGame(deal(newSeed(), d));
    setHistory([]);
    setStarted(null);
    setWon(null);
    setCelebrate(false);
  };
  const undo = () => {
    const prev = history.at(-1);
    if (!prev || won) return;
    setHistory((h) => h.slice(0, -1));
    setGame(prev);
  };
  // One card at a time, so it reads as play.
  useEffect(() => {
    if (!sending) return;
    const t = setTimeout(() => setSending(commit(autoStep(game))), 90);
    return () => clearTimeout(t);
  });

  const afterCelebration = async () => {
    setCelebrate(false);
    if (await confirmBox("Deal again?", "Game Over", "question")) newGame();
  };

  // --- layout: where every pile and card sits, in board units ---
  const tabOffset = (col: Card[]) => {
    const downs = col.filter((c) => !c.up).length,
      ups = Math.max(0, col.length - downs - 1);
    const room = size.h / scale - TAB_Y - CH - 6 - downs * DOWN;
    return ups ? Math.max(8, Math.min(UP, room / ups)) : UP;
  };
  const pilePos = (p: Pile) => {
    if (p.kind === "stock") return { x: colX(0), y: TOP };
    if (p.kind === "waste") return { x: colX(1), y: TOP };
    if (p.kind === "foundation") return { x: colX(3 + p.i), y: TOP };
    return { x: colX(p.i), y: TAB_Y };
  };
  const placed: { card: Card; pile: Pile; index: number; x: number; y: number; z: number }[] = [];
  const add = (pile: Pile) => {
    const cards = cardsOf(game, pile),
      base = pilePos(pile);
    if (pile.kind === "tableau") {
      const up = tabOffset(cards);
      let y = base.y;
      cards.forEach((card, index) => {
        placed.push({ card, pile, index, x: base.x, y, z: index });
        y += card.up ? up : DOWN;
      });
    } else if (pile.kind === "waste") {
      // Draw Three fans the top three cards of the waste.
      const fan = game.draw === 3 ? 3 : 1;
      cards.forEach((card, index) => {
        const k = Math.max(0, index - (cards.length - fan));
        placed.push({ card, pile, index, x: base.x + k * 14, y: base.y, z: index });
      });
    } else
      cards.forEach((card, index) =>
        placed.push({
          card,
          pile,
          index,
          x: base.x + (pile.kind === "stock" ? Math.floor(index / 8) * 2 : 0),
          y: base.y,
          z: index,
        }),
      );
  };
  const piles: Pile[] = [
    { kind: "stock" },
    { kind: "waste" },
    ...[0, 1, 2, 3].map((i) => ({ kind: "foundation", i }) as Pile),
    ...[0, 1, 2, 3, 4, 5, 6].map((i) => ({ kind: "tableau", i }) as Pile),
  ];
  piles.forEach(add);

  // --- input ---
  const toBoard = (e: { clientX: number; clientY: number }) => {
    const r = board.current!.getBoundingClientRect();
    return { x: (e.clientX - r.left) / scale, y: (e.clientY - r.top) / scale };
  };
  const down = (e: ReactPointerEvent, pile: Pile, index: number) => {
    if (e.button !== 0 || won) return;
    e.stopPropagation();
    if (pile.kind === "stock")
      return void ((game.stock.length || canRecycle(game, scoring === "vegas")) && commit(drawCards(game)));
    const run = pickUp(game, pile, index);
    if (!run) return;
    const p = toBoard(e);
    (e.target as HTMLElement).setPointerCapture(e.pointerId);
    setDrag({ from: pile, index, ids: run.map(idOf), x0: p.x, y0: p.y, dx: 0, dy: 0, moved: false });
  };
  const moveDrag = (e: ReactPointerEvent) => {
    if (!drag) return;
    const p = toBoard(e),
      dx = p.x - drag.x0,
      dy = p.y - drag.y0;
    setDrag({ ...drag, dx, dy, moved: drag.moved || Math.hypot(dx, dy) > 3 });
  };
  const up = (e: ReactPointerEvent) => {
    if (!drag) return;
    setDrag(null);
    if (!drag.moved) {
      // Two clicks on the same card within XP's double-click time send it home.
      const id = drag.ids[0]!,
        t = e.timeStamp,
        dbl = lastClick.current.id === id && t - lastClick.current.t < 500;
      lastClick.current = { id: dbl ? "" : id, t };
      if (dbl && drag.ids.length === 1) commit(toFoundation(game, drag.from, drag.index));
      return;
    }
    // Drop on the pile the dragged card overlaps most, among the ones that accept it.
    const lead = placed.find((c) => idOf(c.card) === drag.ids[0])!;
    const x = lead.x + drag.dx,
      y = lead.y + drag.dy;
    const run = cardsOf(game, drag.from).slice(drag.index);
    let best: { pile: Pile; area: number } | null = null;
    for (const pile of piles) {
      if (pile.kind === "stock" || pile.kind === "waste" || !canDrop(game, run, pile)) continue;
      const top = placed.filter((c) => pileKey(c.pile) === pileKey(pile)).at(-1);
      const tx = top?.x ?? pilePos(pile).x,
        ty = top?.y ?? pilePos(pile).y;
      const area = Math.max(0, CW - Math.abs(tx - x)) * Math.max(0, CH - Math.abs(ty - y));
      if (area > 0 && (!best || area > best.area)) best = { pile, area };
    }
    if (best) commit(move(game, drag.from, drag.index, best.pile));
  };

  const help = () => useWindows.getState().open("helpctr", { page: "solitaire" });
  const chooseDeck = async () => {
    const v = await askBox(
      "Select Card Back",
      { back },
      (v, setValue) => (
        <div className="sol-backs" role="radiogroup" aria-label="Card back">
          {BACKS.map((name, i) => (
            <button
              key={name}
              type="button"
              role="radio"
              aria-checked={v.back === i}
              aria-label={name}
              className={cls("flat", v.back === i && "on")}
              onClick={() => setValue({ back: i })}
            >
              <span className={`card-back-${i}`} />
            </button>
          ))}
        </div>
      ),
      { className: "sol-deck" },
    );
    if (v) set(v);
  };
  const options = async () => {
    const v = await askBox("Options", { draw, scoring, timed, status, outline }, (v, setValue) => (
      <>
        <div className="sol-options">
          <fieldset>
            <legend>Draw</legend>
            <Check radio id="sol-1" label="Draw One" checked={v.draw === 1} onChange={() => setValue({ draw: 1 })} />
            <Check radio id="sol-3" label="Draw Three" checked={v.draw === 3} onChange={() => setValue({ draw: 3 })} />
          </fieldset>
          <fieldset>
            <legend>Scoring</legend>
            {(["standard", "vegas", "none"] as const).map((s) => (
              <Check
                key={s}
                radio
                id={`sol-${s}`}
                label={s[0]!.toUpperCase() + s.slice(1)}
                checked={v.scoring === s}
                onChange={() => setValue({ scoring: s })}
              />
            ))}
          </fieldset>
        </div>
        <div className="sol-options">
          <Check id="sol-timed" label="Timed game" checked={v.timed} onChange={(on) => setValue({ timed: on })} />
          <Check
            id="sol-outline"
            label="Outline dragging"
            checked={v.outline}
            onChange={(on) => setValue({ outline: on })}
          />
          <Check id="sol-status" label="Status bar" checked={v.status} onChange={(on) => setValue({ status: on })} />
        </div>
      </>
    ));
    if (!v) return;
    set(v);
    // Changing the rules deals a new game, as in XP.
    if (v.draw !== draw || v.scoring !== scoring || v.timed !== timed) newGame(v.draw);
  };
  // A timed standard game loses two points every ten seconds.
  const penalty = timed && !won ? 2 * Math.floor(seconds / 10) : 0;
  const score =
    scoring === "vegas"
      ? vegasScore(game).toString().replace(/^(-?)/, "$1$")
      : String(Math.max(0, game.score - penalty));

  const menus: Record<string, MenuItem[]> = {
    Game: [
      { label: "Deal", hint: "F2", onClick: () => newGame() },
      "-",
      { label: "Undo", hint: "Ctrl+Z", disabled: !history.length || !!won, onClick: undo },
      { label: "Deck...", onClick: chooseDeck },
      { label: "Options...", onClick: options },
      "-",
      { label: "Exit", onClick: () => useWindows.getState().close(win.id) },
    ],
    Help: [
      { label: "Contents", hint: "F1", onClick: help },
      "-",
      { label: "About Solitaire", onClick: () => aboutBox("Solitaire", "sol") },
    ],
  };

  const dragging = new Set(drag?.moved ? drag.ids : []);
  return (
    <div
      className="solitaire"
      tabIndex={0}
      onKeyDown={(e) => {
        if (e.key === "F2" || e.key === "F1") {
          e.preventDefault();
          if (e.key === "F1") help();
          else newGame();
        } else if (e.ctrlKey && e.key.toLowerCase() === "z") {
          e.preventDefault();
          undo();
        }
      }}
    >
      <MenuBar menus={menus} />
      <div
        ref={board}
        className="sol-board"
        onContextMenu={() => !won && setSending(true)}
        onPointerMove={moveDrag}
        onPointerUp={up}
        onPointerCancel={() => setDrag(null)}
      >
        <div className="sol-scale" style={{ transform: `scale(${scale})` }}>
          {piles.map((p) => {
            const { x, y } = pilePos(p);
            const empty = p.kind === "stock" && !game.stock.length;
            return (
              <div
                key={pileKey(p)}
                className={cls(
                  "sol-slot",
                  p.kind,
                  empty && (canRecycle(game, scoring === "vegas") ? "recycle" : "done"),
                )}
                style={{ left: x, top: y }}
                onPointerDown={(e) => p.kind === "stock" && down(e, p, 0)}
              />
            );
          })}
          {placed.map(({ card, pile, index, x, y, z }) => {
            const id = idOf(card),
              lifted = dragging.has(id);
            return (
              <div
                key={id}
                data-card={`${RANKS[card.rank]}${SUITS[card.suit]}`}
                className={cls(
                  "sol-card",
                  card.up ? (isRed(card) ? "red" : "black") : `back card-back-${back}`,
                  lifted && (outline ? "outline" : "lifted"),
                )}
                style={{
                  left: x,
                  top: y,
                  zIndex: lifted ? 1000 + z : pile.kind === "tableau" ? 10 + z : z,
                  transform: lifted ? `translate(${drag!.dx}px, ${drag!.dy}px)` : undefined,
                }}
                onPointerDown={(e) => down(e, pile, pile.kind === "stock" ? 0 : index)}
              >
                {card.up && <Face card={card} />}
              </div>
            );
          })}
        </div>
        {celebrate && <Celebration game={game} scale={scale} onDone={afterCelebration} />}
      </div>
      {status && (
        <div className="status-bar sol-status">
          {won && !!won.bonus && <span>Bonus: {won.bonus}</span>}
          {scoring !== "none" && <span className="sol-score">Score: {score}</span>}
          {timed && <span className="sol-time">Time: {seconds}</span>}
        </div>
      )}
    </div>
  );
}

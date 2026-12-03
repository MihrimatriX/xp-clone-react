import {
  useEffect,
  useEffectEvent,
  useLayoutEffect,
  useRef,
  useState,
  type PointerEvent as ReactPointerEvent,
} from "react";
import type { MenuItem } from "../shell/ContextMenu";
import { MenuBar } from "../shell/MenuBar";
import { confirmBox, msgBox } from "../shell/MessageBox";
import type { AppProps } from "../../lib/registry";
import {
  RANKS,
  SUITS,
  autoStep,
  canAutoFinish,
  canDrop,
  cardsOf,
  deal,
  drawCards,
  isRed,
  isWon,
  move,
  pickUp,
  timeBonus,
  toFoundation,
  type Card,
  type Game,
  type Pile,
} from "../../lib/solitaire";
import { play } from "../../lib/sound";
import { cls } from "../../lib/ui";
import { useSettings } from "../../store/settings";
import { useWindows } from "../../store/windows";
import "../../styles/solitaire.css";

const CW = 71,
  CH = 96,
  GAP = 11,
  TOP = 8,
  DOWN = 5, // fan offset under face-down cards
  UP = 18; // and under face-up ones; shrinks when a column would run off the bottom
const BOARD_W = 7 * CW + 8 * GAP;
const TAB_Y = TOP + CH + 18;
export const BACKS = ["Lattice", "Diamonds", "Waves"];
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
        <span className="sol-court">
          <b>{rank}</b>
          <i>{suit}</i>
        </span>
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
      g.fillText(SUITS[card.suit], x + 4 * scale, y + 30 * scale);
      g.font = `${Math.round(36 * scale)}px Arial`;
      g.textAlign = "center";
      g.fillText(SUITS[card.suit], x + w / 2, y + h / 2 + 12 * scale);
      g.textAlign = "start";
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
  const { draw, back } = useSettings((s) => s.sol);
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
      const bonus = timeBonus(secs);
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
  // When nothing is hidden any more, finish the game for the player, one card at a time so it reads as play.
  useEffect(() => {
    if (!canAutoFinish(game) || drag) return;
    const t = setTimeout(() => commit(autoStep(game)), 90);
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
    if (pile.kind === "stock") return void commit(drawCards(game));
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

  const menus: Record<string, MenuItem[]> = {
    Game: [
      { label: "Deal", hint: "F2", onClick: () => newGame() },
      "-",
      { label: "Undo", hint: "Ctrl+Z", disabled: !history.length || !!won, onClick: undo },
      {
        label: "Deck",
        items: BACKS.map((b, i) => ({
          label: b,
          checked: back === i ? "radio" : false,
          onClick: () => useSettings.getState().update({ sol: { draw, back: i } }),
        })),
      },
      {
        label: "Options",
        items: [1, 3].map((d) => ({
          label: d === 1 ? "Draw One" : "Draw Three",
          checked: draw === d ? "radio" : false,
          onClick: () => {
            useSettings.getState().update({ sol: { draw: d as 1 | 3, back } });
            newGame(d as 1 | 3);
          },
        })),
      },
      "-",
      { label: "Exit", onClick: () => useWindows.getState().close(win.id) },
    ],
    Help: [
      {
        label: "How to Play",
        onClick: () =>
          msgBox(
            "Build the four foundations up by suit, from Ace to King.\n\nOn the seven columns, stack cards down in alternating colors. Only a King can fill an empty column. Click the deck to turn over cards; double-click a card to send it to a foundation.",
            { title: "Solitaire Help" },
          ),
      },
      {
        label: "About Solitaire",
        onClick: () => msgBox("Solitaire\nPart of the XP Desktop clone.", { title: "About Solitaire" }),
      },
    ],
  };

  const dragging = new Set(drag?.moved ? drag.ids : []);
  return (
    <div
      className="solitaire"
      tabIndex={0}
      onKeyDown={(e) => {
        if (e.key === "F2") {
          e.preventDefault();
          newGame();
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
                className={cls("sol-slot", p.kind, empty && (game.waste.length ? "recycle" : "done"))}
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
                  card.up ? (isRed(card) ? "red" : "black") : `back back-${back}`,
                  lifted && "lifted",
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
      <div className="status-bar">
        <p className="status-bar-field">
          {won ? `Time bonus: ${won.bonus}` : canAutoFinish(game) ? "Finishing..." : ""}
        </p>
        <p className="status-bar-field sol-score">Score: {game.score}</p>
        <p className="status-bar-field sol-time">Time: {seconds}</p>
      </div>
    </div>
  );
}

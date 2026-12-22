import { useCallback, useEffect, useLayoutEffect, useRef, useState, type CSSProperties, type ReactNode } from "react";
import { EMOTICONS } from "../../lib/emoticons";
import { attempt, sizeOf } from "../../lib/files";
import { statusName, type ChatFont } from "../../lib/messenger";
import type { AppProps } from "../../lib/registry";
import { winLine } from "../../lib/tictactoe";
import { Icon, cls } from "../../lib/ui";
import { useFs } from "../../store/fs";
import {
  canTalk,
  contactById,
  endChat,
  endGame,
  invite,
  isAway,
  myName,
  newRound,
  nudge,
  playCell,
  say,
  sendFile,
  startGame,
  toggleBlock,
  uiLang,
  updateMessenger,
  useMessenger,
  wink,
  type Line,
} from "../../store/messenger";
import { useWindows } from "../../store/windows";
import { openMenuUnder, useDismiss, type MenuItem } from "../shell/ContextMenu";
import { fileDialog } from "../shell/FileDialog";
import { fontBox } from "../shell/FontBox";
import { MenuBar } from "../shell/MenuBar";
import { MSN, optionsBox, pickContact, Picture, pictureBox, Rich, useMe } from "../shell/Messenger";
import { useTitle } from "../shell/Window";
import { openMessage } from "./MailMessage";
import { aboutMessenger } from "./MessengerMain";

const WINKS: [name: string, icon: string][] = [
  ["Hearts", "emo-heart"],
  ["Big laugh", "emo-laugh"],
  ["Kiss", "emo-kiss"],
  ["Flowers", "emo-rose"],
  ["Party time", "emo-party"],
  ["Little devil", "emo-devil"],
];
/** Conversation backgrounds: a pattern made of one picture. */
const BACKGROUNDS: Record<string, string> = {
  None: "",
  Hearts: "emo-heart",
  Roses: "emo-rose",
  Stars: "emo-star",
  Rainbows: "emo-rainbow",
  Football: "emo-ball",
  Cats: "emo-cat",
  Butterflies: "msn-butterfly",
};
const clock = (ms: number) => new Date(ms).toLocaleTimeString("en-US", { hour: "numeric", minute: "2-digit" });
const styleOf = (f: ChatFont): CSSProperties => ({
  font: `${f.italic ? "italic " : ""}${f.bold ? "bold " : ""}${f.size}pt "${f.name}", Tahoma, sans-serif`,
  color: f.color,
  textDecoration: cls(f.underline && "underline", f.strike && "line-through") || "none",
});
const fromHere = (from: string) => (from === "me" ? myName() : contactById(from).name);
/** The conversation as a text file. */
const asText = (lines: Line[]) =>
  lines
    .map((l) =>
      l.kind === "nudge"
        ? `* ${fromHere(l.from)}: nudge`
        : l.kind === "wink"
          ? `* ${fromHere(l.from)}: wink (${l.text})`
          : l.from
            ? `${fromHere(l.from)} (${clock(l.at)}):\n${l.text}`
            : `* ${l.text}`,
    )
    .join("\n\n");

export default function MessengerChat({ win }: AppProps) {
  const id = win.props.contact!;
  const c = contactById(id);
  const s = useMessenger();
  const me = useMe();
  const [text, setText] = useState("");
  const input = useRef<HTMLTextAreaElement>(null),
    root = useRef<HTMLDivElement>(null),
    log = useRef<HTMLDivElement>(null);
  const guests = s.guests[id] ?? [];
  const names = [c, ...guests.map(contactById)].map((x) => x.name).join(", ");
  useTitle(win.id, `${names} - Conversation`);
  const now = s.presence[id] ?? "offline",
    offline = now === "offline",
    open = canTalk(s, id),
    live = open && !offline;
  const lines = (s.log[id] ?? []).filter((l) => s.lastTalk || l.at >= (win.props.openedAt ?? 0));
  const writing = s.writing[id] ?? [];
  const game = s.games[id];
  useEffect(() => () => endChat(id), [id]);
  useLayoutEffect(() => {
    log.current!.scrollTop = log.current!.scrollHeight;
  }, [lines.length, writing.length]);
  const effect = s.effect?.chat === id ? s.effect : null;
  useEffect(() => {
    // A nudge shakes the whole window. A reload finds an old one, which has had its turn.
    if (effect?.kind !== "nudge" || Date.now() - effect.at > 1000) return;
    if (matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const frames = Array.from({ length: 16 }, (_, i) => ({
      transform: i % 15 ? `translate(${Math.random() * 12 - 6}px, ${Math.random() * 12 - 6}px)` : "none",
    }));
    root.current!.closest(".window")!.animate(frames, 750);
  }, [effect]);

  const send = () => {
    say(id, text);
    setText("");
    input.current?.focus();
  };
  const insert = (code: string) => {
    const t = input.current!;
    const [a, b] = [t.selectionStart, t.selectionEnd];
    setText(text.slice(0, a) + code + text.slice(b));
    requestAnimationFrame(() => {
      t.focus();
      t.setSelectionRange(a + code.length, a + code.length);
    });
  };
  const chooseFont = async () => {
    const f = await fontBox(s.font);
    if (f) updateMessenger({ font: f });
  };
  const chooseFile = async () => {
    const file = await fileDialog({
      mode: "open",
      title: `Send a File to ${c.name}`,
      filters: [{ label: "All Files", exts: [] }],
    });
    const n = file && useFs.getState().nodes[file];
    if (n) sendFile(id, n.name, sizeOf(n));
  };
  const inviteSomebody = async () => {
    const who = await pickContact("Invite Someone", "Who would you like to invite to this conversation?", [
      id,
      ...guests,
    ]);
    if (who) invite(id, who);
  };
  const save = async () => {
    const filters = [{ label: "Text Document (*.txt)", exts: ["txt"] }];
    const file = await fileDialog({ mode: "save", filters, name: "Conversation.txt" });
    if (file) await attempt(MSN, () => useFs.getState().write(file, asText(lines)));
  };
  const edit = (command: string) => {
    input.current?.focus();
    document.execCommand(command);
  };
  const w = useWindows.getState();
  const menus: Record<string, MenuItem[]> = {
    File: [
      { label: "Send a File...", disabled: !live, onClick: chooseFile },
      "-",
      { label: "Save As...", disabled: !lines.length, onClick: save },
      "-",
      { label: "Close", onClick: () => w.requestClose(win.id) },
    ],
    Edit: [
      { label: "Undo", hint: "Ctrl+Z", onClick: () => edit("undo") },
      "-",
      { label: "Cut", hint: "Ctrl+X", onClick: () => edit("cut") },
      { label: "Copy", hint: "Ctrl+C", onClick: () => edit("copy") },
      { label: "Select All", hint: "Ctrl+A", onClick: () => edit("selectAll") },
      "-",
      { label: "Change Font...", onClick: chooseFont },
      {
        label: "Show Emoticons",
        checked: s.emoticons,
        onClick: () => updateMessenger({ emoticons: !s.emoticons }),
      },
    ],
    Actions: [
      { label: "Invite a Contact to this Conversation...", disabled: !live, onClick: inviteSomebody },
      { label: "Send a Nudge", disabled: !live, onClick: () => nudge(id) },
      { label: "Send E-mail...", onClick: () => openMessage("new", c.email) },
      "-",
      { label: s.blocked.includes(id) ? `Unblock ${c.name}` : `Block ${c.name}`, onClick: () => toggleBlock(id) },
    ],
    Tools: [
      { label: "Change Display Picture...", onClick: pictureBox },
      { label: "Options...", onClick: () => void optionsBox("Messages") },
    ],
    Help: [
      { label: "Help Topics", onClick: () => w.open("helpctr", { page: "messenger" }) },
      "-",
      { label: `About ${MSN}`, onClick: aboutMessenger },
    ],
  };
  const tool = (
    label: string,
    icon: string,
    on: boolean,
    run: (e: { currentTarget: Element }) => void,
    tip = label,
  ) => (
    <button className="tb msn-tool" disabled={!on} title={tip} onClick={run}>
      <Icon name={icon} size={28} />
      <span>{label}</span>
    </button>
  );
  const games = (): MenuItem[] => [
    { label: "Tic-Tac-Toe", icon: "msn-games", disabled: !!game, onClick: () => startGame(id) },
  ];
  const last = lines.findLast((l) => l.from && l.from !== "me");
  const notice =
    s.link !== "in"
      ? "You are not signed in. To send messages, sign in to MSN Messenger."
      : s.status === "offline"
        ? "You cannot send or receive messages because you appear offline."
        : s.blocked.includes(id)
          ? `You have blocked ${c.name}. To send messages, unblock this contact.`
          : offline
            ? `${c.name} appears to be offline and may not receive your messages.`
            : isAway(now) || now === "busy"
              ? `${c.name} may not reply because his or her status is set to ${statusName(now)}.`
              : "";
  return (
    <div className="msn msn-chat" ref={root}>
      <MenuBar menus={menus} />
      <div className="msn-tools">
        {tool("Invite", "msn-invite", live, inviteSomebody, "Invite someone into this conversation")}
        {tool("Send Files", "msn-files", live, chooseFile, "Send a file or a photo")}
        {tool("Webcam", "msn-video", false, () => {}, "No webcam was found on this computer")}
        {tool("Voice", "msn-voice", false, () => {}, "No microphone was found on this computer")}
        {tool("Games", "msn-games", live, (e) => openMenuUnder(e, games()), "Play a game with this contact")}
        <Icon name="msn-butterfly" size={34} />
      </div>
      <div className="msn-body">
        <div className="msn-to">
          <b>To: </b>
          <Rich text={names} />
          {!guests.length && <span> &lt;{c.email}&gt;</span>}
          {!offline && c.message[uiLang()][0] && (
            <em>
              <Rich text={c.message[uiLang()][0]!} />
            </em>
          )}
        </div>
        <div className="msn-page">
          {BACKGROUNDS[s.background] && <i className={`msn-pattern ico-${BACKGROUNDS[s.background]}`} />}
          {notice && (
            <p className="msn-notice">
              <Icon name="info" />
              <Rich text={notice} />
            </p>
          )}
          <div className="msn-log" ref={log} role="log" aria-label="Conversation">
            <p className="msn-warning">
              Never give out your password or credit card number in an instant message conversation.
            </p>
            {lines.map((l, i) => (
              <Entry key={`${l.at}-${i}`} line={l} old={l.at < (win.props.openedAt ?? 0)} time={s.showTime} />
            ))}
          </div>
          {effect?.kind === "wink" && (
            <Wink
              key={effect.at}
              icon={WINKS.find(([n]) => n === effect.name)?.[1] ?? "emo-wink"}
              done={() => useMessenger.setState({ effect: null })}
            />
          )}
        </div>
        <div className="msn-side">
          {game ? (
            <TicTacToe chat={id} name={c.name} />
          ) : (
            <span className="msn-frame">
              <Picture value={c.picture} size={96} />
            </span>
          )}
        </div>
        <div className="msn-write">
          <div className="msn-format">
            <button className="tb" title="Change your font or text color" onClick={chooseFont}>
              <Icon name="msn-font" size={18} />
            </button>
            <Popup icon="emo-smile" tip="Select an emoticon" disabled={!open}>
              {(close) => <Emoticons pick={(code) => (close(), insert(code))} />}
            </Popup>
            <Popup icon="msn-wink" tip="Select a wink" disabled={!live}>
              {(close) => (
                <div className="msn-choices">
                  {WINKS.map(([name, icon]) => (
                    <button key={name} className="flat" onClick={() => (close(), wink(id, name))}>
                      <Icon name={icon} size={32} />
                      {name}
                    </button>
                  ))}
                </div>
              )}
            </Popup>
            <Popup icon="msn-background" tip="Change the background">
              {(close) => (
                <div className="msn-choices">
                  {Object.entries(BACKGROUNDS).map(([name, icon]) => (
                    <button
                      key={name}
                      className={cls("flat", s.background === name && "on")}
                      onClick={() => (close(), updateMessenger({ background: name }))}
                    >
                      {icon ? <Icon name={icon} size={32} /> : <i className="msn-none" />}
                      {name}
                    </button>
                  ))}
                </div>
              )}
            </Popup>
            <button className="tb" title="Send a nudge" disabled={!live} onClick={() => nudge(id)}>
              <Icon name="msn-nudge" size={18} />
            </button>
          </div>
          <form
            onSubmit={(e) => {
              e.preventDefault();
              send();
            }}
          >
            <textarea
              ref={input}
              aria-label="Message"
              value={text}
              maxLength={400}
              disabled={!open}
              style={styleOf(s.font)}
              onChange={(e) => setText(e.target.value)}
              onKeyDown={(e) => {
                if (e.key !== "Enter" || e.shiftKey || e.nativeEvent.isComposing) return;
                e.preventDefault();
                send();
              }}
            />
            <button type="submit" disabled={!open || !text.trim()}>
              Send
            </button>
          </form>
        </div>
        <div className="msn-side msn-mine">
          <button className="flat msn-frame" title="Change your display picture" onClick={pictureBox}>
            <Picture value={me.picture} size={96} />
          </button>
        </div>
      </div>
      <footer className="msn-status">
        {writing.length ? (
          <>
            <Icon name="notepad" />
            <Rich
              text={`${writing.map((x) => contactById(x).name).join(", ")} ${writing.length > 1 ? "are" : "is"} writing a message.`}
            />
          </>
        ) : last ? (
          `Last message received on ${new Date(last.at).toLocaleDateString("en-US")} at ${clock(last.at)}.`
        ) : (
          ""
        )}
      </footer>
    </div>
  );
}

function Entry({ line: l, old, time }: { line: Line; old: boolean; time: boolean }) {
  const name = l.from && <Rich text={fromHere(l.from)} />;
  if (l.kind === "nudge" || l.kind === "wink")
    return (
      <p className={cls("msn-event", old && "old")}>
        {l.from === "me" ? "You have just sent" : <>{name} has just sent you</>} a {l.kind}
        {l.kind === "wink" ? `: ${l.text}` : "."}
      </p>
    );
  if (l.kind === "failed")
    return (
      <div className={cls("msn-failed", old && "old")}>
        The following message could not be delivered to all recipients:
        <p>
          <Rich text={l.text} />
        </p>
      </div>
    );
  if (!l.from)
    return (
      <p className={cls("msn-event", old && "old")}>
        <Rich text={l.text} />
      </p>
    );
  return (
    <div className={cls("msn-said", old && "old")}>
      <span>
        {name} says{time && ` (${clock(l.at)})`}:
      </span>
      <p style={styleOf(l.font ?? contactById(l.from).font)}>
        <Rich text={l.text} />
      </p>
    </div>
  );
}

/** A button with an arrow whose panel opens above it. */
function Popup(p: { icon: string; tip: string; disabled?: boolean; children: (close: () => void) => ReactNode }) {
  const [open, setOpen] = useState(false);
  const ref = useRef<HTMLSpanElement>(null);
  const close = useCallback(() => setOpen(false), []);
  useDismiss(ref, close, open);
  return (
    <span className="msn-popup" ref={ref}>
      <button className={cls("tb", open && "on")} title={p.tip} disabled={p.disabled} onClick={() => setOpen(!open)}>
        <Icon name={p.icon} size={18} />
        <span className="drop-arrow" />
      </button>
      {open && <div className="msn-panel">{p.children(close)}</div>}
    </span>
  );
}
function Emoticons({ pick }: { pick: (code: string) => void }) {
  const [over, setOver] = useState("");
  return (
    <>
      <div className="msn-emoticons" onMouseLeave={() => setOver("")}>
        {EMOTICONS.map(([icon, name, code]) => (
          <button
            key={icon}
            className="flat"
            aria-label={name}
            onMouseEnter={() => setOver(`${name}  ${code}`)}
            onClick={() => pick(code)}
          >
            <Icon name={`emo-${icon}`} size={19} />
          </button>
        ))}
      </div>
      <p>{over || "Select an emoticon"}</p>
    </>
  );
}

const DROPS = 14;
function Wink({ icon, done }: { icon: string; done: () => void }) {
  return (
    <div className="msn-wink" onAnimationEnd={(e) => e.target === e.currentTarget && done()}>
      {Array.from({ length: DROPS }, (_, i) => (
        <i
          key={i}
          className={`ico ico-${icon}`}
          style={{
            left: `${(i * 37) % 97}%`,
            animationDelay: `${(i % 7) * 0.14}s`,
            scale: String(0.6 + (i % 4) * 0.25),
          }}
        />
      ))}
      <Icon name={icon} size={130} />
    </div>
  );
}

function TicTacToe({ chat, name }: { chat: string; name: string }) {
  const g = useMessenger((s) => s.games[chat])!;
  const line = winLine(g.board);
  const winner = line && g.board[line[0]!];
  const over = !!winner || g.board.every(Boolean);
  const text = g.waiting
    ? "Waiting..."
    : winner === "x"
      ? "You win!"
      : winner
        ? `${name} wins!`
        : over
          ? "It's a draw."
          : g.turn === "x"
            ? "It's your turn."
            : `${name} is thinking...`;
  return (
    <section className="msn-game" aria-label="Tic-Tac-Toe">
      <header>
        Tic-Tac-Toe
        <button className="flat" aria-label="Quit game" onClick={() => endGame(chat)} />
      </header>
      <div>
        {g.board.map((c, i) => (
          <button
            key={i}
            className={cls("flat", c, line?.includes(i) && "won")}
            aria-label={`Square ${i + 1}${c && ` ${c}`}`}
            onClick={() => playCell(chat, i)}
          >
            {c}
          </button>
        ))}
      </div>
      <p role="status">
        <Rich text={text} />
      </p>
      <footer>
        <span>
          {g.score[0]} : {g.score[1]}
        </span>
        <button className="flat" disabled={!over} onClick={() => newRound(chat)}>
          New game
        </button>
      </footer>
    </section>
  );
}

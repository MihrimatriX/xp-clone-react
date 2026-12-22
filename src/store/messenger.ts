import { create } from "zustand";
import { persist } from "zustand/middleware";
import {
  CONTACTS,
  DEFAULT_FONT,
  langOf,
  reactTo,
  replyTo,
  stranger,
  typingTime,
  type ChatFont,
  type Contact,
  type Status,
} from "../lib/messenger";
import type { Happening, Lang } from "../lib/messenger-talk";
import { play } from "../lib/sound";
import { answerMove, isFull, winLine, type Cell } from "../lib/tictactoe";
import { useMail } from "./mail";
import { useSettings } from "./settings";
import { diskStorage } from "./storage";
import { activeId, useWindows } from "./windows";

export const MAIN = "msnmsgr",
  CHAT = "msnchat";
/** off: the program isn't running; out: running, signed out. */
type Link = "off" | "out" | "signing" | "in";
export interface Line {
  from: string; // "me", a contact's id, or "" for what Messenger itself reports
  text: string;
  at: number;
  kind?: "nudge" | "wink" | "failed";
  font?: ChatFont; // mine; a contact's own font never changes
}
export interface Toast {
  id: number;
  kind: "online" | "message" | "mail";
  contact: string;
  text: string;
}
export interface Game {
  board: Cell[];
  turn: "x" | "o"; // the user is x
  waiting: boolean; // the invitation hasn't been answered yet
  score: [me: number, them: number];
}

interface Saved {
  autoRun: boolean;
  autoSignIn: boolean;
  openMain: boolean; // show the main window when Messenger starts
  nick: string; // empty: the Windows user name
  message: string;
  picture: string; // an icon or a data URL; empty: the Windows account picture
  alertOnline: boolean;
  alertMessage: boolean;
  sounds: boolean;
  emoticons: boolean;
  showTime: boolean;
  lastTalk: boolean; // show the last conversation in new windows
  font: ChatFont;
  background: string;
  byGroup: boolean;
  closedGroups: string[];
  blocked: string[];
  deleted: string[];
  added: string[]; // e-mail addresses
  log: Record<string, Line[]>;
}
interface Live {
  link: Link;
  status: Status;
  presence: Record<string, Status>;
  writing: Record<string, string[]>; // per conversation, who is typing
  guests: Record<string, string[]>; // who else was invited to a conversation
  games: Record<string, Game>;
  toasts: Toast[];
  /** The last nudge or wink of a conversation, for its window to act out. */
  effect: { chat: string; kind: "nudge" | "wink"; name: string; at: number } | null;
}
const IDLE: Omit<Live, "status"> = {
  link: "off",
  presence: {},
  writing: {},
  guests: {},
  games: {},
  toasts: [],
  effect: null,
};

export const useMessenger = create<Saved & Live>()(
  persist(
    (): Saved & Live => ({
      autoRun: true,
      autoSignIn: true,
      openMain: false,
      nick: "",
      message: "",
      picture: "",
      alertOnline: true,
      alertMessage: true,
      sounds: true,
      emoticons: true,
      showTime: false,
      lastTalk: true,
      font: DEFAULT_FONT,
      background: "None",
      byGroup: false,
      closedGroups: [],
      blocked: [],
      deleted: [],
      added: [],
      log: {},
      status: "online",
      ...IDLE,
    }),
    {
      name: "xp-messenger",
      storage: diskStorage,
      partialize: ({ link, status, presence, writing, guests, games, toasts, effect, ...saved }) => {
        void [link, status, presence, writing, guests, games, toasts, effect]; // only while signed in
        return saved;
      },
    },
  ),
);
const get = useMessenger.getState;
/** Braces: persist's setState returns a promise. */
const set = (p: Partial<Saved & Live>) => {
  useMessenger.setState(p);
};
export const updateMessenger = set as (p: Partial<Saved>) => void;

// ---------- People ----------
type People = Pick<Saved, "deleted" | "added">;
export const contactsOf = (s: People): Contact[] => [
  ...CONTACTS.filter((c) => !s.deleted.includes(c.id)),
  ...s.added.map(stranger),
];
export const contactById = (id: string) => CONTACTS.find((c) => c.id === id) ?? stranger(id);
export const uiLang = (): Lang => (navigator.language.toLowerCase().startsWith("tr") ? "tr" : "en");
export const myName = () => get().nick || useSettings.getState().userName;

/** Adds an address to the list; one of the made-up contacts that was deleted comes back. */
export function addContact(email: string) {
  const { added, deleted } = get();
  const known = CONTACTS.find((c) => c.email === email.toLowerCase());
  if (known) set({ deleted: deleted.filter((id) => id !== known.id) });
  else if (!added.includes(email)) set({ added: [...added, email] });
}
export function deleteContact(id: string) {
  const { added, deleted } = get();
  if (added.includes(id)) set({ added: added.filter((a) => a !== id) });
  else set({ deleted: [...deleted, id] });
}
export function toggleBlock(id: string) {
  const { blocked } = get();
  set({ blocked: blocked.includes(id) ? blocked.filter((b) => b !== id) : [...blocked, id] });
}

// ---------- Time ----------
type Timer = ReturnType<typeof setTimeout>;
const timers = new Set<Timer>();
function later(seconds: number, fn: () => void) {
  const t = setTimeout(() => {
    timers.delete(t);
    fn();
  }, seconds * 1000);
  timers.add(t);
  return t;
}
const between = (a: number, b: number) => a + Math.random() * (b - a);
const oneOf = <T>(list: readonly T[]) => list[Math.floor(Math.random() * list.length)]!;

// ---------- Running and signing in ----------
// Remembers, for as long as the user is logged on to Windows, whether a reload should find Messenger signed in.
const SESSION = "xp-messenger-session";

/** Windows starts Messenger at logon (`asked` is false); opening it from the Start menu does the same. */
export function runMessenger(asked = false) {
  const { link, autoRun, autoSignIn, openMain } = get();
  if (link !== "off") return;
  const was = sessionStorage.getItem(SESSION);
  if (was === "in") return arrive(true);
  if (was === "out") return set({ link: "out" });
  if (!asked && (was === "off" || !autoRun)) return;
  set({ link: "out" });
  if (!asked && openMain) useWindows.getState().open(MAIN);
  if (autoSignIn) later(asked ? 0.5 : 1.5, signIn);
}
export function signIn(as: Status = "online") {
  const { link } = get();
  if (link === "signing" || link === "in") return;
  set({ link: "signing", status: as });
  later(2.8, () => arrive(false));
}
/** Signed in. `again` is a page reload: nothing is announced a second time. */
function arrive(again: boolean) {
  sessionStorage.setItem(SESSION, "in");
  const presence = Object.fromEntries(CONTACTS.map((c) => [c.id, again && c.arrives ? "online" : c.status] as const));
  set({ link: "in", presence });
  if (!again) {
    const unread = useMail.getState().messages.filter((m) => m.folder === "inbox" && !m.read).length;
    if (unread) later(1, () => toast("mail", "", `You have ${unread} new e-mail message${unread > 1 ? "s" : ""}.`));
    for (const c of CONTACTS) if (c.arrives) later(c.arrives, () => comeOnline(c.id));
    later(between(24, 32), sayHello);
  }
  later(between(90, 150), wander);
}
/** Forgets everything that only exists while signed in. */
function hangUp(link: Link) {
  timers.forEach(clearTimeout);
  timers.clear();
  replies.clear();
  set({ ...IDLE, link });
}
export function signOut() {
  hangUp("out");
  sessionStorage.setItem(SESSION, "out");
}
/** Exit on the notification area icon: the program ends and stays away until it is opened again. */
export function exitMessenger() {
  const w = useWindows.getState();
  hangUp("off");
  sessionStorage.setItem(SESSION, "off");
  w.wins.filter((x) => x.appId === MAIN || x.appId === CHAT).forEach((x) => w.close(x.id));
}
/** Log Off and Turn Off end it like every other program. */
export function stopMessenger() {
  hangUp("off");
  sessionStorage.removeItem(SESSION);
}

// ---------- Notifications ----------
let nextToast = 0;
const TOAST_SECONDS = 6;
/** Busy means: no windows, no sounds. */
const undisturbed = () => get().status === "busy";
const sound = (name: "online" | "message" | "nudge") => {
  if (get().sounds && !undisturbed()) play(name);
};
function toast(kind: Toast["kind"], contact: string, text: string) {
  if (undisturbed()) return;
  const id = nextToast++;
  set({ toasts: [...get().toasts.filter((t) => !contact || t.contact !== contact), { id, kind, contact, text }] });
  later(TOAST_SECONDS, () => closeToast(id));
}
export const closeToast = (id: number) => set({ toasts: get().toasts.filter((t) => t.id !== id) });

function comeOnline(id: string) {
  const { presence, blocked, deleted, alertOnline } = get();
  if (presence[id] !== "offline" || deleted.includes(id)) return;
  set({ presence: { ...presence, [id]: "online" } });
  if (blocked.includes(id)) return;
  if (alertOnline) toast("online", id, "has just signed in.");
  sound("online");
}
/** Every minute or two somebody comes, goes or changes their status. People you are talking to stay. */
function wander() {
  later(between(70, 150), wander);
  const { presence, deleted } = get();
  const c = oneOf(CONTACTS);
  if (deleted.includes(c.id) || chatWindow(c.id)) return;
  const now = presence[c.id];
  if (now === "offline") comeOnline(c.id);
  else
    set({ presence: { ...presence, [c.id]: now === "online" ? oneOf(["away", "brb", "busy", "offline"]) : "online" } });
}

// ---------- Conversations ----------
const chatWindow = (id: string) => useWindows.getState().wins.find((w) => w.appId === CHAT && w.props.contact === id);
export function openChat(id: string) {
  const w = chatWindow(id);
  if (w) useWindows.getState().focus(w.id);
  else useWindows.getState().open(CHAT, { contact: id, openedAt: Date.now() });
}
const KEEP = 150; // lines per conversation
function addLine(chat: string, line: Omit<Line, "at">) {
  const { log } = get();
  set({ log: { ...log, [chat]: [...(log[chat] ?? []), { ...line, at: Date.now() }].slice(-KEEP) } });
}
const note = (chat: string, text: string) => addLine(chat, { from: "", text });
export const isAway = (s: Status | undefined) => s === "away" || s === "brb" || s === "lunch" || s === "call";
const isOffline = (id: string) => (get().presence[id] ?? "offline") === "offline";
/** Whether messages can be sent at all: signed in, visible and not blocked. */
export const canTalk = (s: Pick<Live, "link" | "status"> & Pick<Saved, "blocked">, chat: string) =>
  s.link === "in" && s.status !== "offline" && !s.blocked.includes(chat);

/** A message from a contact. Without an open window, one opens minimized and its taskbar button flashes. */
function receive(chat: string, from: string, text: string, kind?: Line["kind"]) {
  addLine(chat, { from, text, kind });
  const windows = useWindows.getState();
  const id = chatWindow(chat)?.id ?? windows.open(CHAT, { contact: chat, openedAt: Date.now() }, true);
  if (activeId(useWindows.getState().wins) === id) return;
  windows.flash(id);
  if (get().alertMessage && !kind) toast("message", chat, text);
  if (kind !== "nudge") sound("message");
}

// What each contact said lately and the language last spoken with them.
const said: Record<string, string[]> = {},
  spoken: Record<string, Lang> = {};
// Answers on their way; a new message replaces the ones nobody has read yet.
const replies = new Map<string, Timer[]>();
const typing = (chat: string, who: string, on: boolean) => {
  const { writing } = get();
  const others = (writing[chat] ?? []).filter((w) => w !== who);
  set({ writing: { ...writing, [chat]: on ? [...others, who] : others } });
};
function answer(chat: string, who: string, what: { text: string } | { event: Happening }, wait = 0) {
  const key = `${chat}/${who}`;
  replies.get(key)?.forEach((t) => {
    clearTimeout(t);
    timers.delete(t);
  });
  typing(chat, who, false);
  const c = contactById(who);
  const mood = {
    lang: spoken[chat] ?? uiLang(),
    me: useSettings.getState().userName,
    now: new Date(Date.now() + useSettings.getState().clockOffset),
    said: (said[who] ??= []),
  };
  const lines = "text" in what ? replyTo(c, what.text, mood) : reactTo(what.event, mood);
  const status = get().presence[who];
  let at = wait + (isAway(status) ? between(6, 12) : status === "busy" ? between(3, 6) : between(0.8, 2.2));
  const queue: Timer[] = [];
  for (const line of lines) {
    queue.push(later(at, () => typing(chat, who, true)));
    at += typingTime(line);
    queue.push(
      later(at, () => {
        typing(chat, who, false);
        receive(chat, who, line);
      }),
    );
    at += 0.6;
  }
  replies.set(key, queue);
}
/** Everybody in the conversation who is there hears it; invited guests only chime in now and then. */
function hear(chat: string, what: { text: string } | { event: Happening }) {
  for (const who of [chat, ...(get().guests[chat] ?? [])])
    if (!isOffline(who) && (who === chat || Math.random() < 0.5)) answer(chat, who, what, who === chat ? 0 : 2);
}

export function say(chat: string, text: string) {
  if (!canTalk(get(), chat) || !text.trim()) return;
  spoken[chat] = langOf(text) ?? spoken[chat] ?? uiLang();
  addLine(chat, { from: "me", text: text.trim(), font: get().font });
  if (isOffline(chat)) addLine(chat, { from: "", text: text.trim(), kind: "failed" });
  else hear(chat, { text });
}
let nudgedAt = 0;
export function nudge(chat: string) {
  if (!canTalk(get(), chat) || isOffline(chat)) return;
  if (Date.now() - nudgedAt < 5000) return note(chat, "You may not send a nudge that often.");
  nudgedAt = Date.now();
  addLine(chat, { from: "me", text: "", kind: "nudge" });
  set({ effect: { chat, kind: "nudge", name: "", at: nudgedAt } });
  sound("nudge");
  if (Math.random() < 0.35) later(between(2, 4), () => nudgeBack(chat));
  else hear(chat, { event: "nudge" });
}
/** A nudge from a contact brings the conversation to the front. */
function nudgeBack(chat: string) {
  if (get().link !== "in" || isOffline(chat)) return;
  receive(chat, chat, "", "nudge");
  if (undisturbed()) return;
  openChat(chat);
  set({ effect: { chat, kind: "nudge", name: "", at: Date.now() } });
  sound("nudge");
}
export function wink(chat: string, name: string) {
  if (!canTalk(get(), chat) || isOffline(chat)) return;
  addLine(chat, { from: "me", text: name, kind: "wink" });
  set({ effect: { chat, kind: "wink", name, at: Date.now() } });
  hear(chat, { event: "wink" });
}
export function sendFile(chat: string, file: string, size: string) {
  if (!canTalk(get(), chat) || isOffline(chat)) return;
  const { name } = contactById(chat);
  note(chat, `Waiting for ${name} to accept the file "${file}" (${size}).`);
  later(between(2, 4), () => {
    note(chat, `Transfer of "${file}" is complete.`);
    answer(chat, chat, { event: "file" });
  });
}
export function invite(chat: string, who: string) {
  const { guests } = get();
  set({ guests: { ...guests, [chat]: [...(guests[chat] ?? []), who] } });
  note(chat, `${contactById(who).name} has been added to the conversation.`);
  answer(chat, who, { event: "joined" }, 1);
}
/** Closing the window ends the conversation: guests leave and so does the game. */
export function endChat(chat: string) {
  const { [chat]: _g, ...guests } = get().guests,
    { [chat]: _t, ...games } = get().games;
  void [_g, _t];
  set({ guests, games });
}

/** Half a minute after signing in, a friend who is there says hello, once per logon. */
function sayHello() {
  const { status, blocked, deleted, presence } = get();
  const who = ["deniz", "selin"].find(
    (id) => presence[id] === "online" && !blocked.includes(id) && !deleted.includes(id),
  );
  if (status !== "online" || !who || useWindows.getState().wins.some((w) => w.appId === CHAT)) return;
  answer(who, who, { event: "hello" });
}

// ---------- Tic-Tac-Toe ----------
const setGame = (chat: string, g: Partial<Game>) => {
  const { games } = get();
  set({ games: { ...games, [chat]: { ...games[chat]!, ...g } } });
};
const EMPTY: Cell[] = Array(9).fill("");
export function startGame(chat: string) {
  if (!canTalk(get(), chat) || isOffline(chat) || get().games[chat]) return;
  setGame(chat, { board: EMPTY, turn: "x", waiting: true, score: [0, 0] });
  note(chat, `You have invited ${contactById(chat).name} to play Tic-Tac-Toe. Waiting for a response.`);
  later(between(1.5, 3), () => {
    if (!get().games[chat]) return;
    note(chat, `${contactById(chat).name} has accepted your invitation to play Tic-Tac-Toe.`);
    setGame(chat, { waiting: false });
  });
}
export function endGame(chat: string) {
  const { [chat]: _, ...games } = get().games;
  void _;
  set({ games });
}
export const newRound = (chat: string) => setGame(chat, { board: EMPTY, turn: "x" });
export function playCell(chat: string, cell: number, who: "x" | "o" = "x") {
  const g = get().games[chat];
  if (!g || g.waiting || g.turn !== who || g.board[cell] || winLine(g.board)) return;
  const board = g.board.map((c, i) => (i === cell ? who : c));
  const won = !!winLine(board);
  const [me, them] = g.score;
  setGame(chat, {
    board,
    turn: who === "x" ? "o" : "x",
    score: won ? (who === "x" ? [me + 1, them] : [me, them + 1]) : g.score,
  });
  if (won || isFull(board)) answer(chat, chat, { event: !won ? "draw" : who === "x" ? "lost" : "won" });
  else if (who === "x") later(between(0.6, 1.6), () => playCell(chat, answerMove(board, "o"), "o"));
}

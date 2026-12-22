import { EVENTS, SMALL_TALK, TOPICS, type Happening, type Lang, type Say } from "./messenger-talk";

export type Status = "online" | "busy" | "brb" | "away" | "call" | "lunch" | "offline";
export const STATUSES: Record<Status, string> = {
  online: "Online",
  busy: "Busy",
  brb: "Be Right Back",
  away: "Away",
  call: "In a Call",
  lunch: "Out to Lunch",
  offline: "Appear Offline",
};
/** The little buddy that stands for a status. */
export const statusIcon = (s: Status) =>
  s === "online"
    ? "msn-online"
    : s === "offline"
      ? "msn-offline"
      : s === "busy" || s === "call"
        ? "msn-busy"
        : "msn-away";
export const statusName = (s: Status) => (s === "offline" ? "Offline" : STATUSES[s]);

export interface ChatFont {
  name: string;
  size: number;
  bold: boolean;
  italic: boolean;
  underline: boolean;
  strike: boolean;
  color: string;
}
const font = (name: string, color: string, bold = false): ChatFont => ({
  name,
  color,
  bold,
  size: 10,
  italic: false,
  underline: false,
  strike: false,
});
export const DEFAULT_FONT = font("Microsoft Sans Serif", "#000000");

export interface Contact {
  id: string;
  name: string; // the display name, emoticon codes and all
  email: string;
  picture: string;
  group: string;
  message: Say; // personal message, one line per language
  status: Status; // when you sign in
  arrives?: number; // signs in this many seconds after you
  font: ChatFont;
  own?: Record<string, Say>; // things only this contact says, by topic
}

// Every address starts with an underscore, which Hotmail never allowed, so none of them can belong to anybody.
export const CONTACTS: Contact[] = [
  {
    id: "deniz",
    name: "Deniz (8)",
    email: "_deniz_85_@hotmail.com",
    picture: "user-guitar",
    group: "Friends",
    message: { tr: ["gitar çalarken aramayın"], en: ["don't call, playing guitar"] },
    status: "offline",
    arrives: 3,
    font: font("Comic Sans MS", "#800080"),
    own: {
      music: {
        tr: ["yeni şarkı çıkardım gitarda dinletcem sana (8)", "grup kuruyoruz davulcu arıyoruz :D (8)"],
        en: ["learned a new song on the guitar (8)", "we're starting a band, know a drummer? :D (8)"],
      },
    },
  },
  {
    id: "selin",
    name: "~ Selin ~ (F)",
    email: "_selin_x3_@hotmail.com",
    picture: "user-flower",
    group: "Friends",
    message: { tr: ["yaz gelsin artık (#)"], en: ["waiting for summer (#)"] },
    status: "online",
    font: font("Comic Sans MS", "#ff1493", true),
    own: {
      love: { tr: ["yaaa canımsın :$ (L)", "ben de seniii (K)"], en: ["awww youre the best :$ (L)", "you toooo (K)"] },
    },
  },
  {
    id: "emre",
    name: "[TR]eMrE (6)",
    email: "_emre_headshot_@hotmail.com",
    picture: "user-chess",
    group: "School",
    message: { tr: ["de_dust2 - rahatsız etmeyin"], en: ["de_dust2 - do not disturb"] },
    status: "busy",
    font: font("Courier New", "#008000", true),
    own: {
      games: {
        tr: ["cs'ye gelsene server kurdum :D", "bi el daha atıp çıkıcam (6)", "aim botu yok tamamen yetenek (H)"],
        en: ["join my cs server :D", "one more round then im off (6)", "no aimbot, pure talent (H)"],
      },
      doing: { tr: ["cs oynuyorum round arası yazdım :D"], en: ["playing cs, writing between rounds :D"] },
    },
  },
  {
    id: "zeynep",
    name: "ZeyneP (@)",
    email: "_zeynep_miyav_@hotmail.com",
    picture: "user-cat",
    group: "Friends",
    message: { tr: ["kedim klavyenin üstünde yatıyo"], en: ["my cat is asleep on the keyboard"] },
    status: "brb",
    font: font("Verdana", "#008080"),
    own: {
      doing: { tr: ["kedi klavyeye bastı ghjkl;; :D (@)"], en: ["the cat walked on the keyboard ghjkl;; :D (@)"] },
    },
  },
  {
    id: "burak",
    name: "Burak",
    email: "_burak_ofis_@hotmail.com",
    picture: "user-beach",
    group: "Coworkers",
    message: { tr: ["Toplantıdayım (C)"], en: ["In a meeting (C)"] },
    status: "away",
    font: font("Arial", "#000080"),
    own: {
      doing: { tr: ["iş güç işte|excel'le boğuşuyorum :|"], en: ["work|fighting with excel :|"] },
      food: { tr: ["öğlen ne yesek (pi)"], en: ["what shall we have for lunch (pi)"] },
    },
  },
  {
    id: "can",
    name: "cAn (so)",
    email: "_can_10numara_@hotmail.com",
    picture: "user-ball",
    group: "School",
    message: { tr: ["halı saha cumartesi 8'de"], en: ["five-a-side, saturday 8 pm"] },
    status: "offline",
    arrives: 70,
    font: font("Trebuchet MS", "#c00000"),
    own: {
      football: {
        tr: ["cumartesi kaleci lazım (so)", "3 gol attım geçen hafta (H)"],
        en: ["we need a goalkeeper on saturday (so)", "scored 3 last week (H)"],
      },
    },
  },
  {
    id: "elif",
    name: "eLiF (*)",
    email: "_elif_kuzen_@hotmail.com",
    picture: "user-fish",
    group: "Family",
    message: { tr: ["babaannemdeyim, burda net yok"], en: ["at grandma's, no internet here"] },
    status: "offline",
    font: font("Georgia", "#1c4fb0"),
  },
  {
    id: "mert",
    name: "Mert 8-|",
    email: "_mert_c_plus_@hotmail.com",
    picture: "user-frog",
    group: "Friends",
    message: { tr: ["format atıyorum, yarın gelirim"], en: ["reinstalling windows, back tomorrow"] },
    status: "offline",
    font: font("Lucida Console", "#404040"),
  },
];
export const GROUPS = ["Coworkers", "Family", "Friends", "School", "Other Contacts"];

/** Somebody added by hand. Nobody answers there, so they stay offline. */
export const stranger = (email: string): Contact => ({
  id: email,
  name: email,
  email,
  picture: "msn-butterfly",
  group: "Other Contacts",
  message: { tr: [""], en: [""] },
  status: "offline",
  font: DEFAULT_FONT,
});

/** Lower case without accents or drawn-out letters: "Selaaam ŞÜKRÜ" is "selam sukru". */
export const fold = (s: string) =>
  s
    .toLocaleLowerCase("tr")
    .replace(/ı/g, "i")
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/['’]/g, "")
    .replace(/([a-z])\1{2,}/g, "$1");

const TURKISH = new Set(
  "slm selam merhaba mrb nbr naber nasilsin napiyosun napiyorsun ne ben sen bu bir bi ve icin evet hayir tamam tmm yok var iyi iyiyim guzel cok ya yaa degil mi mu misin musun kim neden niye saat kac bugun yarin aksam sana bana canim abi kanka saol tesekkurler gorusuruz bb hadi geldim gel git oyun okul".split(
    " ",
  ),
);
const ENGLISH = new Set(
  "hi hello hey the you are is what how why who where when good fine i im am my your yes no not do does dont thanks thank bye see and or this that it to of in on have has can will time play game love like".split(
    " ",
  ),
);
/** The language a message is written in, or undefined when it could be either. */
export function langOf(text: string): Lang | undefined {
  if (/[ğşıİçöü]/i.test(text.replace(/i/gi, ""))) return "tr";
  const words = fold(text).match(/[a-z]+/g) ?? [];
  const score = words.reduce((n, w) => n + (TURKISH.has(w) ? 1 : 0) - (ENGLISH.has(w) ? 1 : 0), 0);
  return score > 0 ? "tr" : score < 0 ? "en" : undefined;
}

export interface Mood {
  lang: Lang;
  me: string;
  now: Date;
  /** Lines this contact used lately; the one picked is added, so nobody repeats themselves at once. */
  said: string[];
  rand?: () => number;
}
function pick(say: Say, m: Mood) {
  const all = say[m.lang];
  const fresh = all.filter((l) => !m.said.includes(l));
  const from = fresh.length ? fresh : all.filter((l) => l !== m.said.at(-1) || all.length === 1);
  const line = from[Math.floor((m.rand ?? Math.random)() * from.length)]!;
  m.said.push(line);
  if (m.said.length > 30) m.said.shift();
  const locale = m.lang === "tr" ? "tr-TR" : "en-US";
  // Words follow a "|" that starts a new message; the ones in :| 8o| and |-) are faces.
  return line.split(/\|(?=[\p{L}\d{])/u).map((part) =>
    part
      .replaceAll("{me}", m.me)
      .replaceAll("{time}", m.now.toLocaleTimeString(locale, { hour: "numeric", minute: "2-digit" }))
      .replaceAll("{day}", m.now.toLocaleDateString(locale, { weekday: "long", day: "numeric", month: "long" })),
  );
}

export const topicOf = (text: string) => {
  const t = fold(text);
  return TOPICS.find((x) => x.when.test(t));
};
/** What a contact answers, as one or more messages. */
export function replyTo(c: Contact, text: string, m: Mood): string[] {
  const topic = topicOf(text);
  const own = topic && c.own?.[topic.id];
  // Their own lines first; once those are used up, what everybody says.
  if (own && own[m.lang].some((l) => !m.said.includes(l))) return pick(own, m);
  return pick(topic?.say ?? SMALL_TALK, m);
}
export const reactTo = (what: Happening, m: Mood) => pick(EVENTS[what], m);

/** The time a message takes to type, in seconds. */
export const typingTime = (text: string) => Math.min(5, 0.7 + text.length * 0.06);

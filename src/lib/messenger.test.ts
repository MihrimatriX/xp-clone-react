import { expect, test } from "bun:test";
import { readdirSync } from "node:fs";
import { EMOTICONS, parseMessage } from "./emoticons";
import { CONTACTS, fold, langOf, reactTo, replyTo, topicOf, type Mood } from "./messenger";
import { EVENTS, SMALL_TALK, TOPICS, type Say } from "./messenger-talk";
import { answerMove, isFull, winLine, type Cell } from "./tictactoe";

const mood = (p: Partial<Mood> = {}): Mood => ({
  lang: "tr",
  me: "Ada",
  now: new Date(2005, 5, 3, 21, 4),
  said: [],
  ...p,
});
const deniz = CONTACTS.find((c) => c.id === "deniz")!;

test("emoticon codes become pictures, the longest one first and in any case", () => {
  expect(parseMessage("slm :) (l)")).toEqual([
    "slm ",
    { icon: "smile", code: ":)" },
    " ",
    { icon: "heart", code: "(l)" },
  ]);
  expect(parseMessage("8o| <:o)")).toEqual([{ icon: "teeth", code: "8o|" }, " ", { icon: "party", code: "<:o)" }]);
  expect(parseMessage(":) x", false)).toEqual([":) x"]);
});

test("a face with a | in it isn't cut in two when an answer is split into messages", () => {
  const says = (line: string) =>
    replyTo({ ...deniz, own: { games: { tr: [line], en: [line] } } }, "any games?", mood({ lang: "en", me: "a|b" }));
  expect(says("hey {me}|my eyes are closing |-)")).toEqual(["hey a|b", "my eyes are closing |-)"]);
  expect(says("a draw :|")).toEqual(["a draw :|"]);
  // Everything they can say: no empty message, and none that starts with half a face.
  for (const { tr, en } of [...Object.values(EVENTS), ...TOPICS.map((t) => t.say), SMALL_TALK])
    for (const line of [...tr, ...en])
      for (const part of line.split(/\|(?=[\p{L}\d{])/u)) expect(part).toMatch(/^[\p{L}\d{:(]/u);
});

test("links stay whole, even with a code inside", () => {
  expect(parseMessage("bak http://a.com/:D/x :D")).toEqual([
    "bak ",
    { url: "http://a.com/:D/x" },
    " ",
    { icon: "laugh", code: ":D" },
  ]);
});

test("every emoticon has a picture and no two share a code", () => {
  const files = new Set(readdirSync("src/assets/icons"));
  for (const [icon] of EMOTICONS) expect(files.has(`emo-${icon}.svg`)).toBe(true);
  const codes = EMOTICONS.flatMap(([, , ...c]) => c.map((x) => x.toLowerCase()));
  expect(new Set(codes).size).toBe(codes.length);
});

test("text is folded and its language recognised", () => {
  expect(fold("SELAAAM Şükrü'nün IŞIĞI")).toBe("selam sukrunun isigi");
  expect(langOf("slm nbr")).toBe("tr");
  expect(langOf("nasılsın")).toBe("tr");
  expect(langOf("hi, how are you?")).toBe("en");
  expect(langOf("This Is Fine")).toBe("en");
  expect(langOf(":D")).toBeUndefined();
});

test("messages reach the subject they are about", () => {
  const about: [string, string][] = [
    ["slm", "greet"],
    ["Selaaam", "greet"],
    ["nbr?", "how"],
    ["selam naber", "how"],
    ["nasılsın", "how"],
    ["napıyosun", "doing"],
    ["ne yapıyorsun?", "doing"],
    ["saat kaç?", "time"],
    ["ne dinliyorsun", "music"],
    ["görüşürüz", "bye"],
    ["teşekkürler", "thanks"],
    ["sen gerçek misin?", "real"],
    ["iyiyim", "fine"],
    ["hahahaha", "laugh"],
    ["asdasd", "laugh"],
    [":D", "laugh"],
    [":(", "sad"],
    ["evet", "yes"],
    ["hayır", "no"],
    ["hello", "greet"],
    ["how are you", "how"],
    ["what are you doing?", "doing"],
    ["are you a bot?", "real"],
    ["what time is it", "time"],
    ["Good night", "bye"],
    ["canım sıkılıyor", "bored"],
    ["neden?", "question"],
    ["msn'i özlemişim", "msn"],
  ];
  for (const [text, id] of about) expect([text, topicOf(text)?.id]).toEqual([text, id]);
  expect(topicOf("zzz")).toBeUndefined();
});

test("answers fill in the name and the time, and don't repeat right away", () => {
  const m = mood({ rand: () => 0 });
  expect(replyTo(deniz, "saat kaç", m)).toEqual(["21:04 (O)"]);
  expect(replyTo(deniz, "saat kaç", m)).not.toEqual(["21:04 (O)"]);
  expect(reactTo("hello", mood({ rand: () => 0.5 }))[0]).toBe("Ada!!!");
  const said = Array.from({ length: 40 }, () => replyTo(deniz, "zzz", m).join("|"));
  said.forEach((s, i) => i && expect(s).not.toBe(said[i - 1]!));
});

test("contacts answer with their own lines first", () => {
  expect(deniz.own!.music!.tr).toContain(replyTo(deniz, "müzik", mood()).join("|"));
});

test("everybody can say everything in both languages, with known emoticons only", () => {
  const all: Say[] = [...Object.values(EVENTS), ...TOPICS.map((t) => t.say), SMALL_TALK];
  for (const c of CONTACTS) all.push(...Object.values(c.own ?? {}));
  for (const say of all)
    for (const lang of ["tr", "en"] as const) {
      expect(say[lang].length).toBeGreaterThan(0);
      for (const line of say[lang]) {
        // What still looks like a code after parsing is a typo.
        const text = parseMessage(line)
          .filter((p) => typeof p === "string")
          .join(" ");
        expect([line, /[:;][^\s\w]|\([a-z~@*#&^\d]{1,2}\)/i.test(text.replace(/;;/g, ""))]).toEqual([line, false]);
        expect(line.replace(/\{(me|time|day)\}/g, "")).not.toMatch(/[{}]/);
      }
    }
});

test("no contact's address can be a real Hotmail address", () => {
  for (const c of CONTACTS) expect(c.email).toMatch(/^_[^@]+@hotmail\.com$/);
});

test("tic-tac-toe: wins are found, taken and blocked", () => {
  const b = (s: string) => [...s].map((c) => (c === "." ? "" : c)) as Cell[];
  expect(winLine(b("xxx.oo..."))).toEqual([0, 1, 2]);
  expect(winLine(b("xx..oo..."))).toBeUndefined();
  expect(answerMove(b("xx..oo..."), "o", () => 0)).toBe(3);
  expect(
    answerMove(
      b("xx.......").map((c, i) => (i === 4 ? "o" : c)),
      "o",
      () => 0,
    ),
  ).toBe(2);
  expect(isFull(b("xoxoxoxox"))).toBe(true);
});

/** MSN Messenger's emoticons: picture (`ico-emo-*`), name, and the codes that turn into it. The first is the one the menu types. */
export const EMOTICONS: [icon: string, name: string, code: string, ...others: string[]][] = [
  ["smile", "Smile", ":)", ":-)"],
  ["laugh", "Open-mouthed", ":D", ":-D", ":>"],
  ["surprised", "Surprised", ":O", ":-O"],
  ["tongue", "Tongue out", ":P", ":-P"],
  ["wink", "Wink", ";)", ";-)"],
  ["sad", "Sad", ":(", ":-("],
  ["confused", "Confused", ":S", ":-S"],
  ["neutral", "Disappointed", ":|", ":-|"],
  ["cry", "Crying", ":'("],
  ["shy", "Embarrassed", ":$", ":-$"],
  ["cool", "Hot", "(H)"],
  ["angry", "Angry", ":@", ":-@"],
  ["angel", "Angel", "(A)"],
  ["devil", "Devil", "(6)"],
  ["secret", "Don't tell anyone", ":-#"],
  ["teeth", "Baring teeth", "8o|"],
  ["nerd", "Nerd", "8-|"],
  ["sarcastic", "Sarcastic", "^o)"],
  ["dontknow", "I don't know", ":^)"],
  ["sick", "Sick", "+o("],
  ["thinking", "Thinking", "*-)"],
  ["party", "Party", "<:o)"],
  ["eyeroll", "Eye-rolling", "8-)"],
  ["sleepy", "Sleepy", "|-)"],
  ["heart", "Red heart", "(L)"],
  ["broken", "Broken heart", "(U)"],
  ["kiss", "Red lips", "(K)"],
  ["gift", "Gift with a bow", "(G)"],
  ["rose", "Red rose", "(F)"],
  ["wilted", "Wilted rose", "(W)"],
  ["star", "Star", "(*)"],
  ["moon", "Sleeping half-moon", "(S)"],
  ["sun", "Sun", "(#)"],
  ["rainbow", "Rainbow", "(R)"],
  ["note", "Note", "(8)"],
  ["film", "Filmstrip", "(~)"],
  ["idea", "Light bulb", "(I)"],
  ["yes", "Thumbs up", "(Y)"],
  ["no", "Thumbs down", "(N)"],
  ["phone", "Telephone receiver", "(T)"],
  ["cat", "Cat face", "(@)"],
  ["dog", "Dog face", "(&)"],
  ["coffee", "Coffee cup", "(C)"],
  ["cake", "Birthday cake", "(^)"],
  ["clock", "Clock", "(O)"],
  ["mail", "E-mail", "(E)"],
  ["camera", "Camera", "(P)"],
  ["ball", "Soccer ball", "(so)"],
  ["pizza", "Pizza", "(pi)"],
  ["computer", "Computer", "(co)"],
];

export type Part = string | { icon: string; code: string } | { url: string };

const iconOf = new Map(EMOTICONS.flatMap(([icon, , ...codes]) => codes.map((c) => [c.toLowerCase(), icon])));
const escaped = [...iconOf.keys()].sort((a, b) => b.length - a.length).map((c) => c.replace(/[()|^$*+?.\\]/g, "\\$&"));
const CODE = new RegExp(`(${escaped.join("|")})`, "gi");
const LINK = /((?:https?:\/\/|www\.)[^\s<>"]+)/gi;

/** Splits a message into text, pictures and links. */
export function parseMessage(text: string, pictures = true): Part[] {
  return text.split(LINK).flatMap((part, i): Part[] => {
    if (i % 2) return [{ url: part }];
    const bits = pictures ? part.split(CODE) : [part];
    return bits.flatMap((b, j): Part[] => (j % 2 ? [{ icon: iconOf.get(b.toLowerCase())!, code: b }] : b ? [b] : []));
  });
}

import type { Message } from "../store/mail";

export type Mode = "new" | "reply" | "replyall" | "forward";
export type Draft = Pick<Message, "to" | "cc" | "subject" | "body">;

const dateLine = (ms: number) =>
  new Date(ms).toLocaleString("en-US", { dateStyle: "full", timeStyle: "short" }).replace(" at ", " ");
export const received = (ms: number) =>
  new Date(ms).toLocaleString("en-US", { dateStyle: "short", timeStyle: "short" }).replace(",", "");

/** What a new message window starts with: the original quoted below a line, like Outlook Express. */
export function draftFrom(mode: Mode, m?: Message, to = ""): Draft {
  if (mode === "new" || !m) return { to, cc: "", subject: "", body: "" };
  const forward = mode === "forward",
    prefix = forward ? "Fw: " : "Re: ";
  const subject = m.subject.toLowerCase().startsWith(prefix.trim().toLowerCase()) ? m.subject : prefix + m.subject;
  const head = [
    `From: ${m.from}`,
    `To: ${m.to}`,
    m.cc && `Cc: ${m.cc}`,
    `Sent: ${dateLine(m.date)}`,
    `Subject: ${m.subject}`,
  ];
  return {
    to: forward ? "" : m.from,
    cc: mode === "replyall" ? m.cc : "",
    subject,
    body: `\n\n----- Original Message -----\n${head.filter(Boolean).join("\n")}\n\n${m.body}`,
  };
}

const addresses = (list: string) =>
  list
    .split(/[;,]/)
    .map((a) => a.trim())
    .filter(Boolean);
/** The first recipient that isn't an e-mail address, if any. */
export const badAddress = (...lists: string[]) =>
  lists.flatMap(addresses).find((a) => !/^[^\s@<>]+@[^\s@<>]+$|<[^\s@<>]+@[^\s@<>]+>$/.test(a));

/** The link that opens the message in the real computer's e-mail program. */
export function mailto(d: Draft) {
  const bare = (list: string) => addresses(list).map((a) => encodeURIComponent(/<(.+)>$/.exec(a)?.[1] ?? a));
  const query = [
    d.cc && `cc=${bare(d.cc).join(",")}`,
    d.subject && `subject=${encodeURIComponent(d.subject)}`,
    d.body && `body=${encodeURIComponent(d.body.replace(/\r?\n/g, "\r\n"))}`,
  ].filter(Boolean);
  return `mailto:${bare(d.to).join(",")}${query.length ? "?" + query.join("&") : ""}`;
}

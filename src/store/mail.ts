import { create } from "zustand";
import { persist } from "zustand/middleware";
import { diskStorage } from "./storage";

export const FOLDERS = {
  inbox: "Inbox",
  outbox: "Outbox",
  sent: "Sent Items",
  deleted: "Deleted Items",
  drafts: "Drafts",
};
export type MailFolder = keyof typeof FOLDERS;
export interface Message {
  id: string;
  folder: MailFolder;
  from: string;
  to: string;
  cc: string;
  subject: string;
  body: string;
  date: number;
  read: boolean;
}
export interface Contact {
  name: string;
  email: string;
}

const WELCOME: Message = {
  id: "welcome",
  folder: "inbox",
  from: "Outlook Express",
  to: "New Outlook Express User",
  cc: "",
  subject: "Welcome to Outlook Express 6",
  body: `Your messages arrive in the Inbox, and the ones you send are kept in Sent Items.

There is no mail server behind this computer, so nothing arrives from outside. When you click Send, the message opens in the e-mail program of the computer you are really using, ready to go, and a copy stays in Sent Items.

Things to try:

  \u2022  Click Create Mail to write a message.
  \u2022  Click Addresses to keep a list of the people you write to.
  \u2022  Close a message you haven't sent to keep it in Drafts.
  \u2022  Deleted messages wait in Deleted Items until you empty it from the Edit menu.`,
  date: Date.UTC(2001, 9, 25, 9),
  read: false,
};

interface MailState {
  messages: Message[];
  contacts: Contact[];
  /** Adds a message, or replaces the one with the same id. */
  put(m: Message): void;
  /** Moves to Deleted Items; from there, removes for good. */
  remove(id: string): void;
  emptyDeleted(): void;
  mark(ids: string[], read: boolean): void;
  setContacts(contacts: Contact[]): void;
}
export const useMail = create<MailState>()(
  persist(
    (set) => {
      const change = (fn: (messages: Message[]) => Message[]) => {
        set((s) => ({ messages: fn(s.messages) }));
      };
      return {
        messages: [WELCOME],
        contacts: [],
        put: (m) => change((list) => [...list.filter((x) => x.id !== m.id), m]),
        remove: (id) =>
          change((list) =>
            list.flatMap((m) =>
              m.id !== id ? m : m.folder === "deleted" ? [] : { ...m, folder: "deleted" as const, read: true },
            ),
          ),
        emptyDeleted: () => change((list) => list.filter((m) => m.folder !== "deleted")),
        mark: (ids, read) => change((list) => list.map((m) => (ids.includes(m.id) ? { ...m, read } : m))),
        setContacts: (contacts) => {
          set({ contacts });
        },
      };
    },
    { name: "xp-mail", storage: diskStorage },
  ),
);

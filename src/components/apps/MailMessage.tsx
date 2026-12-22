import { useEffect, useRef, useState } from "react";
import { aboutBox } from "../shell/AboutBox";
import type { MenuItem } from "../shell/ContextMenu";
import { MenuBar } from "../shell/MenuBar";
import { askSave, msgBox } from "../shell/MessageBox";
import { printPage } from "../shell/PageSetup";
import { useCloseGuard, useTitle } from "../shell/Window";
import { systemTime } from "../../lib/clock";
import { badAddress, draftFrom, mailto, received, type Mode } from "../../lib/mail";
import type { AppProps } from "../../lib/registry";
import { Icon } from "../../lib/ui";
import { textToHtml } from "../../lib/wordpad";
import { useMail, type Message } from "../../store/mail";
import { useSettings } from "../../store/settings";
import { useWindows } from "../../store/windows";
import { addressBook } from "./AddressBook";
import "../../styles/outlook.css";

export const OE = "Outlook Express";
/** Opens a message window: to read or go on with `id`, or to write a new one based on it. */
export const openMessage = (page: "open" | Mode, id = "") => useWindows.getState().open("oemsg", { page, url: id });
export const printMessage = (m: Message) =>
  printPage(
    m.subject || "(no subject)",
    textToHtml(`From: ${m.from}\nTo: ${m.to}\nSent: ${received(m.date)}\nSubject: ${m.subject}\n\n${m.body}`),
    "div { white-space: pre-wrap; font: 10pt Arial }",
  );

/** A toolbar button with its label underneath. */
export function MailButton(p: { icon: string; label: string; disabled?: boolean; onClick: () => void }) {
  return (
    <button
      type="button"
      className="tb mail-tb"
      disabled={p.disabled}
      title={p.label}
      onMouseDown={(e) => e.preventDefault()}
      onClick={p.onClick}
    >
      <Icon name={p.icon} size={24} />
      <span>{p.label}</span>
    </button>
  );
}

/** A message in a window of its own. */
export default function MailMessage({ win }: AppProps) {
  const id = win.props.url;
  const message = useMail((s) => s.messages.find((m) => m.id === id));
  const page = win.props.page;
  if (page === "open" && message && message.folder !== "drafts") return <Reader win={win} m={message} />;
  return <Composer win={win} original={message} mode={page === "open" ? "new" : (page as Mode)} />;
}

function Reader({ win, m }: AppProps & { m: Message }) {
  const s = useWindows.getState();
  useTitle(win.id, m.subject || "(no subject)");
  useEffect(() => {
    if (!m.read) useMail.getState().mark([m.id], true);
  }, [m.id, m.read]);
  const write = (mode: Mode) => {
    openMessage(mode, m.id);
    s.close(win.id);
  };
  const remove = () => {
    useMail.getState().remove(m.id);
    s.close(win.id);
  };
  const menus: Record<string, MenuItem[]> = {
    File: [
      { label: "Print...", hint: "Ctrl+P", onClick: () => printMessage(m) },
      "-",
      { label: "Delete", hint: "Ctrl+D", onClick: remove },
      "-",
      { label: "Close", hint: "Esc", onClick: () => s.close(win.id) },
    ],
    Message: [
      { label: "New Message", hint: "Ctrl+N", onClick: () => openMessage("new") },
      "-",
      { label: "Reply to Sender", hint: "Ctrl+R", onClick: () => write("reply") },
      { label: "Reply to All", hint: "Ctrl+Shift+R", onClick: () => write("replyall") },
      { label: "Forward", hint: "Ctrl+F", onClick: () => write("forward") },
    ],
    Help: [{ label: `About ${OE}`, onClick: () => aboutBox(OE, "oe") }],
  };
  return (
    <div className="mail">
      <MenuBar menus={menus} />
      <div className="toolbar">
        <MailButton icon="oe-reply" label="Reply" onClick={() => write("reply")} />
        <MailButton icon="oe-replyall" label="Reply All" onClick={() => write("replyall")} />
        <MailButton icon="oe-forward" label="Forward" onClick={() => write("forward")} />
        <span className="tb-sep" />
        <MailButton icon="printer" label="Print" onClick={() => printMessage(m)} />
        <MailButton icon="pv-delete" label="Delete" onClick={remove} />
        <span className="tb-sep" />
        <MailButton icon="oe-addresses" label="Addresses" onClick={() => void addressBook()} />
      </div>
      <dl className="mail-head">
        <dt>From:</dt>
        <dd>{m.from}</dd>
        <dt>Date:</dt>
        <dd>{received(m.date)}</dd>
        <dt>To:</dt>
        <dd>{m.to}</dd>
        {m.cc && (
          <>
            <dt>Cc:</dt>
            <dd>{m.cc}</dd>
          </>
        )}
        <dt>Subject:</dt>
        <dd>{m.subject}</dd>
      </dl>
      <div className="mail-body" tabIndex={0}>
        {m.body}
      </div>
    </div>
  );
}

function Composer({ win, original, mode }: AppProps & { original?: Message; mode: Mode }) {
  const s = useWindows.getState();
  const userName = useSettings((x) => x.userName);
  // A draft is gone on with; anything else is quoted. "New" can also carry an address from the Address Book.
  const editing = win.props.page === "open" && original;
  const [initial] = useState(() =>
    editing
      ? { to: original.to, cc: original.cc, subject: original.subject, body: original.body }
      : draftFrom(mode, original, mode === "new" && !original ? win.props.url : ""),
  );
  const [d, setD] = useState(initial);
  const [id] = useState(() => (editing ? original.id : crypto.randomUUID()));
  const [saved, setSaved] = useState(initial);
  const body = useRef<HTMLTextAreaElement>(null);
  useTitle(win.id, d.subject || "New Message");

  const store = (folder: "drafts" | "sent") => {
    useMail.getState().put({ id, folder, from: userName, ...d, date: systemTime().getTime(), read: true });
    setSaved(d);
  };
  const changed = (Object.keys(d) as (keyof typeof d)[]).some((k) => d[k] !== saved[k]);
  useCloseGuard(
    win.id,
    async () =>
      !changed ||
      askSave("Do you want to save changes to this message?", OE, async () => {
        store("drafts");
        await msgBox("The message has been saved in your 'Drafts' folder.", { title: "Saved Message" });
        return true;
      }),
  );
  const send = async () => {
    if (!d.to.trim() && !d.cc.trim())
      return msgBox("You must provide at least one recipient in the To or Cc field.", { title: OE, kind: "error" });
    const bad = badAddress(d.to, d.cc);
    if (bad)
      return msgBox(
        `The address '${bad}' is not a valid e-mail address. Check it, or look it up in the Address Book.`,
        {
          title: OE,
          kind: "error",
        },
      );
    if (
      !d.subject.trim() &&
      (await msgBox("This message has no subject. Are you sure you want to send it?", {
        title: OE,
        kind: "warning",
        buttons: ["OK", "Cancel"],
      })) !== "OK"
    )
      return;
    location.href = mailto(d);
    store("sent");
    s.close(win.id);
  };
  const edit = (command: string, value?: string) => {
    document.execCommand(command, false, value);
  };
  const paste = async () => {
    const t = await navigator.clipboard.readText().catch(() => "");
    if (t) edit("insertText", t);
  };
  const choose = async () => {
    const email = await addressBook(true);
    if (email) setD((x) => ({ ...x, to: x.to.trim() ? `${x.to.trim()}; ${email}` : email }));
  };
  const menus: Record<string, MenuItem[]> = {
    File: [
      { label: "Send Message", hint: "Alt+S", onClick: () => void send() },
      { label: "Save", hint: "Ctrl+S", onClick: () => store("drafts") },
      "-",
      { label: "Close", onClick: () => void s.requestClose(win.id) },
    ],
    Edit: [
      { label: "Undo", hint: "Ctrl+Z", onClick: () => edit("undo") },
      "-",
      { label: "Cut", hint: "Ctrl+X", onClick: () => edit("cut") },
      { label: "Copy", hint: "Ctrl+C", onClick: () => edit("copy") },
      { label: "Paste", hint: "Ctrl+V", onClick: () => void paste() },
      "-",
      { label: "Select All", hint: "Ctrl+A", onClick: () => body.current?.select() },
    ],
    Tools: [
      { label: "Select Recipients...", onClick: () => void choose() },
      { label: "Address Book...", hint: "Ctrl+Shift+B", onClick: () => void addressBook() },
    ],
    Help: [{ label: `About ${OE}`, onClick: () => aboutBox(OE, "oe") }],
  };
  const field = (label: string, key: "to" | "cc" | "subject", pick = false) => (
    <>
      {pick ? (
        <button type="button" className="tb mail-pick" onClick={() => void choose()}>
          <Icon name="oe-addresses" /> {label}
        </button>
      ) : (
        <label htmlFor={`${key}-${win.id}`}>{label}</label>
      )}
      <input
        id={`${key}-${win.id}`}
        aria-label={label}
        autoFocus={key === (d.to ? "subject" : "to") && mode === "new"}
        value={d[key]}
        onChange={(e) => setD({ ...d, [key]: e.target.value })}
      />
    </>
  );
  return (
    <div
      className="mail"
      onKeyDown={(e) => {
        const save = e.ctrlKey && e.key.toLowerCase() === "s";
        if (!save && !(e.altKey && e.key.toLowerCase() === "s")) return;
        e.preventDefault();
        if (save) store("drafts");
        else void send();
      }}
    >
      <MenuBar menus={menus} />
      <div className="toolbar">
        <MailButton icon="oe-sent" label="Send" onClick={() => void send()} />
        <span className="tb-sep" />
        <MailButton icon="wp-cut" label="Cut" onClick={() => edit("cut")} />
        <MailButton icon="wp-copy" label="Copy" onClick={() => edit("copy")} />
        <MailButton icon="wp-paste" label="Paste" onClick={() => void paste()} />
        <MailButton icon="wp-undo" label="Undo" onClick={() => edit("undo")} />
      </div>
      <div className="mail-fields">
        {field("To:", "to", true)}
        {field("Cc:", "cc")}
        {field("Subject:", "subject")}
      </div>
      <textarea
        ref={body}
        className="mail-body"
        aria-label="Message"
        spellCheck={false}
        autoFocus={mode === "reply" || mode === "replyall"}
        value={d.body}
        onFocus={(e) => mode !== "new" && !changed && e.target.setSelectionRange(0, 0)}
        onChange={(e) => setD({ ...d, body: e.target.value })}
      />
    </div>
  );
}

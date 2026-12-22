import { useEffect, useState, type KeyboardEvent } from "react";
import { aboutBox } from "../shell/AboutBox";
import { openMenu, openMenuUnder, type MenuItem } from "../shell/ContextMenu";
import { MenuBar } from "../shell/MenuBar";
import { confirmBox, formBox, msgBox } from "../shell/MessageBox";
import { Tree } from "../shell/Tree";
import { useTitle } from "../shell/Window";
import { received, type Mode } from "../../lib/mail";
import type { AppProps } from "../../lib/registry";
import { Icon, cls } from "../../lib/ui";
import { FOLDERS, useMail, type MailFolder, type Message } from "../../store/mail";
import { useWindows } from "../../store/windows";
import { addressBook, newContact } from "./AddressBook";
import { MailButton, OE, openMessage, printMessage } from "./MailMessage";
import "../../styles/outlook.css";

const ICONS: Record<MailFolder, string> = {
  inbox: "oe-inbox",
  outbox: "oe-outbox",
  sent: "oe-sent",
  deleted: "recycle-empty",
  drafts: "oe-drafts",
};
const MINE: MailFolder[] = ["outbox", "sent", "drafts"]; // the interesting name there is the recipient's
type Column = "who" | "subject" | "date";
const READ_AFTER = 5000; // ms in the preview pane before a message counts as read

export default function OutlookExpress({ win }: AppProps) {
  const { messages, contacts } = useMail();
  const [folder, setFolder] = useState<MailFolder>("inbox");
  const [selected, setSelected] = useState<string | null>("welcome");
  const [sort, setSort] = useState<{ by: Column; down: boolean }>({ by: "date", down: true });
  const [preview, setPreview] = useState(true);
  const [note, setNote] = useState("");
  const mail = useMail.getState();
  useTitle(win.id, `${FOLDERS[folder]} - ${OE}`);

  const who = (m: Message) => (MINE.includes(folder) ? m.to : m.from);
  const value = (m: Message) => (sort.by === "who" ? who(m) : sort.by === "subject" ? m.subject : m.date);
  const list = messages
    .filter((m) => m.folder === folder)
    .sort((a, b) => {
      const [x, y] = [value(a), value(b)];
      const order = typeof x === "number" ? x - (y as number) : x.localeCompare(String(y));
      return sort.down ? -order : order;
    });
  const at = list.findIndex((m) => m.id === selected),
    current = list[at];
  const unread = (f: MailFolder) => messages.filter((m) => m.folder === f && !m.read).length;

  const unreadId = preview && current && !current.read ? current.id : undefined;
  useEffect(() => {
    if (!unreadId) return;
    const t = setTimeout(() => useMail.getState().mark([unreadId], true), READ_AFTER);
    return () => clearTimeout(t);
  }, [unreadId]);

  const write = (mode: Mode, m = current) => openMessage(mode, mode === "new" ? "" : m!.id);
  const remove = async (m = current) => {
    if (!m) return;
    if (
      folder === "deleted" &&
      !(await confirmBox("Are you sure you want to permanently delete these message(s)?", OE, "warning"))
    )
      return;
    const i = list.indexOf(m);
    setSelected((list[i + 1] ?? list[i - 1])?.id ?? null);
    mail.remove(m.id);
  };
  const empty = async () => {
    if (
      await confirmBox(
        "Are you sure you want to permanently delete the contents of the 'Deleted Items' folder?",
        OE,
        "warning",
      )
    )
      mail.emptyDeleted();
  };
  const find = async () => {
    const [text] = (await formBox("Finds a message in this folder.", "Find", [["Look for:", ""]])) ?? [];
    if (!text) return;
    const has = (m: Message) =>
      `${m.from}\n${m.to}\n${m.subject}\n${m.body}`.toLowerCase().includes(text.toLowerCase());
    const hit = [...list.slice(at + 1), ...list.slice(0, at + 1)].find(has);
    if (hit) setSelected(hit.id);
    else void msgBox("The search is complete. No messages were found.", { title: "Find" });
  };
  const receive = () => setNote("No new messages");
  const pick = (f: string) => {
    if (!(f in FOLDERS)) return;
    setFolder(f as MailFolder);
    setSelected(null);
  };

  const none = !current;
  /** What can be done with a message, in the menus and on a right-click. */
  const actions = (m?: Message): MenuItem[] => [
    { label: "Open", hint: "Ctrl+O", disabled: !m, onClick: () => openMessage("open", m!.id) },
    { label: "Print...", hint: "Ctrl+P", disabled: !m, onClick: () => printMessage(m!) },
    "-",
    { label: "Reply to Sender", hint: "Ctrl+R", disabled: !m, onClick: () => write("reply", m) },
    { label: "Reply to All", hint: "Ctrl+Shift+R", disabled: !m, onClick: () => write("replyall", m) },
    { label: "Forward", hint: "Ctrl+F", disabled: !m, onClick: () => write("forward", m) },
    "-",
    { label: "Mark as Read", hint: "Ctrl+Q", disabled: !m || m.read, onClick: () => mail.mark([m!.id], true) },
    { label: "Mark as Unread", disabled: !m || !m.read, onClick: () => mail.mark([m!.id], false) },
    "-",
    { label: "Delete", hint: "Del", disabled: !m, onClick: () => void remove(m) },
  ];
  const contactMenu: MenuItem[] = [
    { label: "New Contact...", onClick: () => void newContact() },
    { label: "Address Book...", onClick: () => void addressBook() },
  ];
  const by = (label: string, column: Column): MenuItem => ({
    label,
    checked: sort.by === column && "radio",
    onClick: () => setSort({ ...sort, by: column }),
  });
  const menus: Record<string, MenuItem[]> = {
    File: [
      ...actions(current).slice(0, 2),
      "-",
      { label: "Work Offline", disabled: true },
      { label: `Exit`, onClick: () => useWindows.getState().close(win.id) },
    ],
    Edit: [
      { label: "Delete", hint: "Ctrl+D", disabled: none, onClick: () => void remove() },
      { label: "Empty 'Deleted Items' Folder", onClick: () => void empty() },
      "-",
      { label: "Find Message...", hint: "Ctrl+Shift+F", onClick: () => void find() },
      "-",
      ...actions(current).slice(7, 9),
      {
        label: "Mark All Read",
        hint: "Ctrl+Shift+A",
        disabled: !unread(folder),
        onClick: () =>
          mail.mark(
            list.map((m) => m.id),
            true,
          ),
      },
    ],
    View: [
      {
        label: "Sort By",
        items: [
          by(MINE.includes(folder) ? "To" : "From", "who"),
          by("Subject", "subject"),
          by(MINE.includes(folder) ? "Sent" : "Received", "date"),
          "-",
          { label: "Sort Ascending", checked: !sort.down && "radio", onClick: () => setSort({ ...sort, down: false }) },
          { label: "Sort Descending", checked: sort.down && "radio", onClick: () => setSort({ ...sort, down: true }) },
        ],
      },
      { label: "Preview Pane", checked: preview, onClick: () => setPreview(!preview) },
    ],
    Tools: [
      { label: "Send and Receive All", hint: "Ctrl+M", onClick: receive },
      "-",
      { label: "Address Book...", hint: "Ctrl+Shift+B", onClick: () => void addressBook() },
    ],
    Message: [
      { label: "New Message", hint: "Ctrl+N", onClick: () => write("new") },
      "-",
      ...actions(current).slice(3, 6),
    ],
    Help: [{ label: `About ${OE}`, onClick: () => aboutBox(OE, "oe") }],
  };

  const keys = (e: KeyboardEvent) => {
    const down = e.key === "ArrowDown";
    if (down || e.key === "ArrowUp") {
      const next = list[at + (down ? 1 : -1)];
      if (next) setSelected(next.id);
    } else if (e.key === "Enter" && current) openMessage("open", current.id);
    else if (e.key === "Delete") void remove();
    else return;
    e.preventDefault();
  };
  const heading = (label: string, column: Column) => (
    <th onClick={() => setSort({ by: column, down: sort.by === column ? !sort.down : column === "date" })}>
      {label}
      {sort.by === column && <span className={cls("sort-arrow", sort.down && "desc")} />}
    </th>
  );
  const tree = (Object.keys(FOLDERS) as MailFolder[]).map((id) => ({
    id,
    label: unread(id) ? `${FOLDERS[id]} (${unread(id)})` : FOLDERS[id],
    icon: ICONS[id],
  }));
  return (
    <div className="mail">
      <MenuBar menus={menus} />
      <div className="toolbar">
        <MailButton icon="oe-new" label="Create Mail" onClick={() => write("new")} />
        <span className="tb-sep" />
        <MailButton icon="oe-reply" label="Reply" disabled={none} onClick={() => write("reply")} />
        <MailButton icon="oe-replyall" label="Reply All" disabled={none} onClick={() => write("replyall")} />
        <MailButton icon="oe-forward" label="Forward" disabled={none} onClick={() => write("forward")} />
        <span className="tb-sep" />
        <MailButton icon="printer" label="Print" disabled={none} onClick={() => printMessage(current!)} />
        <MailButton icon="pv-delete" label="Delete" disabled={none} onClick={() => void remove()} />
        <span className="tb-sep" />
        <MailButton icon="oe-sendrecv" label="Send/Recv" onClick={receive} />
        <MailButton icon="oe-addresses" label="Addresses" onClick={() => void addressBook()} />
        <MailButton icon="search" label="Find" onClick={() => void find()} />
      </div>
      <h2 className="mail-folder">
        <Icon name={ICONS[folder]} size={20} />
        {FOLDERS[folder]}
      </h2>
      <div className="mail-main">
        <div className="mail-side">
          <section>
            <header>Folders</header>
            <Tree
              label="Folders"
              expanded={["oe", "local"]}
              selected={folder}
              onSelect={pick}
              nodes={[
                {
                  id: "oe",
                  label: OE,
                  icon: "oe",
                  children: [{ id: "local", label: "Local Folders", icon: "oe-local", children: tree }],
                },
              ]}
            />
          </section>
          <section className="mail-contacts">
            <header>
              <button type="button" className="flat" onClick={(e) => openMenuUnder(e, contactMenu)}>
                Contacts
              </button>
            </header>
            {contacts.length ? (
              <ul>
                {contacts.map((c) => (
                  <li key={c.email + c.name} title={c.email} onDoubleClick={() => openMessage("new", c.email)}>
                    <Icon name="user-ball" />
                    {c.name}
                  </li>
                ))}
              </ul>
            ) : (
              <p>There are no contacts to display. Click on Contacts to create a new contact.</p>
            )}
          </section>
        </div>
        <div className="mail-right">
          <div className="list-view" tabIndex={0} onKeyDown={keys}>
            <table>
              <thead>
                <tr>
                  {heading(MINE.includes(folder) ? "To" : "From", "who")}
                  {heading("Subject", "subject")}
                  {heading(MINE.includes(folder) ? "Sent" : "Received", "date")}
                </tr>
              </thead>
              <tbody>
                {list.map((m) => (
                  <tr
                    key={m.id}
                    className={cls(m.id === selected && "highlighted", !m.read && "unread")}
                    onClick={() => setSelected(m.id)}
                    onDoubleClick={() => openMessage("open", m.id)}
                    onContextMenu={(e) => {
                      e.preventDefault();
                      setSelected(m.id);
                      openMenu(e.clientX, e.clientY, actions(m));
                    }}
                  >
                    <td>
                      <Icon name={m.read ? "oe-read" : "oe-unread"} />
                      {who(m)}
                    </td>
                    <td>{m.subject || "(no subject)"}</td>
                    <td>{received(m.date)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
            {!list.length && <p>There are no items in this view.</p>}
          </div>
          {preview && (
            <div className="mail-preview">
              {current ? (
                <>
                  <header>
                    <p>
                      <b>From:</b> {current.from} <b>To:</b> {current.to}
                    </p>
                    <p>
                      <b>Subject:</b> {current.subject}
                    </p>
                  </header>
                  <div className="mail-body" tabIndex={0}>
                    {current.body}
                  </div>
                </>
              ) : (
                <p>There is no message selected.</p>
              )}
            </div>
          )}
        </div>
      </div>
      <div className="status-bar">
        <p className="status-bar-field">
          {list.length} message(s), {unread(folder)} unread
        </p>
        <p className="status-bar-field">Working Online</p>
        <p className="status-bar-field">{note}</p>
      </div>
    </div>
  );
}

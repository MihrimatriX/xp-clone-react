import { useEffect, useRef, type ReactNode } from "react";
import { statusIcon, statusName, STATUSES, type Contact, type Status } from "../../lib/messenger";
import { parseMessage } from "../../lib/emoticons";
import { Icon, cls } from "../../lib/ui";
import {
  closeToast,
  contactById,
  contactsOf,
  deleteContact,
  exitMessenger,
  MAIN,
  openChat,
  runMessenger,
  signIn,
  signOut,
  toggleBlock,
  updateMessenger,
  useMessenger,
  type Toast,
} from "../../store/messenger";
import { useFs } from "../../store/fs";
import { useSettings } from "../../store/settings";
import { useWindows } from "../../store/windows";
import { openMessage } from "../apps/MailMessage";
import { Check } from "../apps/PropertySheet";
import { USER_ICONS } from "../apps/UserAccounts";
import { openMenu, type MenuItem } from "./ContextMenu";
import { fileDialog } from "./FileDialog";
import { askBox, confirmBox, customBox, formBox, msgBox } from "./MessageBox";
import "../../styles/messenger.css";

export const MSN = "MSN Messenger";

// ---------- Pieces ----------
/** Text with emoticons and links, as in names, personal messages and conversations. */
export function Rich({ text }: { text: string }) {
  const pictures = useMessenger((s) => s.emoticons);
  return parseMessage(text, pictures).map((p, i) =>
    typeof p === "string" ? (
      p
    ) : "url" in p ? (
      <a
        key={i}
        href={p.url}
        onClick={(e) => {
          e.preventDefault();
          useWindows.getState().open("iexplore", { url: p.url });
        }}
      >
        {p.url}
      </a>
    ) : (
      <i key={i} className={`ico emo ico-emo-${p.icon}`} title={p.code} />
    ),
  );
}
/** A display picture: one of Windows' own or a picture of the user's. */
export const Picture = ({ value, size }: { value: string; size: number }) => (
  <span className="msn-picture" style={{ width: size, height: size }}>
    {value.startsWith("data:") ? <img src={value} alt="" /> : <Icon name={value} size={size} />}
  </span>
);
export const useMe = () => {
  const { nick, picture, message } = useMessenger();
  const user = useSettings();
  return { name: nick || user.userName, picture: picture || user.userIcon, message };
};

// ---------- Menus and dialogs ----------
export const statusItems = (now: Status): MenuItem[] =>
  (Object.keys(STATUSES) as Status[]).map((s) => ({
    label: STATUSES[s],
    icon: statusIcon(s),
    bold: s === now,
    onClick: () => useMessenger.setState({ status: s }),
  }));

const mailTo = (c: Contact) => openMessage("new", c.email);
/** Double-clicking somebody: a conversation, or an e-mail when they aren't there. */
export async function contact(c: Contact) {
  const offline = (useMessenger.getState().presence[c.id] ?? "offline") === "offline";
  if (!offline) return openChat(c.id);
  const text = `${c.name} appears to be offline and can't receive instant messages.\n\nWould you like to send an e-mail message instead?`;
  if (await confirmBox(text, MSN)) mailTo(c);
}
export function contactMenu(c: Contact): MenuItem[] {
  const { blocked, presence } = useMessenger.getState();
  const isBlocked = blocked.includes(c.id);
  return [
    {
      label: "Send an Instant Message",
      bold: true,
      disabled: (presence[c.id] ?? "offline") === "offline",
      onClick: () => openChat(c.id),
    },
    { label: `Send E-mail (${c.email})`, onClick: () => mailTo(c) },
    "-",
    { label: isBlocked ? "Unblock" : "Block", onClick: () => toggleBlock(c.id) },
    {
      label: "Delete Contact",
      onClick: async () => {
        const text = `Are you sure you want to delete ${c.name} from your contact list?`;
        if (await confirmBox(text, MSN)) deleteContact(c.id);
      },
    },
    "-",
    { label: "Properties", onClick: () => showContact(c) },
  ];
}
const showContact = (c: Contact) =>
  customBox({
    title: `${c.name} - Properties`,
    className: "msn-card",
    body: (
      <div className="msgbox-body">
        <Picture value={c.picture} size={64} />
        <dl className="facts">
          <dt>Display name:</dt>
          <dd>{c.name}</dd>
          <dt>E-mail address:</dt>
          <dd>{c.email}</dd>
          <dt>Status:</dt>
          <dd>{statusName(useMessenger.getState().presence[c.id] ?? "offline")}</dd>
          <dt>Group:</dt>
          <dd>{c.group}</dd>
        </dl>
      </div>
    ),
  });

/** Asks for one of the people who are online. */
export async function pickContact(title: string, text: string, except: string[] = []) {
  const { presence } = useMessenger.getState();
  const people = contactsOf(useMessenger.getState()).filter(
    (c) => (presence[c.id] ?? "offline") !== "offline" && !except.includes(c.id),
  );
  if (!people.length) {
    await msgBox("There is nobody else online at the moment.", { title });
    return null;
  }
  const picked = await askBox(title, { id: people[0]!.id }, (v, set) => (
    <>
      <p>{text}</p>
      <ul className="list-box msn-pick" role="listbox" aria-label={text}>
        {people.map((c) => (
          <li
            key={c.id}
            role="option"
            aria-selected={v.id === c.id}
            className={cls(v.id === c.id && "selected")}
            onClick={() => set({ id: c.id })}
          >
            <Icon name={statusIcon(presence[c.id]!)} />
            {c.name}
          </li>
        ))}
      </ul>
    </>
  ));
  return picked?.id ?? null;
}

/** Any picture on the disk, cut to a square small enough to keep. */
async function toPicture(src: string) {
  const img = new Image();
  img.src = src;
  await img.decode();
  const c = document.createElement("canvas"),
    side = Math.min(img.width, img.height) || 96;
  c.width = c.height = 96;
  c.getContext("2d")!.drawImage(img, (img.width - side) / 2, (img.height - side) / 2, side, side, 0, 0, 96, 96);
  return c.toDataURL("image/jpeg", 0.85);
}
export async function pictureBox() {
  const now = useMessenger.getState().picture || useSettings.getState().userIcon;
  const browse = async (set: (p: { picture: string }) => void) => {
    const filters = [{ label: "All Picture Files", exts: ["png", "jpg", "jpeg", "bmp", "gif", "svg"] }];
    const id = await fileDialog({ mode: "open", title: "Select a Display Picture", filters, folder: "pics" });
    const content = id && useFs.getState().nodes[id]?.content;
    if (!content) return;
    try {
      set({ picture: await toPicture(content) });
    } catch {
      void msgBox("Messenger cannot read this picture.", { title: MSN, kind: "error" });
    }
  };
  const picked = await askBox(
    "Display Picture",
    { picture: now },
    (v, set) => (
      <>
        <p>Select a picture to show as your display picture. Your contacts will see it in conversations.</p>
        <div className="msn-pictures">
          <div>
            {USER_ICONS.map((i) => (
              <button
                key={i}
                type="button"
                className={cls("flat", v.picture === i && "on")}
                aria-label={i.replace(/^user-?/, "") || "default"}
                onClick={() => set({ picture: i })}
              >
                <Icon name={i} size={48} />
              </button>
            ))}
          </div>
          <Picture value={v.picture} size={96} />
        </div>
        <div className="field-row">
          <button type="button" onClick={() => browse(set)}>
            Browse...
          </button>
        </div>
      </>
    ),
    { className: "msn-picture-box" },
  );
  if (picked) updateMessenger({ picture: picked.picture });
}
export async function nameBox() {
  const now = useMessenger.getState().nick || useSettings.getState().userName;
  const v = await formBox("Type your name as you want others to see it:", "Change Display Name", [["Name:", now]]);
  if (v) updateMessenger({ nick: v[0]!.trim().slice(0, 120) });
}

const PAGES = ["Personal", "General", "Messages", "Alerts and Sounds", "Privacy"] as const;
export async function optionsBox(page: (typeof PAGES)[number] = "Personal") {
  const s = useMessenger.getState();
  const initial = { ...s, nick: s.nick || useSettings.getState().userName, page };
  const v = await askBox(
    "Options",
    initial,
    (o, set) => {
      const check = (key: keyof typeof o, label: string) => (
        <Check id={`msn-${key}`} label={label} checked={!!o[key]} onChange={(on) => set({ [key]: on })} />
      );
      const pages: Record<(typeof PAGES)[number], ReactNode> = {
        Personal: (
          <>
            <h3>My Display Name</h3>
            <label className="wide-field">
              <input
                type="text"
                aria-label="Display name"
                value={o.nick}
                maxLength={120}
                onChange={(e) => set({ nick: e.target.value })}
              />
            </label>
            <p>Type a personal message for your contacts to see:</p>
            <label className="wide-field">
              <input
                type="text"
                aria-label="Personal message"
                value={o.message}
                maxLength={120}
                onChange={(e) => set({ message: e.target.value })}
              />
            </label>
          </>
        ),
        General: (
          <>
            <h3>Sign In</h3>
            {check("autoRun", "Automatically run Messenger when I log on to Windows")}
            {check("autoSignIn", "Allow automatic sign in when connected to the Internet")}
            {check("openMain", "Open Messenger main window when Messenger starts")}
          </>
        ),
        Messages: (
          <>
            <h3>General Settings</h3>
            {check("emoticons", "Show emoticons")}
            {check("showTime", "Show time stamp on messages")}
            {check("lastTalk", "Show my last conversation in new conversation windows")}
          </>
        ),
        "Alerts and Sounds": (
          <>
            <h3>Alerts</h3>
            {check("alertOnline", "Display alerts when contacts come online")}
            {check("alertMessage", "Display alerts when an instant message is received")}
            <h3>Sounds</h3>
            {check("sounds", "Play sounds when contacts sign in or send a message or a nudge")}
          </>
        ),
        Privacy: (
          <>
            <h3>Block List</h3>
            <p>These people cannot see you online or send you messages. Click a name to unblock it.</p>
            <ul className="list-box">
              {o.blocked.map((id) => (
                <li key={id} onClick={() => set({ blocked: o.blocked.filter((b) => b !== id) })}>
                  <Icon name="msn-busy" />
                  {contactById(id).name}
                </li>
              ))}
            </ul>
          </>
        ),
      };
      return (
        <div className="msn-options">
          <ul className="list-box" role="listbox" aria-label="Category">
            {PAGES.map((p) => (
              <li
                key={p}
                role="option"
                aria-selected={o.page === p}
                className={cls(o.page === p && "selected")}
                onClick={() => set({ page: p })}
              >
                {p}
              </li>
            ))}
          </ul>
          <div>{pages[o.page]}</div>
        </div>
      );
    },
    { className: "msn-options-box" },
  );
  if (!v) return;
  const { nick, message, autoRun, autoSignIn, openMain, emoticons, showTime, lastTalk } = v;
  const { alertOnline, alertMessage, sounds, blocked } = v;
  const same = nick.trim() === useSettings.getState().userName; // follow the Windows name for as long as it's the same
  updateMessenger({ nick: same ? "" : nick.trim(), message: message.trim(), autoRun, autoSignIn, openMain });
  updateMessenger({ emoticons, showTime, lastTalk, alertOnline, alertMessage, sounds, blocked });
}

// ---------- Notification area ----------
const openMain = () => useWindows.getState().open(MAIN);
export function MessengerTray() {
  const { link, status } = useMessenger();
  const { name } = useMe();
  const click = useRef<ReturnType<typeof setTimeout>>(undefined);
  useEffect(() => {
    runMessenger();
  }, []);
  if (link === "off") return null;
  const text = link === "in" ? `${MSN} - Signed In\n${name} (${STATUSES[status]})` : `${MSN} - Not signed in`;
  const menu = (): MenuItem[] => [
    { label: "Open MSN Messenger", bold: true, onClick: openMain },
    ...(link === "in"
      ? ([
          { label: "My Status", items: statusItems(status) },
          "-",
          { label: "Sign Out", onClick: signOut },
        ] satisfies MenuItem[])
      : (["-", { label: "Sign In", disabled: link === "signing", onClick: () => signIn() }] satisfies MenuItem[])),
    { label: "Options...", onClick: () => void optionsBox() },
    "-",
    { label: "Exit", onClick: exitMessenger },
  ];
  return (
    <button
      className={cls("tray-icon msn-tray", link === "signing" && "signing")}
      title={link === "signing" ? `${MSN} - Signing in...` : text}
      // A click opens the menu, but only once it is clear that it isn't the first half of a double-click.
      onClick={(e) => {
        const { clientX, clientY } = e;
        clearTimeout(click.current);
        if (e.detail < 2) click.current = setTimeout(() => openMenu(clientX, clientY, menu()), 250);
      }}
      onDoubleClick={openMain}
      onContextMenu={(e) => openMenu(e.clientX, e.clientY, menu())}
    >
      <Icon name={link === "in" ? statusIcon(status) : link === "signing" ? "msn-online" : "msn-signedout"} />
    </button>
  );
}

/** The windows that slide up from the taskbar: somebody signed in, wrote, or there is new mail. */
export function MessengerToasts() {
  const toasts = useMessenger((s) => s.toasts);
  return (
    <div className="msn-toasts">
      {toasts.map((t) => (
        <ToastWindow key={t.id} toast={t} />
      ))}
    </div>
  );
}
function ToastWindow({ toast: t }: { toast: Toast }) {
  const c = t.contact ? contactById(t.contact) : null;
  const act = () => {
    closeToast(t.id);
    if (c) openChat(c.id);
    else useWindows.getState().open("msimn");
  };
  return (
    <div className="msn-toast" role="status" onClick={act}>
      <header>
        <Icon name="messenger" size={14} />
        {MSN}
        <button
          className="flat"
          aria-label="Close"
          onClick={(e) => {
            e.stopPropagation();
            closeToast(t.id);
          }}
        />
      </header>
      <div>
        {c ? <Picture value={c.picture} size={48} /> : <Icon name="emo-mail" size={40} />}
        <p>
          {c && (
            <b>
              <Rich text={c.name} />
              {t.kind === "message" && " says:"}
            </b>
          )}
          <span>
            <Rich text={t.text} />
          </span>
        </p>
      </div>
      <footer>
        <button
          className="flat"
          onClick={(e) => {
            e.stopPropagation();
            void optionsBox("Alerts and Sounds");
          }}
        >
          Options
        </button>
      </footer>
    </div>
  );
}

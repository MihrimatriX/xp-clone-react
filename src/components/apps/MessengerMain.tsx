import { useEffect, useState } from "react";
import { DOCS } from "../../store/fs";
import { openFolder } from "../../lib/files";
import { GROUPS, STATUSES, statusIcon, statusName, type Contact, type Status } from "../../lib/messenger";
import type { AppProps } from "../../lib/registry";
import { Icon, cls } from "../../lib/ui";
import { useMail } from "../../store/mail";
import {
  addContact,
  contactsOf,
  openChat,
  runMessenger,
  signIn,
  signOut,
  uiLang,
  updateMessenger,
  useMessenger,
} from "../../store/messenger";
import { useSettings } from "../../store/settings";
import { useWindows } from "../../store/windows";
import { openMenu, openMenuUnder, type MenuItem } from "../shell/ContextMenu";
import { MenuBar } from "../shell/MenuBar";
import {
  contact,
  contactMenu,
  MSN,
  nameBox,
  optionsBox,
  pickContact,
  Picture,
  pictureBox,
  Rich,
  statusItems,
  useMe,
} from "../shell/Messenger";
import { customBox, formBox, msgBox } from "../shell/MessageBox";
import { Check } from "./PropertySheet";
import { fold } from "../../lib/messenger";

export const aboutMessenger = () =>
  customBox({
    title: `About ${MSN}`,
    className: "msn-about",
    body: (
      <>
        <header>
          <Icon name="msn-butterfly" size={56} />
          <b>
            msn<sup>®</sup> Messenger
          </b>
        </header>
        <div>
          <p>Version 7.5 (Build 7.5.0324)</p>
          <p>
            Your contacts live inside this computer: there is no server, nobody else reads what you write, and nothing
            is sent anywhere.
          </p>
        </div>
      </>
    ),
  });

async function addBox() {
  const text = "Type the complete e-mail address of the person you want to add. Example: name_123@hotmail.com";
  const v = await formBox(text, "Add a Contact", [["E-mail address:", ""]]);
  const email = v?.[0]!.trim();
  if (!v) return;
  if (!email || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email))
    return void msgBox("The e-mail address you typed is not valid.", { title: "Add a Contact", kind: "error" });
  addContact(email);
}
const talkTo = async () => {
  const id = await pickContact("Send an Instant Message", "Who would you like to send a message to?");
  if (id) openChat(id);
};

export default function MessengerMain({ win }: AppProps) {
  const { link, status, byGroup } = useMessenger();
  const w = useWindows.getState();
  useEffect(() => {
    runMessenger(true); // opening the program starts it, if it wasn't running yet
  }, []);
  const signedIn = link === "in";
  const menus: Record<string, MenuItem[]> = {
    File: [
      signedIn
        ? { label: "Sign Out", onClick: signOut }
        : { label: "Sign In...", disabled: link === "signing", onClick: () => signIn() },
      { label: "My Status", disabled: !signedIn, items: signedIn ? statusItems(status) : undefined },
      "-",
      { label: "Open Received Files", onClick: () => openFolder(DOCS) },
      "-",
      { label: "Close", onClick: () => w.requestClose(win.id) },
    ],
    Contacts: [
      { label: "Add a Contact...", disabled: !signedIn, onClick: addBox },
      "-",
      {
        label: "Sort Contacts By",
        disabled: !signedIn,
        items: signedIn
          ? [
              { label: "Groups", checked: byGroup && "radio", onClick: () => updateMessenger({ byGroup: true }) },
              { label: "Status", checked: !byGroup && "radio", onClick: () => updateMessenger({ byGroup: false }) },
            ]
          : undefined,
      },
    ],
    Actions: [
      { label: "Send an Instant Message...", disabled: !signedIn, onClick: talkTo },
      { label: "Send E-mail...", onClick: () => w.open("oemsg", { page: "new" }) },
    ],
    Tools: [
      { label: "Change Display Name...", onClick: nameBox },
      { label: "Change Display Picture...", onClick: pictureBox },
      "-",
      { label: "Options...", onClick: () => void optionsBox() },
    ],
    Help: [
      { label: "Help Topics", onClick: () => w.open("helpctr", { page: "messenger" }) },
      "-",
      { label: `About ${MSN}`, onClick: aboutMessenger },
    ],
  };
  return (
    <div className="msn">
      <MenuBar menus={menus} />
      {signedIn ? <Contacts /> : <SignIn />}
    </div>
  );
}

function SignIn() {
  const { link, autoSignIn } = useMessenger();
  const userName = useSettings((s) => s.userName);
  const [as, setAs] = useState<Status>("online");
  const signing = link === "signing";
  return (
    <form
      className="msn-signin"
      onSubmit={(e) => {
        e.preventDefault();
        if (signing) signOut();
        else signIn(as);
      }}
    >
      <div className={cls("msn-hello", signing && "signing")}>
        <Icon name="msn-buddies" size={96} />
      </div>
      {signing ? (
        <p className="msn-progress">Signing in...</p>
      ) : (
        <>
          <label htmlFor="msn-email">E-mail address:</label>
          <input
            id="msn-email"
            type="text"
            readOnly
            value={`_${fold(userName).replace(/\W+/g, "_")}_xp_@hotmail.com`}
          />
          {/* Never a real field: nobody should type a password they use into a look-alike. */}
          <label htmlFor="msn-password">Password:</label>
          <input id="msn-password" type="text" readOnly tabIndex={-1} value="●●●●●●●●" />
          <label htmlFor="msn-status">Status:</label>
          <select id="msn-status" value={as} onChange={(e) => setAs(e.target.value as Status)}>
            {Object.entries(STATUSES).map(([id, name]) => (
              <option key={id} value={id}>
                {name}
              </option>
            ))}
          </select>
          <Check
            id="msn-auto"
            label="Sign me in automatically"
            checked={autoSignIn}
            onChange={(on) => updateMessenger({ autoSignIn: on })}
          />
        </>
      )}
      <button type="submit">{signing ? "Cancel" : "Sign In"}</button>
    </form>
  );
}

function Contacts() {
  const s = useMessenger();
  const me = useMe();
  const unread = useMail((m) => m.messages.filter((x) => x.folder === "inbox" && !x.read).length);
  const [editing, setEditing] = useState(false);
  const [picked, setPicked] = useState("");
  const [query, setQuery] = useState("");
  const statusOf = (c: Contact) => s.presence[c.id] ?? "offline";
  const people = contactsOf(s).sort((a, b) => fold(a.name).localeCompare(fold(b.name)));
  const online = people.filter((c) => statusOf(c) !== "offline");
  const groups: [string, Contact[], string][] = s.byGroup
    ? GROUPS.map((g): [string, Contact[], string] => {
        const all = people.filter((c) => c.group === g);
        return [g, all, `${all.filter((c) => online.includes(c)).length}/${all.length}`];
      }).filter(([, all]) => all.length)
    : [
        ["Online", online, String(online.length)],
        ["Offline", people.filter((c) => !online.includes(c)), String(people.length - online.length)],
      ];
  const toggle = (g: string) =>
    updateMessenger({
      closedGroups: s.closedGroups.includes(g) ? s.closedGroups.filter((x) => x !== g) : [...s.closedGroups, g],
    });
  const saveMessage = (text: string) => {
    updateMessenger({ message: text.trim() });
    setEditing(false);
  };
  const nameMenu = (): MenuItem[] => [
    ...statusItems(s.status),
    "-",
    { label: "Change Display Name...", onClick: nameBox },
    { label: "Change Display Picture...", onClick: pictureBox },
    { label: "Personal Settings...", onClick: () => void optionsBox() },
  ];
  return (
    <>
      <header className="msn-me">
        <button className="flat" title="Change your display picture" onClick={pictureBox}>
          <Picture value={me.picture} size={48} />
        </button>
        <div>
          <button className="flat msn-name" onClick={(e) => openMenuUnder(e, nameMenu())}>
            <b>
              <Rich text={me.name} />
            </b>
            <span>({STATUSES[s.status]})</span>
          </button>
          {editing ? (
            <input
              type="text"
              aria-label="Personal message"
              autoFocus
              defaultValue={me.message}
              maxLength={120}
              onBlur={(e) => saveMessage(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === "Enter") e.currentTarget.blur();
              }}
            />
          ) : (
            <button className="flat msn-message" onClick={() => setEditing(true)}>
              {me.message ? <Rich text={me.message} /> : "<Type a personal message>"}
            </button>
          )}
        </div>
      </header>
      <div className="msn-links">
        <button className="flat" title="E-mail Inbox" onClick={() => useWindows.getState().open("msimn")}>
          <Icon name="emo-mail" size={18} />({unread})
        </button>
        <button className="flat" title="Send an instant message" onClick={talkTo}>
          <Icon name="msn-group" size={18} />
        </button>
        <button className="flat" onClick={addBox}>
          <Icon name="msn-add" size={18} />
          Add a Contact
        </button>
      </div>
      <div className="msn-list" role="tree" aria-label="Contacts">
        {groups.map(([name, list, count]) => {
          const closed = s.closedGroups.includes(name);
          return (
            <section key={name}>
              <h3 className={cls(closed && "closed")} onClick={() => toggle(name)}>
                {name} ({count})
              </h3>
              {!closed &&
                list.map((c) => {
                  const now = statusOf(c),
                    message = now === "offline" ? "" : c.message[uiLang()][0];
                  return (
                    <div
                      key={c.id}
                      role="treeitem"
                      aria-selected={picked === c.id}
                      className={cls("msn-contact", picked === c.id && "on")}
                      title={`${c.name}\n${c.email}\n${statusName(now)}`}
                      onMouseDown={() => setPicked(c.id)}
                      onDoubleClick={() => void contact(c)}
                      onContextMenu={(e) => openMenu(e.clientX, e.clientY, contactMenu(c))}
                    >
                      <Icon name={s.blocked.includes(c.id) ? "msn-signedout" : statusIcon(now)} />
                      <span>
                        <Rich text={c.name} />
                        {s.blocked.includes(c.id)
                          ? " (Blocked)"
                          : now !== "online" && now !== "offline" && ` (${statusName(now)})`}
                        {message && (
                          <em>
                            {" - "}
                            <Rich text={message} />
                          </em>
                        )}
                      </span>
                    </div>
                  );
                })}
            </section>
          );
        })}
      </div>
      <form
        className="msn-search"
        onSubmit={(e) => {
          e.preventDefault();
          if (query.trim()) useWindows.getState().open("iexplore", { url: query });
        }}
      >
        <Icon name="msn-butterfly" size={22} />
        <input
          type="text"
          aria-label="Search the Web"
          placeholder="Search the Web"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
        />
        <button type="submit">Search</button>
      </form>
    </>
  );
}

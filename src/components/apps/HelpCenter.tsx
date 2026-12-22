import { useState } from "react";
import type { AppProps } from "../../lib/registry";
import { Icon, cls } from "../../lib/ui";
import { useWindows, type WinProps } from "../../store/windows";
import "../../styles/help-center.css";

type Open = [label: string, app: string, props?: WinProps];
interface Topic {
  id: string;
  title: string;
  steps: string[];
  links?: Open[];
}
const TOPICS: Topic[] = [
  {
    id: "basics",
    title: "Windows basics",
    steps: [
      "Click the Start button in the lower-left corner of the screen to open programs, folders and settings. The programs you use most appear in the list on the left.",
      "Drag a window by its title bar to move it, drag its borders to resize it, and double-click the title bar to fill the screen.",
      "Every open window has a button on the taskbar. Click the button to minimize the window or to bring it back. Right-click an empty part of the taskbar to cascade or tile all open windows.",
      "Right-click almost anything to see what you can do with it.",
    ],
    links: [["Open My Computer", "explorer"]],
  },
  {
    id: "files",
    title: "Working with files and folders",
    steps: [
      "Files you save go to My Documents unless you choose another folder. My Pictures and My Music are folders inside it.",
      "To rename a file, click it and press F2. To delete it, press DELETE: it moves to the Recycle Bin, where you can restore it until you empty the bin.",
      "Drag files between windows to move them. Hold CTRL or SHIFT while you click to select more than one.",
      "To find a file whose name or contents you remember, click Start, and then click Search.",
    ],
    links: [
      ["Open My Documents", "explorer", { folderId: "docs" }],
      ["Search for a file", "explorer", { folderId: "mycomputer", page: "search" }],
      ["Change folder options", "folderopts"],
    ],
  },
  {
    id: "customize",
    title: "Customizing your computer",
    steps: [
      "Right-click the desktop and click Properties to change the background, the screen saver and the colors.",
      "To use your own picture as the background, click Browse on the Desktop tab. You can also right-click any picture and click Set as Desktop Background.",
      "To arrange the icons on the desktop, right-click the desktop and point to Arrange Icons By.",
    ],
    links: [
      ["Change the desktop background", "display", { page: "Desktop" }],
      ["Choose a screen saver", "display", { page: "Screen Saver" }],
    ],
  },
  {
    id: "media",
    title: "Music, games, and photos",
    steps: [
      "Windows Media Player plays every song in the folder of the one you open. Double-click a song in My Music to start.",
      "My Pictures shows your pictures as thumbnails. Click View as a slide show to see them full screen.",
      "In Minesweeper, right-click a square to flag it, and click a number with both buttons to open the squares around it.",
    ],
    links: [
      ["Open My Music", "explorer", { folderId: "music" }],
      ["Open My Pictures", "explorer", { folderId: "pics" }],
      ["Play Solitaire", "sol"],
    ],
  },
  {
    id: "mail",
    title: "Sending e-mail",
    steps: [
      "Outlook Express keeps your messages in folders on this computer. Click Create Mail to write one, or select a message and click Reply or Forward.",
      "There is no mail server here, so nothing arrives from outside. Send opens the message in the e-mail program of the computer you are really using, and keeps a copy in Sent Items.",
      "Messages you close without sending can be kept in Drafts. Double-click one to go on writing.",
      "Double-click a contact to write to that person.",
    ],
    links: [["Open Outlook Express", "msimn"]],
  },
  {
    id: "messenger",
    title: "Chatting with MSN Messenger",
    steps: [
      "Messenger signs in by itself when you log on to Windows. Its icon is near the clock: double-click it to see who is online, or click it to change your status or to sign out.",
      "Double-click a contact to start a conversation. They answer in the language you write in, English or Turkish.",
      "Use the buttons above the message box to change your font, add emoticons, send a wink or give someone a nudge. Click Games to play Tic-Tac-Toe.",
      "Your contacts are made up and live inside this computer. There is no server, and nothing you write is sent anywhere, so nobody ever needs your real password.",
      "To choose what happens when Windows starts, and which alerts and sounds you get, click Options on the Tools menu.",
    ],
    links: [["Open MSN Messenger", "msnmsgr"]],
  },
  {
    id: "solitaire",
    title: "Playing Solitaire",
    steps: [
      "Build the four foundations at the upper right up by suit, from ace to king. You win when all fifty-two cards are there.",
      "On the seven columns, stack cards downward in alternating colors. Only a king can fill an empty column.",
      "Click the deck to turn over cards. Double-click a card to send it to a foundation, or right-click the table to send every card that fits.",
      "To draw three cards at a time, or to play by Vegas rules, click Options on the Game menu.",
    ],
    links: [["Play Solitaire", "sol"]],
  },
  {
    id: "accounts",
    title: "User accounts and logging on",
    steps: [
      "To change the name or the picture on the Welcome screen, open User Accounts in Control Panel.",
      "Log Off closes your programs. Switch User leaves them running, so you can continue where you left off.",
      "Stand By keeps everything in memory. In the Turn off computer box, hold SHIFT to choose Hibernate instead.",
    ],
    links: [["Open User Accounts", "nusrmgr"]],
  },
  {
    id: "accessibility",
    title: "Accessibility",
    steps: [
      "High Contrast shows windows in white on black, for easier reading.",
      "ToggleKeys plays a tone when you press CAPS LOCK, NUM LOCK or SCROLL LOCK.",
    ],
    links: [["Open Accessibility Options", "access"]],
  },
  {
    id: "security",
    title: "Security and updates",
    steps: [
      "Security Center shows whether a firewall, Automatic Updates and virus protection are watching over your computer.",
      "Open only files and links you trust, and keep a copy of important documents somewhere else.",
      "Everything you save on this computer is kept by your Web browser. Clearing the browser's site data erases it.",
    ],
    links: [["Open Security Center", "wscui"]],
  },
  {
    id: "performance",
    title: "Performance and maintenance",
    steps: [
      "Press CTRL+SHIFT+ESC, or right-click the taskbar and click Task Manager, to see running programs and to end one that has stopped responding.",
      "System Properties lists the processor, the memory and the devices in your computer.",
      "If the disk is nearly full, delete large pictures first and then empty the Recycle Bin.",
    ],
    links: [
      ["Open Task Manager", "taskmgr"],
      ["View system information", "sysdm"],
    ],
  },
];
const TASKS: Open[] = [
  ["Change the desktop background", "display", { page: "Desktop" }],
  ["Keep your computer up-to-date", "sysdm", { page: "Automatic Updates" }],
  ["Find a file or folder", "explorer", { folderId: "mycomputer", page: "search" }],
  ["Set the date and time", "timedate"],
  ["Use Task Manager to end a program", "taskmgr"],
];
const TIPS = [
  "You can press ALT+F4 to close the active window.",
  "You can restore everything in the Recycle Bin at once.",
  "Double-clicking a window's icon in the title bar closes it.",
];

export default function HelpCenter({ win }: AppProps) {
  const [trail, setTrail] = useState([win.props.page ?? "home"]);
  const [openedAt, setOpenedAt] = useState(win.props.openedAt);
  // Asked for another topic while already open.
  if (openedAt !== win.props.openedAt) {
    setOpenedAt(win.props.openedAt);
    if (win.props.page) setTrail([...trail, win.props.page]);
  }
  const [query, setQuery] = useState("");
  const [results, setResults] = useState<Topic[]>([]);
  const [tip] = useState(() => TIPS[Math.floor(Math.random() * TIPS.length)]);
  const page = trail.at(-1)!,
    topic = TOPICS.find((t) => t.id === page);
  const go = (id: string) => id !== page && setTrail([...trail, id]);
  const launch = ([label, app, props]: Open) => (
    <li key={label}>
      <button className="help-link flat" onClick={() => useWindows.getState().open(app, props)}>
        <Icon name="go" />
        {label}
      </button>
    </li>
  );
  const topicLink = (t: Topic) => (
    <li key={t.id}>
      <button className="help-link flat" onClick={() => go(t.id)}>
        {t.title}
      </button>
    </li>
  );
  return (
    <div className="help-center">
      <div className="toolbar">
        <button className="tb" disabled={trail.length < 2} onClick={() => setTrail(trail.slice(0, -1))}>
          <Icon name="back" size={24} />
          Back
        </button>
        <button className="tb" disabled={page === "home"} onClick={() => go("home")}>
          <Icon name="home" size={24} />
          Home
        </button>
      </div>
      <header>
        <form
          onSubmit={(e) => {
            e.preventDefault();
            const words = query.toLowerCase().split(/\s+/).filter(Boolean);
            if (!words.length) return;
            const text = (t: Topic) => [t.title, ...t.steps].join(" ").toLowerCase();
            setResults(TOPICS.filter((t) => words.every((w) => text(t).includes(w))));
            go("search");
          }}
        >
          <label htmlFor="help-search">Search</label>
          <input id="help-search" type="text" value={query} onChange={(e) => setQuery(e.target.value)} />
          <button type="submit" className="flat" aria-label="Search">
            <Icon name="go" size={20} />
          </button>
        </form>
        <h1>
          <Icon name="help" size={32} />
          Help and Support Center
        </h1>
      </header>
      <div className={cls("help-main", page === "home" && "home")}>
        {page === "home" ? (
          <>
            <section>
              <h2>Pick a Help topic</h2>
              <ul>{TOPICS.map(topicLink)}</ul>
            </section>
            <section>
              <h2>Pick a task</h2>
              <ul>{TASKS.map(launch)}</ul>
              <h2>Did you know?</h2>
              <p>{tip}</p>
            </section>
          </>
        ) : (
          <>
            <nav>
              <h2>{page === "search" ? "Search Results" : "Help topics"}</h2>
              <ul>{(page === "search" ? results : TOPICS).map(topicLink)}</ul>
              {page === "search" && !results.length && <p>No topics found for your search.</p>}
            </nav>
            <article>
              {topic ? (
                <>
                  <h1>{topic.title}</h1>
                  <ul className="help-steps">
                    {topic.steps.map((s) => (
                      <li key={s}>{s}</li>
                    ))}
                  </ul>
                  {topic.links && <ul>{topic.links.map(launch)}</ul>}
                </>
              ) : (
                <p>Pick a topic on the left to read it here.</p>
              )}
            </article>
          </>
        )}
      </div>
    </div>
  );
}

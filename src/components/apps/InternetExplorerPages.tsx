import { useState } from "react";
import { systemTime } from "../../lib/clock";
import { Icon } from "../../lib/ui";

// Pages known to allow being shown in a frame.
export const LINKS: [string, string][] = [
  ["Google", "https://www.google.com/webhp?igu=1"],
  ["Wikipedia - Windows XP", "https://en.wikipedia.org/wiki/Windows_XP"],
  ["Wikipedia - Internet Explorer 7", "https://en.wikipedia.org/wiki/Internet_Explorer_7"],
  ["Example Domain", "https://example.com/"],
];

/** The page a new window opens with, laid out in tables like everything on the Web back then. */
export function HomePage({ go }: { go: (url: string) => void }) {
  const link = (label: string, href: string) => (
    <a
      href={href}
      onClick={(e) => {
        e.preventDefault();
        go(href);
      }}
    >
      {label}
    </a>
  );
  return (
    <div className="ie-start">
      <table>
        <tbody>
          <tr className="ie-start-top">
            <td colSpan={2}>
              <Icon name="globe" size={32} />
              <b>Welcome to Internet Explorer</b>
              <span>{systemTime().toLocaleDateString("en-US", { dateStyle: "full" })}</span>
            </td>
          </tr>
          <tr className="ie-start-search">
            <td colSpan={2}>
              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  const q = String(new FormData(e.currentTarget).get("q"));
                  if (q.trim()) go(q);
                }}
              >
                <b>Search the Web:</b>
                <input type="text" name="q" aria-label="Search the Web" />
                <button type="submit">Go</button>
              </form>
            </td>
          </tr>
          <tr>
            <td className="ie-start-links">
              <h2>Links</h2>
              <ul>
                {LINKS.map(([label, href]) => (
                  <li key={href}>{link(label, href)}</li>
                ))}
              </ul>
            </td>
            <td>
              <h2>Get started</h2>
              <p>
                <b>Browse with tabs.</b> Open several Web pages in one window. Click the small empty tab next to the
                last one, and then type an address.
              </p>
              <p>
                <b>Search from the toolbar.</b> Type a word in the box in the upper-right corner and press ENTER.
              </p>
              <p>
                <b>See more at once.</b> Use the magnifying glass in the lower-right corner to make a page larger or
                smaller.
              </p>
              <p>
                <b>Keep your place.</b> The star on the left opens your Favorites.
              </p>
            </td>
          </tr>
        </tbody>
      </table>
    </div>
  );
}

export function NewTabPage() {
  return (
    <div className="ie-doc">
      <h1>What do you want to do with tabs?</h1>
      <ul className="ie-tips">
        <li>To open a new tab, click the empty tab to the right of the last tab.</li>
        <li>To close a tab, click the Close button on the tab.</li>
        <li>To see the website you came from, use the Back button.</li>
      </ul>
    </div>
  );
}

export function ErrorPage({ url, retry }: { url: string; retry: () => void }) {
  const [more, setMore] = useState(false);
  return (
    <div className="ie-doc ie-error">
      <h1>
        <Icon name="info" size={32} />
        Internet Explorer cannot display the webpage
      </h1>
      <h2>Most likely causes:</h2>
      <ul>
        <li>You are not connected to the Internet.</li>
        <li>The website is encountering problems.</li>
        <li>There might be a typing error in the address.</li>
      </ul>
      <h2>What you can try:</h2>
      <ul className="ie-try">
        <li>
          <button className="flat" onClick={retry}>
            Diagnose Connection Problems
          </button>
        </li>
        <li>
          <button className="flat" onClick={() => setMore(!more)}>
            More information
          </button>
        </li>
      </ul>
      {more && (
        <p>
          Some websites do not allow their pages to be displayed inside another program. You can{" "}
          <button className="flat" onClick={() => window.open(url, "_blank", "noopener")}>
            open this page in another browser
          </button>
          .
        </p>
      )}
    </div>
  );
}

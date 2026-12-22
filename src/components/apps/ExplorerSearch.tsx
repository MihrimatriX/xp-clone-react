import { useState } from "react";
import { DESKTOP, DOCS, ROOT, useFs, type FsNode } from "../../store/fs";
import { findFiles } from "../../lib/search";
import { Icon } from "../../lib/ui";

const LOOK_IN: [label: string, id: string][] = [
  ["Local Hard Drives (C:)", ROOT],
  ["My Documents", DOCS],
  ["Desktop", DESKTOP],
];

/** The Search Companion, with its animated character turned off. */
export function SearchPane({
  from,
  onResults,
  close,
}: {
  from: string;
  onResults: (found: FsNode[]) => void;
  close: () => void;
}) {
  const [name, setName] = useState(""),
    [text, setText] = useState(""),
    [where, setWhere] = useState(LOOK_IN.some(([, id]) => id === from) ? from : ROOT);
  const [found, setFound] = useState<number | null>(null);
  return (
    <form
      className="search-pane"
      onSubmit={(e) => {
        e.preventDefault();
        const hits = findFiles(useFs.getState().nodes, where, name, text);
        setFound(hits.length);
        onResults(hits);
      }}
    >
      <header>
        <span>Search Companion</span>
        <button type="button" className="pane-close flat" aria-label="Close Search" onClick={close} />
      </header>
      <div className="search-card">
        {found === null ? (
          <>
            <p>
              <b>Search by any or all of the criteria below.</b>
            </p>
            <label>
              All or part of the file name:
              <input type="text" autoFocus value={name} onChange={(e) => setName(e.target.value)} />
            </label>
            <label>
              A word or phrase in the file:
              <input type="text" value={text} onChange={(e) => setText(e.target.value)} />
            </label>
            <label>
              Look in:
              <select value={where} onChange={(e) => setWhere(e.target.value)}>
                {LOOK_IN.map(([label, id]) => (
                  <option key={id} value={id}>
                    {label}
                  </option>
                ))}
              </select>
            </label>
            <div className="search-buttons">
              <button type="submit">Search</button>
            </div>
          </>
        ) : (
          <>
            <p>
              <b>{found ? `${found} file${found > 1 ? "s" : ""} found.` : "There were no results to display."}</b>
            </p>
            <p>{found ? "Did you find what you wanted?" : "Would you like to change the search?"}</p>
            {found > 0 && (
              <button type="button" className="search-link flat" onClick={close}>
                <Icon name="go" />
                Yes, finished searching
              </button>
            )}
            <button type="button" className="search-link flat" onClick={() => setFound(null)}>
              <Icon name="go" />
              {found ? "No, refine this search" : "Change the file name or keywords"}
            </button>
          </>
        )}
      </div>
    </form>
  );
}

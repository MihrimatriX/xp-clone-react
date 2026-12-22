import { useState } from "react";
import type { AppProps } from "../../lib/registry";
import { Icon } from "../../lib/ui";
import { useSettings } from "../../store/settings";
import { Check, PropertySheet } from "./PropertySheet";

const DEFAULTS = { commonTasks: true, newWindow: false, hideExt: true, shownFolders: [] as string[] };

export default function FolderOptions({ win }: AppProps) {
  const { commonTasks, newWindow, hideExt, shownFolders, update } = useSettings();
  const saved = { commonTasks, newWindow, hideExt, shownFolders };
  const [draft, setDraft] = useState(saved);
  const set = (p: Partial<typeof draft>) => setDraft({ ...draft, ...p });
  return (
    <PropertySheet
      win={win}
      dirty={JSON.stringify(draft) !== JSON.stringify(saved)}
      apply={() => update(draft)}
      tabs={{
        General: (
          <>
            <fieldset className="option-group">
              <legend>Tasks</legend>
              <Icon name="folders" size={32} />
              <div>
                <Check
                  radio
                  id="fo-tasks"
                  label="Show common tasks in folders"
                  checked={draft.commonTasks}
                  onChange={() => set({ commonTasks: true })}
                />
                <Check
                  radio
                  id="fo-classic"
                  label="Use Windows classic folders"
                  checked={!draft.commonTasks}
                  onChange={() => set({ commonTasks: false })}
                />
              </div>
            </fieldset>
            <fieldset className="option-group">
              <legend>Browse folders</legend>
              <Icon name="folder" size={32} />
              <div>
                <Check
                  radio
                  id="fo-same"
                  label="Open each folder in the same window"
                  checked={!draft.newWindow}
                  onChange={() => set({ newWindow: false })}
                />
                <Check
                  radio
                  id="fo-own"
                  label="Open each folder in its own window"
                  checked={draft.newWindow}
                  onChange={() => set({ newWindow: true })}
                />
              </div>
            </fieldset>
            <div className="sheet-actions">
              <button type="button" onClick={() => set({ ...DEFAULTS, hideExt: draft.hideExt })}>
                Restore Defaults
              </button>
            </div>
          </>
        ),
        View: (
          <>
            <label>Advanced settings:</label>
            <div className="list-box settings-list">
              <p>
                <Icon name="folder" /> Files and Folders
              </p>
              <Check
                id="fo-system"
                label="Display the contents of system folders"
                checked={draft.shownFolders.length > 0}
                onChange={(on) => set({ shownFolders: on ? ["c", "win", "sys32", "prog"] : [] })}
              />
              <Check
                id="fo-ext"
                label="Hide extensions for known file types"
                checked={draft.hideExt}
                onChange={(on) => set({ hideExt: on })}
              />
            </div>
            <div className="sheet-actions">
              <button type="button" onClick={() => setDraft(DEFAULTS)}>
                Restore Defaults
              </button>
            </div>
          </>
        ),
      }}
    />
  );
}

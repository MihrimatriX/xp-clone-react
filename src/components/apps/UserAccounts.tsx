import { useState } from "react";
import { Icon, cls } from "../../lib/ui";
import { useSettings } from "../../store/settings";
import { useWindows } from "../../store/windows";
import "../../styles/control-panel.css";

export const USER_ICONS = "user ball duck chess beach guitar cat flower frog fish snow"
  .split(" ")
  .map((n, i) => (i ? `user-${n}` : n));
type Page = "home" | "account" | "name" | "picture";

export default function UserAccounts() {
  const { userName, userIcon, update } = useSettings();
  const [trail, setTrail] = useState<Page[]>(["home"]);
  const [name, setName] = useState(userName);
  const [picture, setPicture] = useState(userIcon);
  const page = trail.at(-1)!;
  const go = (p: Page) => {
    setName(userName);
    setPicture(userIcon);
    setTrail([...trail, p]);
  };
  const back = () => setTrail(trail.slice(0, -1));
  const task = (label: string, onClick: () => void) => (
    <li>
      <button className="flat" onClick={onClick}>
        <Icon name="go" />
        {label}
      </button>
    </li>
  );
  const account = (
    <div className="account">
      <Icon name={userIcon} size={48} />
      <span>
        <b>{userName}</b>
        <br />
        Computer administrator
      </span>
    </div>
  );
  return (
    <div className="user-accounts">
      <div className="toolbar">
        <button className="tb" disabled={trail.length < 2} onClick={back}>
          <Icon name="back" size={24} />
          Back
        </button>
        <button className="tb" disabled={trail.length < 2} onClick={() => setTrail(["home"])}>
          <Icon name="home" size={24} />
          Home
        </button>
      </div>
      <div className="ua-main">
        <aside>
          <h2>Learn About</h2>
          <button className="task-link" onClick={() => useWindows.getState().open("helpctr", { page: "accounts" })}>
            <Icon name="help" />
            User accounts
          </button>
          <button className="task-link" onClick={() => useWindows.getState().open("helpctr", { page: "accounts" })}>
            <Icon name="help" />
            Switching users
          </button>
        </aside>
        <article>
          {page === "home" && (
            <>
              <div className="cp-heading">
                <Icon name="users" size={48} />
                <span>User Accounts</span>
              </div>
              <h1>Pick a task...</h1>
              <ul className="cp-tasks">{task("Change an account", () => go("account"))}</ul>
              <h1>or pick an account to change</h1>
              <button className="flat account-link" onClick={() => go("account")}>
                {account}
              </button>
            </>
          )}
          {page === "account" && (
            <>
              <h1>What do you want to change about your account?</h1>
              <div className="account-row">
                <ul className="cp-tasks">
                  {task("Change my name", () => go("name"))}
                  {task("Change my picture", () => go("picture"))}
                </ul>
                {account}
              </div>
            </>
          )}
          {page === "name" && (
            <form
              onSubmit={(e) => {
                e.preventDefault();
                if (!name.trim()) return;
                update({ userName: name.trim() });
                back();
              }}
            >
              <h1>Provide a new name for your account</h1>
              <label htmlFor="ua-name">Type a new name for {userName}:</label>
              <input
                id="ua-name"
                type="text"
                maxLength={20}
                autoFocus
                value={name}
                onChange={(e) => setName(e.target.value)}
              />
              <p>This name will appear on the Welcome screen and on the Start menu.</p>
              <div className="sheet-buttons">
                <button type="submit" disabled={!name.trim() || name.trim() === userName}>
                  Change Name
                </button>
                <button type="button" onClick={back}>
                  Cancel
                </button>
              </div>
            </form>
          )}
          {page === "picture" && (
            <>
              <h1>Pick a new picture for your account</h1>
              <p>The picture you choose will appear on the Welcome screen.</p>
              <div className="picture-row">
                {account}
                <div className="list-box pictures">
                  {USER_ICONS.map((icon) => (
                    <button
                      key={icon}
                      aria-label={icon}
                      aria-pressed={picture === icon}
                      className={cls("flat", picture === icon && "on")}
                      onClick={() => setPicture(icon)}
                    >
                      <Icon name={icon} size={48} />
                    </button>
                  ))}
                </div>
              </div>
              <div className="sheet-buttons">
                <button
                  disabled={picture === userIcon}
                  onClick={() => {
                    update({ userIcon: picture });
                    back();
                  }}
                >
                  Change Picture
                </button>
                <button onClick={back}>Cancel</button>
              </div>
            </>
          )}
        </article>
      </div>
    </div>
  );
}

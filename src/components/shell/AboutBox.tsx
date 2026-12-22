import { useSettings } from "../../store/settings";
import { ramKb } from "../../lib/machine";
import { Icon } from "../../lib/ui";
import { customBox } from "./MessageBox";
import { Logo } from "./Session";

const AUTHORS: Record<string, string> = {
  Minesweeper: "by Robert Donner and Curt Johnson",
  Solitaire: "by Wes Cherry",
};

/** The "About" window every XP accessory shares: the logo banner, the version and who Windows is licensed to. */
export function aboutBox(name: string, icon: string) {
  const user = useSettings.getState().userName;
  return customBox({
    title: `About ${name}`,
    className: "about-box",
    body: (
      <>
        <div className="about-banner">
          <Logo edition="Professional" />
        </div>
        <div className="about-text">
          <Icon name={icon} size={32} />
          <div>
            <p>
              Microsoft &reg; {name}
              <br />
              Version 5.1 (Build 2600.xpsp.080413-2111 : Service Pack 3)
              <br />
              Copyright &copy; 1981-2001 Microsoft Corporation
              {AUTHORS[name] && (
                <>
                  <br />
                  {AUTHORS[name]}
                </>
              )}
            </p>
            <p>
              This product is licensed under the terms of the <u>End-User License Agreement</u> to:
              <br />
              {user}
            </p>
            <hr />
            <p className="about-memory">
              <span>Physical memory available to Windows:</span>
              <span>{ramKb().toLocaleString("en-US")} KB</span>
            </p>
          </div>
        </div>
      </>
    ),
  });
}

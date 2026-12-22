import { useState } from "react";
import type { AppProps } from "../../lib/registry";
import { useSettings } from "../../store/settings";
import { Check, PropertySheet } from "./PropertySheet";

export default function AccessibilityOptions({ win }: AppProps) {
  const { highContrast, toggleKeys, update } = useSettings();
  const [contrast, setContrast] = useState(highContrast),
    [toggles, setToggles] = useState(toggleKeys);
  return (
    <PropertySheet
      win={win}
      dirty={contrast !== highContrast || toggles !== toggleKeys}
      apply={() => update({ highContrast: contrast, toggleKeys: toggles })}
      tabs={{
        Keyboard: (
          <fieldset>
            <legend>ToggleKeys</legend>
            <p>Use ToggleKeys if you want to hear tones when pressing CAPS LOCK, NUM LOCK, and SCROLL LOCK.</p>
            <Check id="acc-toggle" label="Use ToggleKeys" checked={toggles} onChange={setToggles} />
          </fieldset>
        ),
        Display: (
          <fieldset>
            <legend>High Contrast</legend>
            <p>Use this option if you want Windows to use colors and fonts designed for easy reading.</p>
            <Check id="acc-contrast" label="Use High Contrast" checked={contrast} onChange={setContrast} />
          </fieldset>
        ),
      }}
    />
  );
}

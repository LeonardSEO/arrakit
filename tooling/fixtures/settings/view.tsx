import { useState } from "react";
import { readPreference, savePreference } from "./owner";

type Settings =
  | { kind: "unavailable" }
  | {
      kind: "ready";
      saved: boolean;
      draft: boolean;
      notice: "none" | "saved" | "discarded" | "failed";
    };

function load(): Settings {
  const saved = readPreference();
  return saved === "unavailable"
    ? { kind: "unavailable" }
    : { kind: "ready", saved, draft: saved, notice: "none" };
}

export default function SettingsView() {
  const [settings, setSettings] = useState(load);

  if (settings.kind === "unavailable") {
    return (
      <section>
        <h1>Settings</h1>
        <p role="alert">Could not load settings.</p>
        <button type="button" onClick={() => setSettings(load())}>
          Try again
        </button>
      </section>
    );
  }

  const { saved, draft, notice } = settings;
  const unchanged = draft === saved;

  return (
    <section>
      <h1>Settings</h1>
      <form
        onSubmit={(event) => {
          event.preventDefault();
          if (unchanged) return;
          const result = savePreference(draft);
          setSettings({ ...settings, saved: result === "saved" ? draft : saved, notice: result });
        }}
      >
        <label>
          <input
            type="checkbox"
            checked={draft}
            onChange={(event) =>
              setSettings({ ...settings, draft: event.currentTarget.checked, notice: "none" })
            }
          />
          Use compact layout
        </label>
        <div>
          <button type="submit" disabled={unchanged}>
            Save
          </button>
          <button
            type="button"
            disabled={unchanged}
            onClick={() => setSettings({ ...settings, draft: saved, notice: "discarded" })}
          >
            Cancel
          </button>
        </div>
        {notice === "failed" && <p role="alert">Could not save settings. Try again.</p>}
        <p role="status">
          {notice === "saved" && "Settings saved."}
          {notice === "discarded" && "Changes discarded."}
        </p>
      </form>
    </section>
  );
}

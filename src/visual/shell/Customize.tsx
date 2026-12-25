"use client";
import { Copy, Keyboard, LayoutDashboard, Undo2, Upload, X } from "lucide-react";
import { useRouter } from "next/navigation";
import { useEffect, useRef, useState, type CSSProperties } from "react";
import { Button, IconButton } from "@/visual/components/controls";
import { ColorSets, LookControl } from "@/visual/components/LookControls";
import { currentLibrary, DEFAULT_LIBRARY, updateLibrary, type Library } from "@/visual/lib/library";
import { copyText } from "@/visual/lib/output";
import { DEFAULT_PREFS, flowOf, FONTS, LOOKS, prefs as prefsStore, savePrefs, setLook, type LookName, type Prefs } from "@/visual/lib/prefs";
import { useStore } from "@/visual/lib/useStore";
import { Workspaces } from "@/visual/home/Workspaces";
import { readBackup, writeBackup } from "@/visual/lib/backup";
import { arranging, customizeOpen, shortcutsOpen, toast } from "@/visual/lib/ui";
import { DataSettings } from "./DataSettings";

const Looks = ({ current }: { current: Prefs["look"] }) => (
  <div className="looks" role="group" aria-label="Looks">
    {(Object.keys(LOOKS) as LookName[]).map((name) => {
      const { set } = LOOKS[name];
      const [paper, ink] = set.theme === "dark" ? ["#081413", "#eef6f3"] : set.tone === "warm" ? ["#fbf6ec", "#241f17"] : ["#ffffff", "#08211f"];
      const style = {
        background: paper,
        color: ink,
        fontFamily: FONTS[set.font as keyof typeof FONTS],
        "--sample": `linear-gradient(115deg, ${flowOf(set.accent as Prefs["accent"]).join(", ")})`,
        "--corner": `${set.radius}px`,
      };
      return (
        <button key={name} type="button" aria-pressed={current === name} onClick={() => setLook(name)}>
          <i style={style as CSSProperties}>Aa</i>
          <span>{LOOKS[name].name}</span>
        </button>
      );
    })}
  </div>
);

interface Settings {
  prefs: Prefs;
  library: Library;
}
const current = (): Settings => ({ prefs: prefsStore.get(), library: currentLibrary() });
const replace = (next: Settings) => {
  savePrefs(next.prefs);
  updateLibrary(() => next.library);
};

function LoadSettings({ onDone }: { onDone: () => void }) {
  const [error, setError] = useState("");
  return (
    <form
      className="field"
      onSubmit={(event) => {
        event.preventDefault();
        try {
          const given = readBackup(String(new FormData(event.currentTarget).get("settings")));
          if (!given.prefs && !given.library) throw new Error("No settings");
          const old = current();
          replace({ prefs: given.prefs ?? old.prefs, library: given.library ?? old.library });
          toast("Settings loaded", () => replace(old));
          onDone();
        } catch {
          setError("These are not TotumForge settings. Paste the whole text from “Copy settings as JSON”.");
        }
      }}
    >
      <label className="field-label" htmlFor="settings-json">
        Paste settings JSON
      </label>
      <textarea className="input settings-json" id="settings-json" name="settings" required autoFocus />
      <p className="caption danger" role="alert">
        {error}
      </p>
      <Button type="submit" variant="primary">
        Load
      </Button>
    </form>
  );
}

function CustomizePanel() {
  const prefs = useStore(prefsStore, DEFAULT_PREFS);
  const router = useRouter();
  const [loading, setLoading] = useState(false);
  const closeButton = useRef<HTMLDivElement>(null);
  useEffect(() => {
    closeButton.current?.querySelector("button")?.focus({ preventScroll: true });
    return () => document.getElementById("customize-button")?.focus({ preventScroll: true });
  }, []);
  return (
    <aside className="customize" id="customize" aria-label="Customize">
      <header>
        <h2>Customize</h2>
        <div ref={closeButton}>
          <IconButton icon={X} label="Close" onClick={() => customizeOpen.set(false)} />
        </div>
      </header>
      <div className="group">
        <Looks current={prefs.look} />
      </div>
      <div className="group">
        <div className="field">
          <div className="field-label">Home page</div>
          <Button
            icon={LayoutDashboard}
            onClick={() => {
              customizeOpen.set(false);
              arranging.set(true);
              router.push("/");
            }}
          >
            Arrange the page
          </Button>
        </div>
        <div className="field">
          <div className="field-label">Workspaces</div>
          <Workspaces home={prefs.home} />
        </div>
      </div>
      <div className="group">
        <ColorSets accent={prefs.accent} />
        <LookControl name="theme" prefs={prefs} />
        <LookControl name="tone" prefs={prefs} />
        <LookControl name="categoryColors" prefs={prefs} />
      </div>
      <div className="group">
        <LookControl name="font" prefs={prefs} />
        <LookControl name="codeFont" prefs={prefs} />
        <LookControl name="size" prefs={prefs} />
        <LookControl name="density" prefs={prefs} />
        <LookControl name="radius" prefs={prefs} />
      </div>
      <div className="group">
        <LookControl name="options" prefs={prefs} />
        {prefs.options !== "top" && <LookControl name="optionsWidth" prefs={prefs} />}
        <LookControl name="motion" prefs={prefs} />
      </div>
      <div className="group">
        <Button icon={Keyboard} onClick={() => shortcutsOpen.set(true)}>
          Keyboard shortcuts
        </Button>
        <Button icon={Copy} onClick={() => copyText(writeBackup(current()), "Settings copied")}>
          Copy settings as JSON
        </Button>
        {loading ? (
          <LoadSettings onDone={() => setLoading(false)} />
        ) : (
          <Button icon={Upload} onClick={() => setLoading(true)}>
            Load settings
          </Button>
        )}
        <DataSettings />
        <Button
          variant="ghost"
          icon={Undo2}
          onClick={() => {
            const old = current();
            replace({ prefs: DEFAULT_PREFS, library: DEFAULT_LIBRARY });
            toast("Everything is back to defaults", () => replace(old));
          }}
        >
          Reset everything
        </Button>
      </div>
    </aside>
  );
}

export const Customize = () => (useStore(customizeOpen) ? <CustomizePanel /> : null);

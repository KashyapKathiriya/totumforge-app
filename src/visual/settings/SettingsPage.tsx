"use client";
import { Switch } from "@/visual/components/ui/switch";
import { Textarea } from "@/visual/components/ui/textarea";
import {
  ChevronRight,
  Copy,
  Database,
  Gauge,
  Keyboard,
  LayoutDashboard,
  LayoutTemplate,
  Palette,
  PanelRight,
  Sparkles,
  Trash2,
  Undo2,
  Upload,
  Zap,
} from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useState, type CSSProperties, type ReactNode } from "react";
import { Button } from "@/visual/components/controls";
import { ColorSets, LookControl } from "@/visual/components/LookControls";
import { Workspaces } from "@/visual/home/Workspaces";
import { readBackup, writeBackup } from "@/visual/lib/backup";
import { useEarlyInput } from "@/visual/lib/earlyInput";
import { eraseEverything } from "@/visual/lib/erase";
import { history } from "@/visual/lib/history";
import { currentLibrary, DEFAULT_LIBRARY, updateLibrary, type Library } from "@/visual/lib/library";
import { connections, removeConnection } from "@/visual/lib/model";
import { copyText } from "@/visual/lib/output";
import {
  DEFAULT_PREFS,
  flowOf,
  FONTS,
  LAYOUTS,
  LOOKS,
  prefs as prefsStore,
  savePrefs,
  setLayout,
  setLook,
  togglePower,
  type LayoutName,
  type LookName,
  type Prefs,
} from "@/visual/lib/prefs";
import { arranging, shortcutsOpen, toast } from "@/visual/lib/ui";
import { useStore } from "@/visual/lib/useStore";
import { DataSettings } from "@/visual/shell/DataSettings";
import { Dialog } from "@/visual/shell/Dialog";

const Looks = ({ current }: { current: Prefs["look"] }) => (
  <div className="looks" role="group" aria-label="Looks">
    {(Object.keys(LOOKS) as LookName[]).map((name) => {
      const { set } = LOOKS[name];
      const [paper, ink] = set.theme === "dark" ? ["#0e0f12", "#f1f2f4"] : set.tone === "warm" ? ["#fbf6ec", "#241f17"] : ["#ffffff", "#08211f"];
      const style = {
        // Glass is shown as what it is: a pale sheet over color.
        background: set.surface === "glass" ? `linear-gradient(135deg, #9cc4ff, ${paper} 45%, #c9b6ff)` : paper,
        color: ink,
        fontFamily: FONTS[set.font as keyof typeof FONTS],
        "--sample": `linear-gradient(115deg, ${flowOf(set.accent as Prefs["accent"], set.theme === "dark").join(", ")})`,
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

/** Each layout drawn as a small plan of where things sit. */
const Layouts = ({ current }: { current: LayoutName }) => (
  <div className="layouts" role="group" aria-label="Layouts">
    {(Object.keys(LAYOUTS) as LayoutName[]).map((name) => (
      <button key={name} type="button" aria-pressed={current === name} onClick={() => setLayout(name)}>
        <i className="layout-plan" data-plan={name} aria-hidden>
          <b />
          <s />
          <u />
          <em />
        </i>
        <span>
          <b>{LAYOUTS[name].name}</b>
          <span className="caption">{LAYOUTS[name].line}</span>
        </span>
      </button>
    ))}
  </div>
);

const MODES = [
  { power: false, name: "Simple", icon: Gauge, line: "The settings most people need, and nothing in the way." },
  {
    power: true,
    name: "Power",
    icon: Zap,
    line: "Fonts, sizes and corners, presets, shared settings, pipelines, custom tools and arranging the home page.",
  },
];
const Modes = ({ power }: { power: boolean }) => (
  <div className="modes" role="group" aria-label="Modes">
    {MODES.map((mode) => (
      <button key={mode.name} type="button" aria-pressed={power === mode.power} onClick={() => power !== mode.power && togglePower()}>
        <mode.icon aria-hidden />
        <span>
          <b>{mode.name}</b>
          <span className="caption">{mode.line}</span>
        </span>
      </button>
    ))}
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
      <Textarea className="input settings-json" id="settings-json" name="settings" required autoFocus />
      <p className="caption danger" role="alert">
        {error}
      </p>
      <Button type="submit" variant="default">
        Load
      </Button>
    </form>
  );
}

const SECTIONS: { id: string; name: string; icon: typeof Zap; power?: true }[] = [
  { id: "mode", name: "Mode", icon: Zap },
  { id: "layout", name: "Layout", icon: LayoutTemplate },
  { id: "look", name: "Appearance", icon: Palette },
  { id: "home", name: "Home page", icon: LayoutDashboard, power: true },
  { id: "tools", name: "Tool pages", icon: PanelRight, power: true },
  { id: "data", name: "History and data", icon: Database },
  { id: "ai", name: "AI connections", icon: Sparkles },
  { id: "keys", name: "Shortcuts", icon: Keyboard },
];
const Group = ({ id, children }: { id: string; children: ReactNode }) => {
  const section = SECTIONS.find((each) => each.id === id)!;
  return (
    <section className={section.power ? "settings-group power-only" : "settings-group"} id={id} aria-labelledby={`${id}-title`}>
      <h2 id={`${id}-title`}>{section.name}</h2>
      {children}
    </section>
  );
};

function HistorySwitch() {
  const saved = useStore(history.store, null);
  useEffect(() => history.start(), []);
  return (
    <div className="field">
      <label className="switch">
        Keep history
        <Switch checked={saved?.enabled ?? true} onCheckedChange={(checked) => history.update((all) => ({ ...all, enabled: checked }))} />
      </label>
      <p className="caption">
        What you ran, never what you put in. Sensitive tools are never recorded. <Link href="/history">See history</Link>
      </p>
    </div>
  );
}

function Connections() {
  const saved = useStore(connections.store, null);
  useEffect(() => connections.start(), []);
  return (
    <>
      <p className="caption">
        The AI tools use a model that you connect, on your computer or elsewhere. Add one inside <Link href="/tools/model-chat">Model chat</Link>.
        Addresses and keys stay in this browser.
      </p>
      {saved?.list.length ? (
        <ul className="connection-list" aria-label="Saved connections">
          {saved.list.map((connection) => (
            <li key={connection.id}>
              <span>
                <b>{connection.name}</b>
                <span className="caption clip">{connection.url}</span>
              </span>
              <Button aria-label={`Remove ${connection.name}`} onClick={() => removeConnection(connection.id)}>
                Remove
              </Button>
            </li>
          ))}
        </ul>
      ) : (
        <p className="caption">No connections yet.</p>
      )}
    </>
  );
}

function Erase() {
  const [asking, setAsking] = useState(false);
  return (
    <>
      <Button icon={Trash2} onClick={() => setAsking(true)}>
        Erase everything
      </Button>
      {asking && (
        <Dialog className="shortcuts import" aria-label="Erase everything" onClose={() => setAsking(false)}>
          <header>
            <h2>Erase everything?</h2>
          </header>
          <p className="caption">
            Settings, history, presets, AI connections and saved work such as notes are removed from this browser. This cannot be undone.
          </p>
          <div className="row">
            <Button autoFocus onClick={() => setAsking(false)}>
              Cancel
            </Button>
            <Button variant="default" onClick={() => void eraseEverything()}>
              Erase
            </Button>
          </div>
        </Dialog>
      )}
    </>
  );
}

export function SettingsPage() {
  useEarlyInput();
  const prefs = useStore(prefsStore, DEFAULT_PREFS);
  const router = useRouter();
  const [loading, setLoading] = useState(false);
  return (
    <div className="catalogue">
      <nav className="crumbs" aria-label="Breadcrumb">
        <Link href="/">Home</Link>
        <ChevronRight aria-hidden />
        <span aria-current="page">Settings</span>
      </nav>
      <nav className="category-nav" aria-label="Settings sections">
        {SECTIONS.map(({ id, name, icon: Icon, power }) => (
          <a key={id} href={`#${id}`} className={power ? "power-only" : undefined}>
            <Icon aria-hidden />
            {name}
          </a>
        ))}
      </nav>
      <div className="catalogue-main settings">
        <h1>Settings</h1>
        <p className="lead">Saved on this device. Changes apply at once.</p>
        <Group id="mode">
          <Modes power={prefs.power} />
          <p className="caption">Power mode is saved on this device. Turn it on or off any time with the lightning button at the top.</p>
        </Group>
        <Group id="layout">
          <Layouts current={prefs.layout} />
          <p className="caption">Choosing a layout also picks the look made for it. You can change the look below and keep the layout.</p>
        </Group>
        <Group id="look">
          <Looks current={prefs.look} />
          <ColorSets accent={prefs.accent} />
          <LookControl name="theme" prefs={prefs} />
          <div className="power-only fine">
            <LookControl name="tone" prefs={prefs} />
            <LookControl name="categoryColors" prefs={prefs} />
            <LookControl name="font" prefs={prefs} />
            <LookControl name="codeFont" prefs={prefs} />
            <LookControl name="size" prefs={prefs} />
            <LookControl name="density" prefs={prefs} />
            <LookControl name="radius" prefs={prefs} />
            <LookControl name="surface" prefs={prefs} />
          </div>
          <LookControl name="motion" prefs={prefs} />
          <p className="simple-only caption">
            Fonts, text size, spacing, corners and glass are in{" "}
            <Button variant="ghost" className="inline-action" icon={Zap} onClick={togglePower}>
              Power mode
            </Button>
          </p>
        </Group>
        <Group id="home">
          <div className="row">
            <Button
              icon={LayoutDashboard}
              onClick={() => {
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
        </Group>
        <Group id="tools">
          <LookControl name="options" prefs={prefs} />
          {prefs.options !== "top" && <LookControl name="optionsWidth" prefs={prefs} />}
        </Group>
        <Group id="data">
          <HistorySwitch />
          <div className="row">
            <DataSettings />
          </div>
          <div className="row power-only">
            <Button icon={Copy} onClick={() => copyText(writeBackup(current()), "Settings copied")}>
              Copy settings as JSON
            </Button>
            <Button icon={Upload} aria-expanded={loading} onClick={() => setLoading(!loading)}>
              Load settings
            </Button>
          </div>
          {loading && <LoadSettings onDone={() => setLoading(false)} />}
          <div className="row">
            <Button
              icon={Undo2}
              onClick={() => {
                const old = current();
                replace({ prefs: DEFAULT_PREFS, library: DEFAULT_LIBRARY });
                toast("Settings are back to defaults", () => replace(old));
              }}
            >
              Reset settings
            </Button>
            <Erase />
          </div>
        </Group>
        <Group id="ai">
          <Connections />
        </Group>
        <Group id="keys">
          <div className="row">
            <Button icon={Keyboard} onClick={() => shortcutsOpen.set(true)}>
              Keyboard shortcuts
            </Button>
          </div>
        </Group>
      </div>
    </div>
  );
}

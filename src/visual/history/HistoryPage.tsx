"use client";
import { Trash2, X } from "lucide-react";
import { useRouter } from "next/navigation";
import { useEffect } from "react";
import { applies, defaultOptions, formatBytes, getTool } from "@/bridge";
import { PageHead } from "@/visual/catalogue/PageHead";
import { Button, EmptyState, IconButton } from "@/visual/components/controls";
import { Glyph } from "@/visual/components/Glyph";
import { useEarlyInput } from "@/visual/lib/earlyInput";
import { history, type HistoryEntry } from "@/visual/lib/history";
import { prepare } from "@/visual/lib/sessions";
import { toast } from "@/visual/lib/ui";
import { useStore } from "@/visual/lib/useStore";

/** The options that differ from the usual ones, in words. */
function summary({ slug, options }: HistoryEntry): string {
  return getTool(slug)!
    .options.filter((option) => option.id in options && options[option.id] !== option.default && applies(option.when, options))
    .map((option) => {
      const value = options[option.id];
      if (option.type === "switch") return `${option.label}: ${value ? "on" : "off"}`;
      const choice = option.type === "choice" ? option.choices.find((c) => c.value === value)?.label : null;
      return `${option.label}: ${choice ?? value}`;
    })
    .join(" · ");
}

function Row({ entry }: { entry: HistoryEntry }) {
  const router = useRouter();
  const tool = getTool(entry.slug)!;
  const reopen = () => {
    prepare(tool.slug, { options: { ...defaultOptions(tool), ...entry.options } });
    router.push(`/tools/${tool.slug}`);
  };
  const remove = () => {
    history.update((current) => ({ ...current, entries: current.entries.filter((other) => other.id !== entry.id) }));
    toast(`Removed ${tool.name} from history`, () =>
      history.update((current) => ({ ...current, entries: [...current.entries, entry].sort((a, b) => b.at - a.at) })),
    );
  };
  const inputs = entry.inputs.map((input) => `${input.name}, ${formatBytes(input.size)}`).join("; ");
  const options = summary(entry);
  const when = new Date(entry.at).toLocaleString(undefined, { dateStyle: "medium", timeStyle: "short" });
  const time = new Date(entry.at).toLocaleTimeString(undefined, { timeStyle: "short" });
  return (
    <li className="saved-row">
      <Glyph tool={tool.slug} />
      <span className="saved-text">
        <b>{tool.name}</b>
        <span className="caption num">
          <time dateTime={new Date(entry.at).toISOString()}>{time}</time>
          {inputs && ` · ${inputs}`}
        </span>
        {options && <span className="caption clip">{options}</span>}
      </span>
      <Button onClick={reopen} aria-label={`Reopen ${tool.name} from ${when}`}>
        Reopen
      </Button>
      <IconButton icon={X} label={`Delete ${tool.name} from ${when}`} onClick={remove} />
    </li>
  );
}

const dayOf = (at: number) => {
  const then = new Date(at).toDateString();
  if (then === new Date().toDateString()) return "Today";
  if (then === new Date(Date.now() - 86_400_000).toDateString()) return "Yesterday";
  return new Date(at).toLocaleDateString(undefined, { dateStyle: "long" });
};
/** Newest first, as they are kept, under one heading for each day. */
const byDay = (entries: HistoryEntry[]) => {
  const days = new Map<string, HistoryEntry[]>();
  for (const entry of entries) {
    const day = dayOf(entry.at);
    days.set(day, [...(days.get(day) ?? []), entry]);
  }
  return [...days];
};

export function HistoryPage() {
  useEarlyInput();
  const saved = useStore(history.store, null);
  useEffect(() => history.start(), []);
  const clear = () => {
    const entries = saved!.entries;
    history.update((current) => ({ ...current, entries: [] }));
    toast("History cleared", () => history.update((current) => ({ ...current, entries })));
  };
  return (
    <div className="page narrow">
      <PageHead title="History" line="What you ran, never what you put in. Kept on this device." />
      <div className="history-bar">
        <label className="switch">
          Keep history
          <input
            type="checkbox"
            role="switch"
            checked={saved?.enabled ?? true}
            disabled={!saved}
            onChange={(event) => history.update((current) => ({ ...current, enabled: event.target.checked }))}
          />
        </label>
        <Button icon={Trash2} disabled={!saved?.entries.length} onClick={clear}>
          Clear all
        </Button>
      </div>
      <p className="caption saved-note">
        Saved: the tool, its options, and the name and size of the input. Passwords, keys and tools that handle secrets are never saved. Reopening
        brings back the options, not the input.
      </p>
      {saved && !saved.entries.length && (
        <EmptyState title={saved.enabled ? "Nothing here yet" : "History is off"}>
          <p>{saved.enabled ? "Run a tool and it shows up here." : "Turn it on to list what you run."}</p>
        </EmptyState>
      )}
      {byDay(saved?.entries ?? []).map(([day, entries]) => (
        <section key={day} className="history-day" aria-label={day}>
          <h2>{day}</h2>
          <ul>
            {entries.map((entry) => (
              <Row key={entry.id} entry={entry} />
            ))}
          </ul>
        </section>
      ))}
    </div>
  );
}

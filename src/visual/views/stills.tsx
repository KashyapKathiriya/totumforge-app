import { getTool } from "@/bridge";
import { Glyph } from "@/visual/components/Glyph";

/** Small fixed pictures of the screens, for the places that show other tools' real results. */
const STILLS: Record<string, { big?: string; rows: [string, string][] }> = {
  "keycode-viewer": {
    big: "Enter",
    rows: [
      ["code", "Enter"],
      ["modifiers", "Ctrl"],
    ],
  },
  "markdown-editor": {
    big: "Release notes",
    rows: [
      ["source", "## Release notes"],
      ["task", "☑ Ship it"],
    ],
  },
  "markdown-table-editor": {
    rows: [
      ["| Name | Qty |", ""],
      ["| :--- | --: |", ""],
      ["| Bolt |  12 |", ""],
    ],
  },
  notes: {
    big: "Shopping",
    rows: [
      ["tab", "Ideas"],
      ["tab", "Meeting"],
    ],
  },
  timer: {
    big: "04:59",
    rows: [
      ["Tea", "running"],
      ["Stopwatch", "3 laps"],
    ],
  },
  "focus-timer": {
    big: "25:00",
    rows: [
      ["phase", "Focus"],
      ["today", "4 sessions"],
    ],
  },
  "world-clock": {
    rows: [
      ["London", "09:00 · day"],
      ["Tokyo", "18:00 · night"],
      ["New York", "04:00 · night"],
    ],
  },
};

export function ViewStill({ slug }: { slug: string }) {
  const still = STILLS[slug];
  if (!still)
    return (
      <div className="window view-still plain">
        <Glyph tool={slug} />
        <p>{getTool(slug)?.description}</p>
      </div>
    );
  return (
    <div className="window view-still">
      {still.big && <p className="view-still-big num">{still.big}</p>}
      <dl>
        {still.rows.map(([label, value], i) => (
          <div key={i}>
            <dt>{label}</dt>
            <dd className="num">{value}</dd>
          </div>
        ))}
      </dl>
    </div>
  );
}

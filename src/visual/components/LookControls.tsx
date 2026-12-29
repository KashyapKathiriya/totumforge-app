"use client";
import { Check, Plus } from "lucide-react";
import { useId, type CSSProperties } from "react";
import type { Option, OptionValue } from "@/bridge";
import {
  ACCENTS,
  accentColors,
  CODE_FONTS,
  contrast,
  flowOf,
  FONTS,
  inkOn,
  MAX_RADIUS,
  OPTIONS_WIDTHS,
  setPref,
  TEXT_SIZES,
  type AccentName,
  type Prefs,
} from "@/visual/lib/prefs";
import { useIsDark } from "@/visual/lib/useIsDark";
import { OptionControl } from "./OptionControl";

const choice = (id: keyof Prefs, label: string, choices: [string, string][]): Option => ({
  type: "choice",
  id,
  label,
  default: choices[0][0],
  choices: choices.map(([value, name]) => ({ value, label: name })),
});
const toggle = (id: keyof Prefs, label: string): Option => ({ type: "switch", id, label, default: true });

const CONTROLS = {
  theme: choice("theme", "Theme", [
    ["system", "System"],
    ["light", "Light"],
    ["dark", "Dark"],
  ]),
  tone: choice("tone", "Greys", [
    ["cool", "Cool"],
    ["warm", "Warm"],
  ]),
  categoryColors: toggle("categoryColors", "Colorful icons"),
  font: choice(
    "font",
    "Font",
    Object.keys(FONTS).map((name) => [name, name]),
  ),
  codeFont: choice(
    "codeFont",
    "Code font",
    Object.keys(CODE_FONTS).map((name) => [name, name]),
  ),
  size: { type: "range", id: "size", label: "Text size", default: 100, ...TEXT_SIZES, unit: "%" } satisfies Option,
  density: choice("density", "Density", [
    ["compact", "Compact"],
    ["default", "Default"],
    ["comfortable", "Roomy"],
  ]),
  surface: choice("surface", "Surfaces", [
    ["solid", "Solid"],
    ["glass", "Glass"],
  ]),
  radius: { type: "range", id: "radius", label: "Corners", default: 2, min: 0, max: MAX_RADIUS, unit: "px" } satisfies Option,
  options: choice("options", "Options panel", [
    ["left", "Left"],
    ["top", "Top"],
    ["right", "Right"],
  ]),
  optionsWidth: { type: "range", id: "optionsWidth", label: "Options panel width", default: 288, ...OPTIONS_WIDTHS, unit: "px" } satisfies Option,
  motion: toggle("motion", "Animations"),
};

export const LookControl = ({ name, prefs }: { name: keyof typeof CONTROLS; prefs: Prefs }) => (
  <OptionControl option={CONTROLS[name]} value={prefs[name] as OptionValue} onChange={(value: OptionValue) => setPref(name, value as never)} />
);

/** One choice colors the buttons, the focus ring and the silk. */
export function ColorSets({ accent }: { accent: Prefs["accent"] }) {
  const group = useId();
  const dark = useIsDark();
  const shown = accentColors(accent)[dark ? "dark" : "light"];
  const custom = !(accent in ACCENTS);
  const ratio = contrast(shown, dark ? "#17181c" : "#ffffff");
  const flow = (name: Prefs["accent"]) => ({ background: `linear-gradient(115deg, ${flowOf(name, dark).join(", ")})` });
  return (
    <div className="field" role="radiogroup" aria-label="Color">
      <div className="field-label">Color</div>
      <div className="color-sets">
        {(Object.keys(ACCENTS) as AccentName[]).map((name) => (
          <label key={name}>
            <input type="radio" name={group} value={name} checked={accent === name} onChange={() => setPref("accent", name)} />
            <i style={flow(name)} />
            <span>{name[0].toUpperCase() + name.slice(1)}</span>
          </label>
        ))}
        <label data-custom={custom || undefined}>
          <input
            type="color"
            aria-label="Any color"
            value={custom ? accent : shown}
            onChange={(event) => setPref("accent", event.target.value as `#${string}`)}
          />
          <i style={custom ? ({ ...flow(accent), color: inkOn(shown) } as CSSProperties) : undefined}>
            {custom ? <Check aria-hidden /> : <Plus aria-hidden />}
          </i>
          <span>Your own</span>
        </label>
      </div>
      {custom && (
        <p className="caption num">
          {ratio.toFixed(1)}:1 against panels
          {ratio >= 4.5 ? ", easy to read" : <span className="danger">. Hard to read, aim for 4.5 or more.</span>}
        </p>
      )}
    </div>
  );
}

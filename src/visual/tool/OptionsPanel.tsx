"use client";
import { Input } from "@/visual/components/ui/input";
import { ChevronDown, SlidersHorizontal, X } from "lucide-react";
import { useId, useState } from "react";
import { applies, cleanOptions, defaultOptions, type Option, type OptionValue, type OptionValues, type ToolDeclaration } from "@/bridge";
import { Button, IconButton } from "@/visual/components/controls";
import { OptionControl } from "@/visual/components/OptionControl";
import { DEFAULT_LIBRARY, deletePreset, library, savePreset } from "@/visual/lib/library";
import { useStore } from "@/visual/lib/useStore";
import { toast } from "@/visual/lib/ui";
import { Select } from "@/visual/components/Select";

interface Props {
  tool: ToolDeclaration;
  options: OptionValues;
  onChange: (options: OptionValues) => void;
}

const same = (a: OptionValues, b: OptionValues) => Object.keys(a).every((key) => a[key] === b[key]);

/** A list entry that is an action. No preset can have this name, because names are trimmed. */
const SAVE = " save";

function Presets({ tool, options, onChange }: Props) {
  const id = useId();
  const [naming, setNaming] = useState(false);
  const { presets } = useStore(library, null) ?? DEFAULT_LIBRARY;
  const list = presets[tool.slug] ?? [];
  const current = list.find((preset) => same(preset.options, options));

  if (naming)
    return (
      <form
        className="row"
        onSubmit={(event) => {
          event.preventDefault();
          const name = String(new FormData(event.currentTarget).get("name")).trim();
          if (!name) return;
          savePreset(tool.slug, { name, options });
          setNaming(false);
          toast(`Saved preset “${name}”`);
        }}
        onKeyDown={(event) => {
          if (event.key !== "Escape") return;
          event.stopPropagation();
          setNaming(false);
        }}
      >
        <Input name="name" aria-label="Preset name" placeholder="Preset name" maxLength={40} required autoFocus />
        <Button type="submit" variant="default">
          Save
        </Button>
      </form>
    );
  return (
    <div className="field power-only">
      <div className="field-label">
        <label htmlFor={id}>Preset</label>
        <Button variant="ghost" className="inline-action" onClick={() => setNaming(true)}>
          Save as preset
        </Button>
      </div>
      <div className="row">
        <Select
          className="input"
          id={id}
          value={current?.name ?? ""}
          onChange={(event) => {
            if (event.target.value === SAVE) return setNaming(true);
            const preset = list.find((p) => p.name === event.target.value);
            // Secrets are not part of a preset, so what was typed stays.
            if (preset) onChange(cleanOptions(tool, { ...options, ...preset.options }));
          }}
        >
          <option value="">{list.length ? "Custom" : "No presets yet"}</option>
          {list.map((preset) => (
            <option key={preset.name}>{preset.name}</option>
          ))}
          <option value={SAVE}>Save current settings…</option>
        </Select>
        {current && (
          <IconButton
            icon={X}
            label={`Delete preset ${current.name}`}
            onClick={() => {
              deletePreset(tool.slug, current.name);
              toast(`Deleted preset “${current.name}”`, () => savePreset(tool.slug, current));
            }}
          />
        )}
      </div>
    </div>
  );
}

/** Only the common options, in one line. The home page uses this, and the tool's own page has the rest. */
export function InlineOptions({ tool, options, onChange }: Props) {
  const common = tool.options.filter(({ when, advanced }) => !advanced && applies(when, options));
  return (
    <div className="inline-options" role="group" aria-label="Options">
      {common.map((option) => (
        <OptionControl
          key={option.id}
          option={option}
          value={options[option.id]}
          onChange={(value: OptionValue) => onChange({ ...options, [option.id]: value })}
        />
      ))}
    </div>
  );
}

/** The first settings in a few words, shown where the panel is folded. */
function summary(options: Option[], values: OptionValues) {
  return options
    .flatMap((option) => {
      const value = values[option.id];
      if (option.type === "choice") return [`${option.label} ${option.choices.find((c) => c.value === value)?.label ?? value}`];
      if (option.type === "switch") return value ? [option.label] : [];
      return option.type === "range" ? [`${option.label} ${value}`] : [];
    })
    .slice(0, 3)
    .join(" · ");
}

/** Built from the tool's declaration. Tools never draw their own options. */
export function OptionsPanel({ tool, options, onChange, lead = false }: Props & { /** The settings are what the tool is for. */ lead?: boolean }) {
  /** Only a narrow screen folds the panel. */
  const [open, setOpen] = useState(false);
  if (!tool.options.length) return null;
  const visible = tool.options.filter(({ when }) => applies(when, options));
  const control = (option: Option) => (
    <OptionControl
      key={option.id}
      option={option}
      value={options[option.id]}
      onChange={(value: OptionValue) => onChange({ ...options, [option.id]: value })}
    />
  );
  const advanced = visible.filter((option) => option.advanced);
  return (
    <aside className="options-panel" aria-label="Options" data-open={lead || open || undefined}>
      {!lead && (
        <button type="button" className="options-fold" aria-expanded={open} onClick={() => setOpen(!open)}>
          <SlidersHorizontal aria-hidden />
          <b>Options</b>
          <span className="clip">
            {summary(
              visible.filter((option) => !option.advanced),
              options,
            )}
          </span>
          <ChevronDown aria-hidden />
        </button>
      )}
      <div className="panel-head">
        <h2>{lead ? "Your figures" : "Options"}</h2>
        <Button
          variant="ghost"
          className="inline-action"
          disabled={same(defaultOptions(tool), options)}
          onClick={() => {
            onChange(defaultOptions(tool));
            toast("Options reset", () => onChange(options));
          }}
        >
          Reset
        </Button>
      </div>
      {!lead && <Presets tool={tool} options={options} onChange={onChange} />}
      {visible.filter((option) => !option.advanced).map(control)}
      {advanced.length > 0 && (
        <details>
          <summary>More options</summary>
          <div>{advanced.map(control)}</div>
        </details>
      )}
      {lead && <Presets tool={tool} options={options} onChange={onChange} />}
    </aside>
  );
}

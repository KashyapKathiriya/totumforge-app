"use client";
import { Input } from "@/visual/components/ui/input";
import { useCallback, useId, useMemo, useState } from "react";
import type { Option, OptionValue } from "@/bridge";
import { cn } from "@/visual/lib/cn";
import { RadioGroup, RadioGroupItem } from "@/visual/components/ui/radio-group";
import { Slider } from "@/visual/components/ui/slider";
import { Switch } from "@/visual/components/ui/switch";
import { useHydrated } from "@/visual/lib/useHydrated";
import { Select, Suggest } from "@/visual/components/Select";

interface Props<T extends Option = Option> {
  option: T;
  value: OptionValue;
  onChange: (value: OptionValue) => void;
}

/** Four short choices or fewer fit side by side. More become a menu. */
const fitsInRow = (labels: string[]) => labels.length <= 4 && labels.join("").length < 24;

/** A row of choices that would wrap unevenly is stacked into a neat block instead. */
function useStacked() {
  return useCallback((row: HTMLDivElement | null) => {
    if (!row) return;
    const measure = () => {
      delete row.dataset.stacked;
      const [first, ...rest] = row.querySelectorAll<HTMLElement>(":scope > [role=radio]");
      if (first && rest.some((item) => item.offsetTop !== first.offsetTop)) row.dataset.stacked = "";
    };
    let width = -1;
    let frame = 0;
    const watch = new ResizeObserver(() => {
      // Stacking changes the height, so only a new width is measured again.
      if (row.clientWidth !== width) {
        width = row.clientWidth;
        // In the next frame: changing sizes while they are being reported is an error in some browsers.
        cancelAnimationFrame(frame);
        frame = requestAnimationFrame(measure);
      }
    });
    watch.observe(row);
    return () => {
      cancelAnimationFrame(frame);
      watch.disconnect();
    };
  }, []);
}

function Choice({ option, value, onChange }: Props<Extract<Option, { type: "choice" }>>) {
  const id = useId();
  const row = useStacked();
  const hint = option.hint && (
    <p className="caption" id={`${id}-hint`}>
      {option.hint}
    </p>
  );
  const described = option.hint ? `${id}-hint` : undefined;
  if (fitsInRow(option.choices.map((choice) => choice.label)))
    return (
      <div className="field">
        <div className="field-label" id={`${id}-label`}>
          {option.label}
        </div>
        <RadioGroup
          ref={row}
          value={String(value)}
          onValueChange={(next) => onChange(next as string)}
          aria-labelledby={`${id}-label`}
          aria-describedby={described}
        >
          {option.choices.map((choice) => (
            <RadioGroupItem key={choice.value} value={String(choice.value)}>
              {choice.label}
            </RadioGroupItem>
          ))}
        </RadioGroup>
        {hint}
      </div>
    );
  return (
    <div className="field">
      <label className="field-label" htmlFor={id}>
        {option.label}
      </label>
      <Select className="input" id={id} value={String(value)} aria-describedby={described} onChange={(event) => onChange(event.target.value)}>
        {option.choices.map((choice) => (
          <option key={choice.value} value={choice.value}>
            {choice.label}
          </option>
        ))}
      </Select>
      {hint}
    </div>
  );
}

function SwitchOption({ option, value, onChange }: Props<Extract<Option, { type: "switch" }>>) {
  return (
    <label className="switch">
      <span>
        {option.label}
        {option.hint && <span className="caption block">{option.hint}</span>}
      </span>
      <Switch checked={Boolean(value)} onCheckedChange={(checked) => onChange(checked)} />
    </label>
  );
}

function Range({ option, value, onChange }: Props<Extract<Option, { type: "range" }>>) {
  const id = useId();
  // Holds a half-typed number, so "1" can become "12" without jumping to the minimum.
  const [draft, setDraft] = useState<string | null>(null);
  const commit = () => {
    if (draft === null) return;
    const number = Math.round(Number(draft));
    if (draft.trim() && Number.isFinite(number)) onChange(Math.min(option.max, Math.max(option.min, number)));
    setDraft(null);
  };
  const box = (
    <span className="number-field">
      <Input
        type="number"
        id={option.typed ? id : undefined}
        aria-label={option.typed ? undefined : `${option.label} value`}
        min={option.min}
        max={option.max}
        value={draft ?? String(value)}
        onChange={(event) => setDraft(event.target.value)}
        onBlur={commit}
        onKeyDown={(event) => event.key === "Enter" && commit()}
      />
      {option.unit}
    </span>
  );
  return (
    <div className="field">
      <div className="field-label">
        {option.typed ? <label htmlFor={id}>{option.label}</label> : <span>{option.label}</span>}
        {box}
      </div>
      {!option.typed && (
        <Slider
          aria-label={option.label}
          min={option.min}
          max={option.max}
          value={Number(value)}
          onValueChange={(next) => {
            setDraft(null);
            onChange(next);
          }}
        />
      )}
      {option.hint && <p className="caption">{option.hint}</p>}
    </div>
  );
}

function Text({ option, value, onChange }: Props<Extract<Option, { type: "text" | "color" }>>) {
  const id = useId();
  const color = option.type === "color";
  const zones = !color && option.suggest === "time-zones";
  if (zones)
    return (
      <div className="field">
        <label className="field-label" htmlFor={id}>
          {option.label}
        </label>
        <TimeZone id={id} value={String(value)} placeholder={option.type === "text" ? option.placeholder : undefined} onChange={onChange} />
        {option.hint && <p className="caption">{option.hint}</p>}
      </div>
    );
  return (
    <div className="field">
      <label className="field-label" htmlFor={id}>
        {option.label}
      </label>
      <Input
        className={cn(color && "color-input", !color && option.mono && "mono")}
        id={id}
        type={color ? "color" : option.secret ? "password" : "text"}
        value={String(value)}
        placeholder={color ? undefined : option.placeholder}
        spellCheck={false}
        autoCapitalize="off"
        autoComplete="off"
        onChange={(event) => onChange(event.target.value)}
      />
      {option.hint && <p className="caption">{option.hint}</p>}
    </div>
  );
}

/** Places that have since been renamed, which some browsers still list the old way. */
const NEW_NAMES: Record<string, string> = {
  "Asia/Calcutta": "Asia/Kolkata",
  "Asia/Katmandu": "Asia/Kathmandu",
  "Asia/Rangoon": "Asia/Yangon",
  "Asia/Saigon": "Asia/Ho_Chi_Minh",
  "Europe/Kiev": "Europe/Kyiv",
};

/** Each browser knows its own list, so it is only made after the page has loaded. */
function TimeZone(props: { id: string; value: string; placeholder?: string; onChange: (value: string) => void }) {
  const loaded = useHydrated();
  const zones = useMemo(() => (loaded ? ["UTC", ...Intl.supportedValuesOf("timeZone").map((zone) => NEW_NAMES[zone] ?? zone)] : []), [loaded]);
  return <Suggest {...props} className="input" items={zones} spellCheck={false} autoCapitalize="off" />;
}

/** Draws the right control for an option in a tool's declaration. */
export function OptionControl({ option, ...props }: Props) {
  switch (option.type) {
    case "choice":
      return <Choice option={option} {...props} />;
    case "switch":
      return <SwitchOption option={option} {...props} />;
    case "range":
      return <Range option={option} {...props} />;
    default:
      return <Text option={option} {...props} />;
  }
}

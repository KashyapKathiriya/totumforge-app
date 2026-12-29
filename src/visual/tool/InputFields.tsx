"use client";
import { Input } from "@/visual/components/ui/input";
import { ImagePlus, X } from "lucide-react";
import { useId } from "react";
import { type EngineFile, type TextInput } from "@/bridge";
import { Button, IconButton } from "@/visual/components/controls";
import { cn } from "@/visual/lib/cn";
import { chooseFiles } from "@/visual/lib/output";
import { toast } from "@/visual/lib/ui";

type Value = string | EngineFile;

interface FieldProps {
  input: TextInput;
  value: Value;
  onChange: (value: Value) => void;
  placeholder?: string;
  /** The color that the tool read, for the picker beside the text. */
  swatch?: string;
}
function Field({ input, value, onChange, placeholder, swatch }: FieldProps) {
  const id = useId();
  const text = typeof value === "string" ? value : "";
  if (input.field === "image")
    return (
      <div className="field" role="group" aria-labelledby={id}>
        <span className="field-label" id={id}>
          {input.label}
        </span>
        <div className="row">
          <Button icon={ImagePlus} className="clip" onClick={() => chooseFiles({ accept: "image/*" }, ([file]) => onChange(file))}>
            {typeof value === "string" ? input.placeholder : value.name}
          </Button>
          {typeof value !== "string" && <IconButton icon={X} label={`Remove ${input.label.toLowerCase()}`} onClick={() => onChange("")} />}
        </div>
      </div>
    );
  return (
    <div className="field">
      <label className="field-label" htmlFor={id}>
        {input.label}
      </label>
      <div className="row">
        {input.field === "color" && (
          <Input
            type="color"
            className="color-input"
            aria-label="Pick a color"
            value={swatch?.slice(0, 7) ?? "#000000"}
            onChange={(event) => onChange(event.target.value)}
          />
        )}
        <Input
          className={cn("grow", input.format === "code" && "mono")}
          id={id}
          type={input.field === "datetime-local" ? "datetime-local" : "text"}
          value={text}
          placeholder={placeholder ?? input.placeholder}
          required={!input.optional}
          spellCheck={false}
          autoCapitalize="off"
          autoComplete="off"
          onChange={(event) => onChange(event.target.value)}
        />
      </div>
    </div>
  );
}

interface Props {
  inputs: TextInput[];
  values: Record<string, Value>;
  onChange: (values: Record<string, Value>) => void;
  /** Left out when a larger box beside these already has the button. */
  onSample?: () => void;
  /** Shows the samples in place of the usual hints. */
  example: boolean;
  swatch?: string;
}
/** The one-line inputs of a tool, together in one form. */
export function InputFields({ inputs, values, onChange, onSample, example, swatch }: Props) {
  const filled = inputs.some((input) => values[input.id]);
  return (
    <div className="fields">
      {onSample && (
        <div className="pane-head">
          <span className="grow">Input</span>
          <Button variant="ghost" onClick={onSample}>
            Try a sample
          </Button>
          <IconButton
            icon={X}
            label="Clear"
            disabled={!filled}
            onClick={() => {
              onChange(Object.fromEntries(inputs.map((input) => [input.id, ""])));
              toast("Input cleared", () => onChange(Object.fromEntries(inputs.map((input) => [input.id, values[input.id]]))));
            }}
          />
        </div>
      )}
      <div className="form">
        {inputs.map((input) => (
          <Field
            key={input.id}
            input={input}
            value={values[input.id]}
            onChange={(value) => onChange({ [input.id]: value })}
            placeholder={example && input.sample ? input.sample : undefined}
            swatch={swatch}
          />
        ))}
      </div>
    </div>
  );
}

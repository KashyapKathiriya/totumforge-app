"use client";
import { Autocomplete as Auto } from "@base-ui/react/autocomplete";
import { Select as Base } from "@base-ui/react/select";
import { Check, ChevronDown } from "lucide-react";
import { Children, isValidElement, type ReactNode } from "react";
import { cn } from "@/visual/lib/cn";

interface Choice {
  value: string;
  label: string;
  group?: string;
}

const textOf = (node: ReactNode): string =>
  Children.toArray(node)
    .map((child) => (typeof child === "string" || typeof child === "number" ? String(child) : ""))
    .join("");

/** Reads `<option>` and `<optgroup>` children, so a list is written the same way as for a native select. */
function choicesIn(children: ReactNode, group?: string): Choice[] {
  return Children.toArray(children).flatMap((child) => {
    if (!isValidElement<{ children?: ReactNode; value?: string | number; label?: string }>(child)) return [];
    if (child.type === "optgroup") return choicesIn(child.props.children, child.props.label);
    if (child.type !== "option") return choicesIn(child.props.children, group);
    const label = textOf(child.props.children);
    return [{ value: String(child.props.value ?? label), label, group }];
  });
}

interface Props {
  value: string | number;
  /** Shaped like a change event, as a native select's is. */
  onChange: (event: { target: { value: string } }) => void;
  children: ReactNode;
  id?: string;
  className?: string;
  disabled?: boolean;
  "aria-label"?: string;
  "aria-describedby"?: string;
}

/** Every drop-down list in the app. On a phone it opens as a sheet from the bottom. */
export function Select({ value, onChange, children, id, className, disabled, ...aria }: Props) {
  const choices = choicesIn(children);
  const groups = [...new Set(choices.map((choice) => choice.group))];
  const item = (choice: Choice) => (
    <Base.Item key={choice.value} value={choice.value} className="pick">
      <Base.ItemText>{choice.label}</Base.ItemText>
      <Base.ItemIndicator className="pick-mark">
        <Check aria-hidden />
      </Base.ItemIndicator>
    </Base.Item>
  );
  return (
    <Base.Root
      value={String(value)}
      onValueChange={(next) => next !== null && onChange({ target: { value: String(next) } })}
      items={choices}
      disabled={disabled}
      modal={false}
    >
      <Base.Trigger id={id} className={cn("select", className)} {...aria}>
        <Base.Value />
        <ChevronDown aria-hidden />
      </Base.Trigger>
      <Base.Portal>
        <Base.Positioner className="select-place" sideOffset={6} align="start" alignItemWithTrigger={false}>
          <Base.Popup className="select-list">
            <Base.List>
              {groups.map((group) => {
                const inGroup = choices.filter((choice) => choice.group === group).map(item);
                return group ? (
                  <Base.Group key={group}>
                    <Base.GroupLabel className="pick-group">{group}</Base.GroupLabel>
                    {inGroup}
                  </Base.Group>
                ) : (
                  inGroup
                );
              })}
            </Base.List>
          </Base.Popup>
        </Base.Positioner>
      </Base.Portal>
    </Base.Root>
  );
}

/** A text box with a searchable list of suggestions under it. Anything may still be typed. */
export function Suggest({ value, onChange, items, ...input }: SuggestProps) {
  return (
    <Auto.Root value={value} onValueChange={onChange} items={items} limit={50} openOnInputClick>
      <Auto.Input {...input} />
      <Auto.Portal>
        <Auto.Positioner className="select-place" sideOffset={6} align="start">
          <Auto.Popup className="select-list">
            <Auto.Empty className="pick-none">Nothing in the list matches.</Auto.Empty>
            <Auto.List>
              {(item: string) => (
                <Auto.Item key={item} value={item} className="pick">
                  {item}
                </Auto.Item>
              )}
            </Auto.List>
          </Auto.Popup>
        </Auto.Positioner>
      </Auto.Portal>
    </Auto.Root>
  );
}

interface SuggestProps {
  value: string;
  onChange: (value: string) => void;
  items: string[];
  id?: string;
  className?: string;
  placeholder?: string;
  spellCheck?: boolean;
  autoCapitalize?: string;
}

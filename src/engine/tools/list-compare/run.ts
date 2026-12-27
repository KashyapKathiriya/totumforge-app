import type { RunTool } from "../../core/contract";
import { textOutput } from "../../core/text";

export const run: RunTool = (inputs, options) => {
  // The same letter can be stored in two ways, which look alike.
  const key = (item: string) => (options.case ? item : item.toLowerCase()).normalize();
  /** Each item once, as first written. */
  const read = (value: unknown) => {
    const items = new Map<string, string>();
    for (const line of String(value ?? "").split("\n")) {
      const item = line.trim();
      if (item && !items.has(key(item))) items.set(key(item), item);
    }
    return items;
  };
  const left = read(inputs.left);
  const right = read(inputs.right);
  const groups: Record<string, string[]> = {
    shared: [...left].filter(([k]) => right.has(k)).map(([, item]) => item),
    left: [...left].filter(([k]) => !right.has(k)).map(([, item]) => item),
    right: [...right].filter(([k]) => !left.has(k)).map(([, item]) => item),
  };
  groups.union = [...left.values(), ...groups.right];
  const items = groups[String(options.show)];
  if (options.sort) items.sort(new Intl.Collator("en", { numeric: true }).compare);
  return textOutput(items.join("\n"), [`${groups.shared.length} in both`, `${groups.left.length} only first`, `${groups.right.length} only second`]);
};

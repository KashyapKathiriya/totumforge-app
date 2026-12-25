import { cleanOptions, defaultOptions, type OptionValues, type ToolDeclaration } from "@/bridge";
import { presetOptions } from "./library";

type Shared = Pick<ToolDeclaration, "options" | "network" | "layout">;

/** Settings travel by link only for tools that send nothing out. A link must never choose where someone's input goes. */
export const canShare = (tool: Shared) => tool.network === "none" && tool.layout !== "view" && tool.options.length > 0;

/** The settings that differ from the usual ones, without passwords and other secrets. */
export function shareQuery(tool: Shared, options: OptionValues): string {
  const usual = defaultOptions(tool);
  const changed = Object.entries(presetOptions(tool, options)).filter(([id, value]) => value !== usual[id]);
  return new URLSearchParams(changed.map(([id, value]) => [id, String(value)])).toString();
}

/** Reads the settings after the # of a link, which a browser never sends to the host. Anything the tool does not declare is left out. */
export function readShare(tool: Shared, search: string): OptionValues | null {
  if (!canShare(tool)) return null;
  const params = new URLSearchParams(search);
  const given = tool.options.flatMap((option): [string, string | number | boolean][] => {
    const value = params.get(option.id);
    if (value === null || (option.type === "text" && option.secret)) return [];
    return [[option.id, option.type === "switch" ? value === "true" : option.type === "range" ? Number(value) : value]];
  });
  if (!given.length) return null;
  const clean = cleanOptions(tool, Object.fromEntries(given));
  return Object.fromEntries(given.map(([id]) => [id, clean[id]]));
}

import { cleanOptions, type InputValues, type OptionValues, type Suggestion } from "./core/contract";
import { DECLARATIONS } from "./registry.generated";
import { DETECTORS } from "./detectors.generated";

const LONGEST = 2_000_000;

/** Which tools suit this text, best first. */
export function detectText(input: string): Suggestion[] {
  const text = input.slice(0, LONGEST).trim();
  if (!text) return [];
  const found = Object.entries(DETECTORS).flatMap(([slug, detect]) => {
    const match = detect(text);
    return match ? [{ slug, ...match }] : [];
  });
  return found.sort((a, b) => b.score - a.score).map(({ slug, why, options }) => ({ slug, why, options }));
}

export interface Command {
  slug: string;
  inputs: InputValues;
  options: OptionValues;
}

/** Reads a one-line command such as "b64 hello" or "password 24". */
export function parseCommand(line: string): Command | null {
  const match = /^(\S+)(?:\s+([\s\S]+))?$/.exec(line.trim());
  if (!match) return null;
  const [, name, argument] = match;
  for (const tool of DECLARATIONS) {
    const command = tool.commands?.find((c) => c.name === name.toLowerCase());
    if (!command) continue;
    const text = tool.inputs.find((input) => input.kind === "text");
    if (text) {
      if (!argument) return null;
      return { slug: tool.slug, inputs: { [text.id]: argument }, options: cleanOptions(tool, command.options) };
    }
    const options: OptionValues = { ...command.options };
    // "uuid v7" and "uuid 7" both work.
    if (argument && command.argument) options[command.argument] = argument.toLowerCase().replace(/^v(?=\d)/, "");
    return { slug: tool.slug, inputs: {}, options: cleanOptions(tool, options) };
  }
  return null;
}

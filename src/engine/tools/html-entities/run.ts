import type { RunTool } from "../../core/contract";
import { count, textOutput } from "../../core/text";
import { CODES } from "./names";

const NAMES = new Map([...CODES].map(([name, code]) => [code, name]));
/** Numbers 128 to 159 are read as Windows-1252, the way browsers do it. */
const WINDOWS = "€\x81‚ƒ„…†‡ˆ‰Š‹Œ\x8dŽ\x8f\x90‘’“”•–—˜™š›œ\x9džŸ";

export const run: RunTool = (inputs, options) => {
  const text = String(inputs.text ?? "");
  if (options.mode === "decode") {
    let done = 0;
    let unknown = 0;
    const value = text.replace(/&(#[xX][\da-fA-F]+|#\d+|[a-zA-Z][a-zA-Z\d]*);/g, (whole, body: string) => {
      let code: number | undefined;
      if (body[0] === "#") code = /^#x/i.test(body) ? parseInt(body.slice(2), 16) : parseInt(body.slice(1), 10);
      else code = CODES.get(body);
      if (code === undefined) {
        unknown++;
        return whole;
      }
      done++;
      if (code >= 128 && code <= 159) return WINDOWS[code - 128];
      return code === 0 || code > 0x10ffff || (code >= 0xd800 && code <= 0xdfff) ? "\uFFFD" : String.fromCodePoint(code);
    });
    const facts = [count(done, "entity", "entities")];
    if (unknown) facts.push(`${unknown} unknown left as written`);
    return { ...textOutput(value, facts), wrap: true };
  }

  let done = 0;
  const unsafe = options.which === "symbols" ? /[<>&"']|[^\x00-\x7f]/gu : /[<>&"']/g;
  const value = text.replace(unsafe, (character) => {
    done++;
    const code = character.codePointAt(0)!;
    if (options.form === "hex") return `&#x${code.toString(16).toUpperCase()};`;
    // "&apos;" is not known to very old readers, so the number is used.
    const name = options.form === "named" && code !== 39 ? NAMES.get(code) : undefined;
    return name ? `&${name};` : `&#${code};`;
  });
  return { ...textOutput(value, [count(done, "character") + " encoded"]), wrap: true };
};

import { ToolError, type RunTool } from "../../core/contract";
import { count, textOutput } from "../../core/text";

// encodeURIComponent leaves !'()* alone, but RFC 3986 reserves them.
const strict = (text: string) => encodeURIComponent(text).replace(/[!'()*]/g, (c) => `%${c.charCodeAt(0).toString(16).toUpperCase()}`);

const convert: Record<string, Record<string, (text: string) => string>> = {
  encode: {
    component: strict,
    // Keeps escapes that are already there, so a half-encoded URL is not encoded twice.
    url: (text) =>
      encodeURI(text)
        .replace(/%25([\da-f]{2})/gi, "%$1")
        // An IPv6 address keeps its brackets.
        .replace(/^([a-z][a-z\d+.-]*:\/\/(?:[^/?#]*@)?)%5B([\da-f:.]+)%5D/i, "$1[$2]"),
    form: (text) => strict(text).replace(/%20/g, "+"),
  },
  decode: {
    component: decodeURIComponent,
    url: decodeURI,
    form: (text) => decodeURIComponent(text.replace(/\+/g, " ")),
  },
};

export const run: RunTool = ({ text }, options) => {
  const change = convert[String(options.mode)][String(options.scope)];
  const parts = options.lines ? String(text).split(/\r?\n/) : [String(text)];
  const output = parts.map((part, index) => {
    try {
      return change(part);
    } catch {
      const column = Math.max(0, part.search(/%(?![\da-f]{2})/i)) + 1;
      if (options.mode === "encode")
        throw new ToolError("invalid_input", "This text contains half of a character pair.", {
          fix: "Copy the text again. An emoji was probably cut in two.",
        });
      throw new ToolError("invalid_input", "This contains a broken percent sequence.", {
        fix: "Look for a % that is not followed by two hex digits, or bytes that are not UTF-8.",
        at: { line: index + 1, column },
      });
    }
  });
  const result = output.join("\n");
  return textOutput(result, [count(result.length, "character")]);
};

import { minify as minifyCss } from "csso";
import { minify as minifyJs } from "terser";
import { ToolError, type RunTool } from "../../core/contract";
import { byteLength, count, textOutput } from "../../core/text";

const LONGEST = 1_000_000;

interface Settings {
  comments: boolean;
  mangle: boolean;
}

async function javascript(code: string, { comments, mangle }: Settings): Promise<string> {
  const format = { comments: comments ? ("some" as const) : false };
  const options = { compress: {}, mangle, format };
  try {
    // import and export are only allowed in a module.
    const isModule = /^\s*(import|export)\b/m.test(code);
    return (await minifyJs(code, { ...options, module: isModule })).code ?? "";
  } catch (error) {
    const { line, col, message = String(error) } = error as { line?: number; col?: number; message?: string };
    const at = line ? { line, column: (col ?? 0) + 1 } : undefined;
    throw new ToolError(
      "invalid_input",
      at ? `The JavaScript cannot be read. It breaks at line ${at.line}, column ${at.column}.` : "The JavaScript cannot be read.",
      {
        fix: "Fix the syntax there. TypeScript and JSX have to be compiled first.",
        at,
        details: message.slice(0, 500),
      },
    );
  }
}

const QUOTED = `"(?:\\\\[\\s\\S]|[^"\\\\])*"|'(?:\\\\[\\s\\S]|[^'\\\\])*'|url\\(\\s*[^"'\\s)][^)]*\\)`;
const COMMENT = "/\\*[\\s\\S]*?\\*/";

/** Whether the CSS has nested rules or media ranges such as (width >= 600px). The library would drop those without a word. */
function isNewer(code: string): boolean {
  const open: boolean[] = [];
  let start = "";
  for (const [part] of code.matchAll(new RegExp(`${COMMENT}|${QUOTED}|[{};]|[^{};"'/u]+|[\\s\\S]`, "gi"))) {
    if (part.startsWith("/*")) continue;
    const rule = start.trim();
    if (/^[{};]$/.test(part) && open.includes(true) && (part === "{" || rule.startsWith("@"))) return true;
    if (part === "{") {
      if (/^@media\b[^]*[<>=]/i.test(rule)) return true;
      open.push(!rule.startsWith("@"));
    } else if (part === "}") open.pop();
    if (/^[{};]$/.test(part)) start = "";
    else start += part;
  }
  return false;
}

/** Takes out only comments and space, which is safe for any CSS. */
function squeeze(code: string, comments: boolean): string {
  const bare = code.replace(new RegExp(`(${QUOTED})|${COMMENT}`, "gi"), (whole, quoted: string | undefined, at: number) => {
    if (quoted || (comments && whole.startsWith("/*!"))) return whole;
    return /[\w-]/.test(code[at - 1] ?? "") && /[\w-]/.test(code[at + whole.length] ?? "") ? " " : "";
  });
  // The space after a colon goes, but not the one before it: "& :hover" is not "&:hover".
  const space = new RegExp(`(${QUOTED}|${COMMENT})|(?:\\s*;)+\\s*(?=\\})|\\s*([{};,])\\s*|(:)\\s+(?![;}])|\\s+`, "gi");
  return bare
    .replace(space, (whole, kept?: string, mark?: string, colon?: string) => kept ?? mark ?? colon ?? (whole.includes(";") ? "" : " "))
    .trim();
}

function css(code: string, comments: boolean, restructure: boolean): string {
  if (isNewer(code)) return squeeze(code, comments);
  try {
    return minifyCss(code, { comments: comments ? "exclamation" : false, restructure }).css;
  } catch (error) {
    throw new ToolError("invalid_input", "The CSS cannot be read.", {
      fix: "Check for a missing brace, quote or comment end.",
      details: error instanceof Error ? error.message.slice(0, 500) : undefined,
    });
  }
}

/** Space beside these tags never shows on the page. */
const BLOCKS = new Set(
  "address article aside base blockquote body br caption col colgroup dd details dialog div dl dt fieldset figcaption figure footer form h1 h2 h3 h4 h5 h6 head header hr html li link main meta nav ol optgroup option p section summary table tbody td tfoot th thead title tr ul !doctype".split(
    " ",
  ),
);
const RAW = new Set(["pre", "textarea", "script", "style"]);
const SPACE = /[ \t\r\n\f]+/g;

type Piece = { kind: "text"; text: string } | { kind: "tag"; name: string; text: string } | { kind: "comment"; text: string };

/** Where the tag that starts at `from` ends, skipping any ">" inside quotes. */
function tagEnd(html: string, from: number) {
  let quote = "";
  let last = "";
  for (let i = from + 1; i < html.length; i++) {
    const char = html[i];
    if (quote) {
      if (char === quote) quote = "";
    } else if (char === ">") return i + 1;
    // A quote only opens a value when it follows "=".
    else if ((char === '"' || char === "'") && last === "=") quote = char;
    if (!" \t\r\n\f".includes(char)) last = quote ? "" : char;
  }
  throw new ToolError("invalid_input", "A tag or a quoted value is never closed.", { fix: "Look for a missing > or quote." });
}

/** Closes up the space between attributes without touching their values. */
const tidyTag = (tag: string) =>
  tag
    .replace(/([ \t\r\n\f]*=[ \t\r\n\f]*)("[^"]*"|'[^']*'|[^ \t\r\n\f>]+)|[ \t\r\n\f]+/g, (_, equals: string | undefined, value: string) =>
      equals ? `=${value}` : " ",
    )
    .replace(/ >$/, ">");

async function html(code: string, settings: Settings): Promise<string> {
  const pieces: Piece[] = [];
  const opening = /<(?=[A-Za-z!/?])/g;
  let i = 0;
  while (i < code.length) {
    opening.lastIndex = i;
    const found = opening.exec(code);
    const start = found ? found.index : code.length;
    if (start > i) pieces.push({ kind: "text", text: code.slice(i, start) });
    if (!found) break;
    if (code.startsWith("<!--", start)) {
      const end = code.indexOf("-->", start + 4);
      if (end < 0) throw new ToolError("invalid_input", "A comment is never closed.", { fix: "Add --> where the comment ends." });
      i = end + 3;
      const text = code.slice(start, i);
      // Old conditional comments and server directives do something.
      if (settings.comments ? /^<!--(\[if|<!|#|!)/.test(text) : /^<!--(\[if|<!|#)/.test(text)) pieces.push({ kind: "comment", text });
      continue;
    }
    i = tagEnd(code, start);
    const tag = code.slice(start, i);
    const name = (/^<\/?([^\s/>]+)/.exec(tag)?.[1] ?? "").toLowerCase();
    pieces.push({ kind: "tag", name, text: tidyTag(tag) });
    if (!RAW.has(name) || tag.startsWith("</") || tag.endsWith("/>")) continue;

    const closing = new RegExp(`</${name}(?=[\\s/>])`, "ig");
    closing.lastIndex = i;
    const end = closing.exec(code)?.index ?? code.length;
    let inner = code.slice(i, end);
    if (name === "style" && inner.trim()) inner = css(inner, settings.comments, false);
    if (name === "script" && inner.trim()) {
      const type = /\stype\s*=\s*["']?([^"'\s>]+)/i.exec(tag)?.[1]?.toLowerCase();
      if (!type || /^(module|(text|application)\/(java|ecma)script)$/.test(type)) inner = await javascript(inner, settings);
      else if (/[/+]json$/.test(type) || type === "importmap") {
        try {
          inner = JSON.stringify(JSON.parse(inner)).replace(/</g, "\\u003c");
        } catch {
          // Left as written.
        }
      }
    }
    if (inner) pieces.push({ kind: "text", text: `\0${inner}` });
    i = end;
  }

  const block = (piece: Piece | undefined) => !piece || (piece.kind === "tag" && BLOCKS.has(piece.name));
  // Text that a comment split in two is one run of space again.
  const joined: Piece[] = [];
  for (const piece of pieces) {
    const before = joined.at(-1);
    if (piece.kind === "text" && before?.kind === "text" && piece.text[0] !== "\0" && before.text[0] !== "\0") before.text += piece.text;
    else joined.push({ ...piece });
  }
  return joined
    .map((piece, at) => {
      if (piece.kind !== "text") return piece.text;
      if (piece.text[0] === "\0") return piece.text.slice(1);
      let text = piece.text.replace(SPACE, " ");
      if (text[0] === " " && block(joined[at - 1])) text = text.slice(1);
      if (text.at(-1) === " " && block(joined[at + 1])) text = text.slice(0, -1);
      return text;
    })
    .join("");
}

export const run: RunTool = async (inputs, options) => {
  const source = String(inputs.code ?? "");
  if (!source.trim()) throw new ToolError("invalid_input", "There is no code to minify.", { fix: "Paste HTML, CSS or JavaScript." });
  if (source.length > LONGEST)
    throw new ToolError("too_large", "The code is longer than 1 million characters.", { fix: "Minify one file at a time." });
  const settings = { comments: Boolean(options.licenses), mangle: Boolean(options.mangle) };
  const output =
    options.language === "css"
      ? css(source, settings.comments, Boolean(options.merge))
      : options.language === "html"
        ? await html(source, settings)
        : await javascript(source, settings);

  const [before, after] = [byteLength(source), byteLength(output)];
  const change = Math.round((1 - after / before) * 100);
  return textOutput(output, [`${before.toLocaleString("en")} to ${count(after, "byte")}`, change >= 0 ? `${change}% smaller` : `${-change}% larger`]);
};

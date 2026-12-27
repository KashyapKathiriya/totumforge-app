import { parse as parseYaml, stringify as writeYaml } from "yaml";
import { ToolError, type RecordOutput, type RecordRow, type RunTool } from "../../core/contract";
import { parseJson } from "../../core/json";
import { count, textOutput } from "../../core/text";

const LONGEST = 500_000;

type Env = Map<string, string>;
interface Read {
  env: Env;
  repeated: Set<string>;
}

const fail = (message: string, fix: string, line?: number) =>
  new ToolError("invalid_input", message, { fix, at: line ? { line, column: 1 } : undefined });

const NAME = /^[^\s=#'"]+/;
const ESCAPES: Record<string, string> = { n: "\n", r: "\r", t: "\t", '"': '"', "\\": "\\" };

/** Reads .env lines, "export" lines and Docker env files. Nothing is expanded. */
function fromEnv(source: string, out: Read) {
  const text = source.replace(/\r\n?/g, "\n");
  let i = 0;
  let line = 1;
  const skipLine = () => {
    const end = text.indexOf("\n", i);
    i = end < 0 ? text.length : end + 1;
    line++;
  };
  while (i < text.length) {
    const blank = /[ \t]*(?:export[ \t]+)?/y;
    blank.lastIndex = i;
    blank.exec(text);
    i = blank.lastIndex;
    if (i >= text.length) break;
    if (text[i] === "\n" || text[i] === "#") {
      skipLine();
      continue;
    }
    const assign = /([^\s=#'"]+)[ \t]*=/y;
    assign.lastIndex = i;
    const found = assign.exec(text);
    if (!found) throw fail(`Line ${line} is not NAME=value.`, "Write one NAME=value on each line. Comments start with #.", line);
    i = assign.lastIndex;
    let value = "";
    const space = /[ \t]*/y;
    space.lastIndex = i;
    space.exec(text);
    if (text[space.lastIndex] === '"' || text[space.lastIndex] === "'") i = space.lastIndex;
    if (text[i] === '"' || text[i] === "'") {
      // Quoted pieces can be joined, as in the shell's 'it'\''s'.
      while (i < text.length && !/[ \t\n]/.test(text[i])) {
        const char = text[i];
        if (char === "\\") {
          value += text[i + 1] ?? "";
          i += 2;
          continue;
        }
        if (char !== '"' && char !== "'") {
          value += char;
          i++;
          continue;
        }
        const opened = line;
        for (i++; text[i] !== char; i++) {
          if (i >= text.length) throw fail(`The quote on line ${opened} is never closed.`, "Add the missing quote.", opened);
          if (text[i] === "\n") line++;
          if (char === '"' && text[i] === "\\" && text[i + 1] in ESCAPES) value += ESCAPES[text[++i]];
          else value += text[i];
        }
        i++;
      }
      const rest = /[ \t]*(?:#[^\n]*)?(?=\n|$)/y;
      rest.lastIndex = i;
      if (!rest.test(text)) throw fail(`There is text after the closing quote on line ${line}.`, "Put the whole value inside the quotes.", line);
    } else {
      const end = text.indexOf("\n", i);
      const raw = text.slice(i, end < 0 ? text.length : end);
      const comment = /(^|[ \t])#/.exec(raw);
      value = (comment ? raw.slice(0, comment.index) : raw).trim();
    }
    set(out, found[1], value);
    skipLine();
  }
}

function set(out: Read, name: string, value: string) {
  if (out.env.has(name)) out.repeated.add(name);
  out.env.set(name, value);
}

/** An object of values, or Compose's "environment" as a map or a list. */
function fromData(data: unknown, out: Read, kind: string) {
  let value = data as Record<string, unknown>;
  const services = value?.services as Record<string, { environment?: unknown }> | undefined;
  if (services && typeof services === "object") {
    const found = Object.values(services).filter((service) => service?.environment);
    if (found.length !== 1)
      throw fail("Pick one service: the file does not have exactly one with an environment.", "Paste only that service's environment block.");
    value = found[0].environment as Record<string, unknown>;
  } else if (value && typeof value === "object" && "environment" in value && typeof value.environment === "object")
    value = value.environment as Record<string, unknown>;

  if (Array.isArray(value)) {
    for (const item of value) {
      if (typeof item !== "string" || !NAME.test(item)) throw fail("A list must hold NAME=value lines.", "Write - NAME=value, as in Compose.");
      const at = item.indexOf("=");
      set(out, at < 0 ? item : item.slice(0, at), at < 0 ? "" : item.slice(at + 1));
    }
    return;
  }
  if (!value || typeof value !== "object") throw fail(`The ${kind} is not a set of names and values.`, "Use one object, such as PORT and its value.");
  for (const [name, item] of Object.entries(value)) {
    if (item && typeof item === "object")
      throw fail(`“${name}” holds a list or an object.`, "Environment values are single values. Flatten it first.");
    if (!NAME.test(name) || NAME.exec(name)![0] !== name)
      throw fail(`“${name.slice(0, 40)}” cannot be a variable name.`, "Remove spaces, quotes and = from it.");
    set(out, name, item === null ? "" : String(item));
  }
}

function read(source: string, format: string): Read & { format: string } {
  if (source.length > LONGEST) throw new ToolError("too_large", "The input is longer than 500,000 characters.", { fix: "Paste a smaller file." });
  const text = source.replace(/^\uFEFF/, "").trim();
  if (!text) throw fail("There is nothing to read.", "Paste a .env file, JSON or YAML.");
  const lines = text.split("\n").filter((l) => l.trim() && !l.trim().startsWith("#"));
  const chosen =
    format !== "auto"
      ? format
      : text.startsWith("{")
        ? "json"
        : /^\s*(?:export\s+)?[^\s=:#'"]+\s*=/.test(lines[0] ?? "")
          ? "env"
          : /^\s*(-\s|[^=]+:(\s|$))/.test(lines[0] ?? "")
            ? "yaml"
            : "env";
  const out: Read = { env: new Map(), repeated: new Set() };
  if (chosen === "env") fromEnv(text, out);
  else if (chosen === "json") {
    parseJson(text); // Reports the line of a mistake.
    // Read numbers as written, so that long ids keep every digit.
    fromData(
      JSON.parse(text.replace(/("(?:\\.|[^"\\])*")|-?\d[\d.eE+-]*/g, (whole, quoted: string | undefined) => quoted ?? `"${whole}"`)),
      out,
      "JSON",
    );
  } else {
    let data: unknown;
    try {
      // Every value stays the text that was written.
      data = parseYaml(text, { schema: "failsafe", merge: true });
    } catch (error) {
      const { linePos, message } = error as { linePos?: [{ line: number; col: number }]; message: string };
      throw new ToolError("invalid_input", "This is not valid YAML.", {
        fix: "Check the indentation and quotes.",
        at: linePos && { line: linePos[0].line, column: linePos[0].col },
        details: message.slice(0, 500),
      });
    }
    fromData(data, out, "YAML");
  }
  return { ...out, format: chosen };
}

const PLAIN = /^[\w./:@,+-]*$/;
const single = (value: string) => `'${value.replace(/'/g, "'\\''")}'`;
const envValue = (value: string) =>
  PLAIN.test(value)
    ? value
    : !/['\n\r]/.test(value)
      ? `'${value}'`
      : `"${value.replace(/\\/g, "\\\\").replace(/"/g, '\\"').replace(/\n/g, "\\n").replace(/\r/g, "\\r")}"`;

function write(env: Env, to: string): string {
  const all = [...env];
  const check = (test: RegExp, where: string) => {
    const bad = all.find(([name]) => !test.test(name));
    if (bad)
      throw fail(`“${bad[0].slice(0, 40)}” cannot be a variable name in ${where}.`, "Use letters, digits and underscores, starting with a letter.");
  };
  switch (to) {
    case "json":
      return JSON.stringify(Object.fromEntries(all), null, 2);
    case "yaml":
      // Kubernetes and others still read YAML 1.1, where a bare yes or 12:30 is not text.
      return writeYaml(Object.fromEntries(all), { lineWidth: 0, compat: "yaml-1.1" }).trimEnd();
    case "shell":
      check(/^[A-Za-z_]\w*$/, "a shell");
      return all.map(([name, value]) => `export ${name}=${single(value)}`).join("\n");
    case "compose":
      // Compose reads "$" as a variable unless it is doubled.
      return writeYaml(
        { environment: Object.fromEntries(all.map(([name, value]) => [name, value.replace(/\$/g, "$$$$")])) },
        { lineWidth: 0, defaultStringType: "QUOTE_DOUBLE", defaultKeyType: "PLAIN" },
      ).trimEnd();
    case "docker-run":
      return `docker run \\\n${all.map(([name, value]) => `  -e ${PLAIN.test(name) ? name : single(name)}=${PLAIN.test(value) ? value : single(value)} \\`).join("\n")}\n  IMAGE`;
    case "docker-env": {
      const long = all.find(([, value]) => /[\n\r]/.test(value));
      if (long) throw fail(`“${long[0]}” has more than one line, which a Docker env file cannot hold.`, "Use Compose or docker run instead.");
      // Docker takes everything after "=" as it stands, quotes included.
      return all.map(([name, value]) => `${name}=${value}`).join("\n");
    }
    default:
      return all.map(([name, value]) => `${name}=${envValue(value)}`).join("\n");
  }
}

export const run: RunTool = (inputs, options) => {
  const first = read(String(inputs.text ?? ""), String(options.from));

  if (options.action === "compare") {
    const second = read(String(inputs.other ?? ""), "auto");
    const rows: RecordRow[] = [];
    const show = (value: string) => (options.values ? value || "(empty)" : "(hidden)");
    let same = 0;
    for (const [name, value] of first.env) {
      const other = second.env.get(name);
      if (other === undefined) rows.push({ label: name, value: show(value), note: "only in the first", tone: "bad" });
      else if (other !== value) rows.push({ label: name, value: options.values ? `${show(value)} → ${show(other)}` : "(hidden)", note: "different" });
      else same++;
    }
    for (const [name, value] of second.env)
      if (!first.env.has(name)) rows.push({ label: name, value: show(value), note: "only in the second", tone: "bad" });
    const facts = [rows.length ? count(rows.length, "difference") : "No differences", `${same} the same`];
    if (!rows.length) rows.push({ label: "Result", value: "Both set the same names to the same values.", tone: "good" });
    const output: RecordOutput = { kind: "record", rows, facts };
    return output;
  }

  const facts = [count(first.env.size, "variable")];
  if (first.repeated.size) facts.push(`Repeated, last one kept: ${[...first.repeated].join(", ")}`);
  const to = String(options.to);
  return textOutput(write(first.env, to), facts, to === "json" ? "json" : "plain");
};

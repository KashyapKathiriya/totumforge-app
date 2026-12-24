import { ToolError } from "./contract";

export type Json = null | boolean | number | string | Json[] | { [key: string]: Json };

const position = (source: string, index: number) => {
  const before = source.slice(0, index).split("\n");
  return { line: before.length, column: before[before.length - 1].length + 1 };
};

/** Finds the first character that breaks the JSON grammar. Browsers word their own messages differently. */
export function findJsonError(source: string): { index: number; fix: string } {
  let i = 0;
  const fail = (fix: string, index = i): never => {
    throw { index, fix };
  };
  const space = () => {
    while (" \t\n\r".includes(source[i] ?? "x")) i++;
  };
  const string = () => {
    if (source[i] === "'") fail("Use double quotes around names and text.");
    if (source[i] === ",") fail("There is one comma too many. Remove this one.");
    if (source[i] !== '"') fail("Put double quotes around this name.");
    const start = i++;
    while (source[i] !== '"') {
      if (i >= source.length || source[i] === "\n") fail("This text is never closed. Add the missing quote.", start);
      if (source[i] < " ") fail("Replace this character with an escape, such as \\t for a tab.");
      if (source[i] === "\\") {
        const escape = /^\\(?:["\\/bfnrt]|u[\da-fA-F]{4})/.exec(source.slice(i, i + 6));
        if (!escape) fail("Write a single backslash as \\\\.");
        i += escape![0].length;
      } else i++;
    }
    i++;
  };
  const list = (close: string, item: () => void) => {
    i++;
    space();
    if (source[i] === close) return void i++;
    for (;;) {
      item();
      space();
      if (source[i] === close) return void i++;
      if (source[i] !== ",") fail(i >= source.length ? `Add the missing ${close} at the end.` : "Add a comma before this point.");
      const comma = i++;
      space();
      if (source[i] === close) fail("Remove this comma. JSON does not allow one before a closing bracket.", comma);
    }
  };
  const value = () => {
    space();
    const char = source[i];
    if (char === "{")
      list("}", () => {
        string();
        space();
        if (source[i] !== ":") fail("Add a colon after this name.");
        i++;
        value();
      });
    else if (char === "[") list("]", value);
    else if (char === '"' || char === "'") string();
    else {
      const token = /^(?:true|false|null|-?(?:0|[1-9]\d*)(?:\.\d+)?(?:[eE][+-]?\d+)?)(?![\w.])/.exec(source.slice(i, i + 400));
      if (char === ",") fail("There is one comma too many. Remove this one.");
      if (!token) fail(char === undefined ? "Something is missing at the end." : "Use text in double quotes, a number, true, false or null.");
      i += token![0].length;
    }
  };
  try {
    value();
    space();
    if (i < source.length) fail("Remove everything after the end of the JSON value.");
  } catch (error) {
    if (error && typeof error === "object" && "index" in error) return error as { index: number; fix: string };
    throw error;
  }
  return { index: 0, fix: "Check the start of the text." };
}

export function parseJson(source: string): Json {
  const clean = source.replace(/^\uFEFF/, "");
  try {
    return JSON.parse(clean) as Json;
  } catch (error) {
    let found = { index: 0, fix: "" };
    try {
      found = findJsonError(clean);
    } catch {
      // Nested too deeply to walk. The plain message still helps.
    }
    const at = position(clean, found.index);
    throw new ToolError("invalid_input", `This is not valid JSON. It breaks at line ${at.line}, column ${at.column}.`, {
      fix: found.fix,
      at,
      details: error instanceof Error ? error.message : undefined,
    });
  }
}

export function sortKeys(value: Json): Json {
  if (Array.isArray(value)) return value.map(sortKeys);
  if (value && typeof value === "object")
    return Object.fromEntries(
      Object.keys(value)
        .sort()
        .map((key) => [key, sortKeys(value[key])]),
    );
  return value;
}

/** True when a whole number is longer than JavaScript can hold, such as a 19-digit id. */
export const losesPrecision = (source: string) =>
  (source.replace(/"(?:\\.|[^"\\])*"/g, '""').match(/-?\d{16,}(?![\d.eE])/g) ?? []).some((n) => String(Number(n)) !== n);

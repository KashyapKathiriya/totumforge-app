import { format, type SqlLanguage } from "sql-formatter";
import { ToolError, type RunTool } from "../../core/contract";
import { byteLength, count, textOutput } from "../../core/text";

const LONGEST = 500_000;

/** Makes SQL short without reading it: comments go, and runs of space become one. */
function minify(sql: string, dialect: string): string {
  const mysql = dialect === "mysql" || dialect === "mariadb";
  const slashes = mysql || ["bigquery", "clickhouse", "hive", "spark", "snowflake"].includes(dialect);
  const nests = ["postgresql", "transactsql", "duckdb"].includes(dialect);
  const unclosed = (what: string, at: number) => {
    const before = sql.slice(0, at).split("\n");
    return new ToolError("invalid_input", `${what} is never closed.`, {
      fix: "Add the missing end.",
      at: { line: before.length, column: before.at(-1)!.length + 1 },
    });
  };
  let out = "";
  let space = false;
  /** T-SQL wants GO on a line of its own. */
  let needLine = false;
  const add = (text: string) => {
    if (needLine) out += "\n";
    // Two texts in a row are one text only when a line break is between them.
    else if (space && out.endsWith("'") && text.startsWith("'")) out += "\n";
    else if (space && out && !/[(,;]$/.test(out) && !/^[),;]/.test(text)) out += " ";
    out += text;
    space = needLine = false;
  };
  let i = 0;
  while (i < sql.length) {
    const char = sql[i];
    const two = sql.slice(i, i + 2);
    if (/\s/.test(char)) {
      space = true;
      i++;
    } else if ((two === "--" && (!mysql || /^--(\s|$)/.test(sql.slice(i, i + 3)))) || (char === "#" && (mysql || dialect === "bigquery"))) {
      const end = sql.indexOf("\n", i);
      i = end < 0 ? sql.length : end;
      space = true;
    } else if (two === "/*") {
      let depth = 1;
      let j = i + 2;
      while (depth && j < sql.length) {
        if (sql.startsWith("*/", j)) {
          depth--;
          j += 2;
        } else if (nests && sql.startsWith("/*", j)) {
          depth++;
          j += 2;
        } else j++;
      }
      if (depth) throw unclosed("A comment", i);
      // Hints and MySQL's version comments change how the query runs.
      if (sql[i + 2] === "+" || (mysql && sql[i + 2] === "!")) add(sql.slice(i, j));
      else space = true;
      i = j;
    } else if (char === "'" || char === '"' || char === "`" || (char === "[" && dialect === "transactsql")) {
      const close = char === "[" ? "]" : char;
      const escapes = char !== "`" && char !== "[" && (slashes || /(^|[^\w])[eE]$/.test(sql.slice(Math.max(0, i - 2), i)));
      let j = i + 1;
      for (;;) {
        if (j >= sql.length) throw unclosed("A quoted part", i);
        if (escapes && sql[j] === "\\") j += 2;
        else if (sql[j] === close) {
          if (sql[j + 1] !== close) break;
          j += 2;
        } else j++;
      }
      add(sql.slice(i, j + 1));
      i = j + 1;
    } else {
      const dollar = char === "$" && !/[\w$]/.test(sql[i - 1] ?? "") ? /^\$(?:[A-Za-z_]\w*)?\$/.exec(sql.slice(i, i + 80)) : null;
      if (dollar) {
        const end = sql.indexOf(dollar[0], i + dollar[0].length);
        if (end < 0) throw unclosed("A dollar-quoted part", i);
        add(sql.slice(i, end + dollar[0].length));
        i = end + dollar[0].length;
        continue;
      }
      const go = dialect === "transactsql" ? /^GO[ \t]*(?:\d+[ \t]*)?(?=\r?\n|$)/i.exec(sql.slice(i, i + 40)) : null;
      if (go && !sql.slice(sql.lastIndexOf("\n", i) + 1, i).trim()) {
        if (out) needLine = true;
        add(go[0].trim());
        needLine = true;
        i += go[0].length;
        continue;
      }
      const word = /^\w+/.exec(sql.slice(i, i + 200))?.[0] ?? char;
      add(word);
      i += word.length;
    }
  }
  return out;
}

export const run: RunTool = (inputs, options) => {
  const source = String(inputs.sql ?? "");
  if (!source.trim()) throw new ToolError("invalid_input", "There is no SQL.", { fix: "Paste a query." });
  if (source.length > LONGEST) throw new ToolError("too_large", "The SQL is longer than 500,000 characters.", { fix: "Format a smaller script." });
  const dialect = String(options.dialect);

  let output: string;
  if (options.minify) output = minify(source, dialect);
  else {
    try {
      output = format(source, {
        language: dialect as SqlLanguage,
        keywordCase: options.keywords as "upper" | "lower" | "preserve",
        useTabs: options.indent === "tab",
        tabWidth: options.indent === "4" ? 4 : 2,
      });
    } catch (error) {
      const message = error instanceof Error ? error.message : String(error);
      const found = /line (\d+) column (\d+)/.exec(message);
      const at = found ? { line: Number(found[1]), column: Number(found[2]) } : undefined;
      throw new ToolError(
        "invalid_input",
        at ? `The SQL cannot be read. It breaks at line ${at.line}, column ${at.column}.` : "The SQL cannot be read.",
        {
          fix: "Check the dialect, then look for a missing quote or bracket.",
          at,
          details: message.slice(0, 500),
        },
      );
    }
  }
  const facts = options.minify
    ? [`${byteLength(source).toLocaleString("en")} to ${count(byteLength(output), "byte")}`]
    : [count(output.split("\n").length, "line")];
  return textOutput(output, facts);
};

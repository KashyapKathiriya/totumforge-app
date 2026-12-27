import { ToolError, type RunTool } from "../../core/contract";
import { count, textOutput } from "../../core/text";

/** Reads cells split by tabs, commas or semicolons, with quotes as spreadsheets write them. */
function parse(text: string): string[][] {
  const first = text.slice(0, text.indexOf("\n") >>> 0).replace(/"[^"]*"/g, "");
  const separator = ["\t", ",", ";"].find((mark) => first.includes(mark)) ?? ",";
  const rows: string[][] = [[]];
  let cell = "";
  let quoted = false;
  for (let i = 0; i < text.length; i++) {
    const c = text[i];
    if (quoted) {
      if (c !== '"') cell += c;
      else if (text[i + 1] === '"') cell += text[++i];
      else quoted = false;
    } else if (c === '"' && !cell.trim()) [quoted, cell] = [true, ""];
    else if (c === separator) {
      rows.at(-1)!.push(cell.trim());
      cell = "";
    } else if (c === "\n") {
      rows.at(-1)!.push(cell.trim());
      rows.push([]);
      cell = "";
    } else cell += c;
  }
  if (quoted)
    throw new ToolError("invalid_input", "A quoted cell is never closed.", { fix: 'Close the quote, and write a quote inside a cell as two ("").' });
  rows.at(-1)!.push(cell.trim());
  return rows.filter((row) => row.some(Boolean));
}

const HTML: Record<string, string> = { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" };
const LATEX: Record<string, string> = { "\\": "\\textbackslash{}", "~": "\\textasciitilde{}", "^": "\\textasciicircum{}" };
const oneLine = (cell: string) => cell.replace(/\n/g, " ");

export const run: RunTool = (inputs, options) => {
  const rows = parse(String(inputs.cells ?? "").replace(/\r\n?/g, "\n"));
  if (rows.length > 5000) throw new ToolError("too_large", "Tables up to 5,000 rows fit here.", { fix: "Convert it in smaller parts." });
  const columns = Math.max(0, ...rows.map((row) => row.length));
  const full = rows.map((row) => Array.from({ length: columns }, (_, i) => row[i] ?? ""));
  const header = Boolean(options.header) && full.length > 0;
  const facts = [count(full.length - (header ? 1 : 0), "row"), count(columns, "column")];
  if (!columns) return textOutput("", facts);

  if (options.to === "html") {
    const line = (row: string[], tag: string) =>
      `    <tr>${row.map((c) => `<${tag}>${c.replace(/[&<>"]/g, (x) => HTML[x]).replace(/\n/g, "<br>")}</${tag}>`).join("")}</tr>`;
    const head = header ? `  <thead>\n${line(full[0], "th")}\n  </thead>\n` : "";
    const body = full.slice(header ? 1 : 0).map((row) => line(row, "td"));
    return textOutput(`<table>\n${head}  <tbody>\n${body.join("\n")}\n  </tbody>\n</table>`, facts);
  }
  if (options.to === "latex") {
    const escape = (c: string) => oneLine(c).replace(/[\\~^&%$#_{}]/g, (x) => LATEX[x] ?? `\\${x}`);
    const lines = full.map((row) => `${row.map(escape).join(" & ")} \\\\`);
    if (header) lines.splice(1, 0, "\\hline");
    return textOutput(`\\begin{tabular}{${"l".repeat(columns)}}\n${lines.join("\n")}\n\\end{tabular}`, facts);
  }

  const markdown = options.to === "markdown";
  const cells = full.map((row) => row.map((c) => (markdown ? oneLine(c).replace(/\|/g, "\\|") : oneLine(c))));
  const length = (c: string) => [...c].length;
  const widths = Array.from({ length: columns }, (_, i) => cells.reduce((w, row) => Math.max(w, length(row[i])), 3));
  const pad = (row: string[]) => row.map((c, i) => c + " ".repeat(widths[i] - length(c)));
  const dashes = widths.map((w) => "-".repeat(w));
  if (markdown) {
    const line = (row: string[]) => `| ${pad(row).join(" | ")} |`;
    // Markdown always has a heading row, so without one it is left empty.
    const top = header ? cells[0] : Array<string>(columns).fill("");
    return textOutput([line(top), line(dashes), ...cells.slice(header ? 1 : 0).map(line)].join("\n"), facts);
  }
  const lines = cells.map((row) => pad(row).join("  ").trimEnd());
  if (header) lines.splice(1, 0, dashes.join("  "));
  return textOutput(lines.join("\n"), facts);
};

import { ToolError, type RecordRow, type RunTool } from "../../core/contract";
import { count } from "../../core/text";

/** Breaks long lines at spaces. Code blocks and long words stay whole. */
function wrap(text: string, width = 72): string {
  let code = false;
  return text
    .replace(/\r\n?/g, "\n")
    .trim()
    .split("\n")
    .map((line) => {
      if (line.startsWith("```")) code = !code;
      if (code || line.length <= width || /^(```| {4}|\t)/.test(line)) return line.trimEnd();
      const bullet = /^\s*(?:[-*]|\d+\.)\s+/.exec(line)?.[0] ?? "";
      const lines: string[] = [];
      let current = bullet;
      for (const word of line.slice(bullet.length).split(/\s+/).filter(Boolean)) {
        if (current.trim() && current !== bullet && current.length + 1 + word.length > width) {
          lines.push(current);
          current = " ".repeat(bullet.length) + word;
        } else current += current === "" || current.endsWith(" ") ? word : ` ${word}`;
      }
      return [...lines, current].join("\n");
    })
    .join("\n");
}

const slug = (text: string) =>
  text
    .normalize("NFKD")
    // Only accents on letters such as é go. Marks of other scripts are part of the letter.
    .replace(/[\u0300-\u036f]/g, "")
    .normalize("NFC")
    .toLowerCase()
    .replace(/['’]/g, "")
    .replace(/[^\p{L}\p{M}\p{N}]+/gu, "-")
    .replace(/^-+|-+$/g, "");

/** Cuts at a word, so that the branch name stays readable. */
function shorten(text: string, width: number): string {
  if (text.length <= width) return text;
  const cut = text.slice(0, width + 1);
  const at = cut.lastIndexOf("-");
  return (at > 0 ? cut.slice(0, at) : cut.slice(0, width)).replace(/-+$/, "");
}

const quote = (text: string) => `'${text.replace(/'/g, "'\\''")}'`;

export const run: RunTool = (inputs, options) => {
  let summary = String(inputs.summary ?? "").trim();
  if (summary.length > 1000 || String(inputs.body ?? "").length > 20_000 || String(inputs.breaking ?? "").length > 5000)
    throw new ToolError("too_large", "This is too long for a commit message.", { fix: "Keep the summary to one line and shorten the body." });
  if (/\n/.test(summary)) throw new ToolError("invalid_input", "The summary must be one line.", { fix: "Move the details into the body." });
  // A summary that already starts with "feat:" would get the type twice.
  summary = summary
    .replace(/^(feat|fix|docs|style|refactor|perf|test|build|ci|chore|revert)(\([^)]*\))?!?:\s*/i, "")
    .replace(/(?<!\.)\.$/, "")
    .trim();
  if (!summary) throw new ToolError("invalid_input", "There is no summary.", { fix: "Say what changed, such as “add dark theme”." });
  // Lowers a leading capital, but not a name such as "README" or "OAuth".
  if (options.lowercase && /^\p{Lu}[\p{Ll}]*(\s|$)/u.test(summary)) summary = summary[0].toLowerCase() + summary.slice(1);

  const type = String(options.type);
  const scope = String(options.scope)
    .trim()
    .replace(/[()\r\n:]/g, "")
    .trim();
  const body = String(inputs.body ?? "").trim();
  const breaking = String(inputs.breaking ?? "")
    .trim()
    .replace(/^BREAKING[ -]CHANGE:\s*/i, "");
  const issue = String(options.issue).trim();

  const subject = `${type}${scope ? `(${scope})` : ""}${breaking ? "!" : ""}: ${summary}`;
  const parts = [subject];
  if (body) parts.push(wrap(body));
  const footers: string[] = [];
  if (breaking) footers.push(wrap(`BREAKING CHANGE: ${breaking.replace(/\s*\n\s*/g, " ")}`));
  const ticket = issue.replace(/^#/, "");
  if (ticket) footers.push(`${options.link === "refs" ? "Refs" : "Closes"}: ${/^\d+$/.test(ticket) ? `#${ticket}` : ticket}`);
  if (footers.length) parts.push(footers.join("\n"));
  const message = parts.join("\n\n");

  const words = shorten([slug(ticket), slug(scope), slug(summary)].filter(Boolean).join("-"), 48);
  const branch = `${type}/${words || "change"}`;
  const long = subject.length > 72;
  const rows: RecordRow[] = [
    { label: "Message", value: message },
    {
      label: "Subject length",
      value: `${subject.length} characters`,
      note: long ? "Over 72" : subject.length > 50 ? "Over 50, still fine" : undefined,
      tone: long ? "bad" : "good",
    },
    { label: "Branch name", value: branch },
    { label: "Commit command", value: `git commit ${parts.map((part) => `-m ${quote(part)}`).join(" ")}` },
    { label: "Branch command", value: `git switch -c ${quote(branch)}` },
  ];
  return { kind: "record", rows, facts: [count(message.split("\n").length, "line"), breaking ? "Breaking change" : "Conventional Commits"] };
};

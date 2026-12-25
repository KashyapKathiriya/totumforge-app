import { ToolError, type OptionValues, type RunTool } from "../../core/contract";
import { count, textOutput } from "../../core/text";

const TRACKING = /^(utm_\w+|fbclid|gclid|dclid|gbraid|wbraid|msclkid|yclid|twclid|ttclid|igshid|mc_cid|mc_eid|_ga|_gl|_hsenc|_hsmi|mkt_tok)$/i;
const TAGS = [
  ["utm_source", "source"],
  ["utm_medium", "medium"],
  ["utm_campaign", "campaign"],
  ["utm_term", "term"],
  ["utm_content", "content"],
  ["utm_id", "id"],
] as const;
const MOST = 5000;

const nameOf = (pair: string) => new URLSearchParams(pair).keys().next().value ?? "";

function tags(options: OptionValues): [string, string][] {
  return TAGS.flatMap(([name, id]): [string, string][] => {
    let value = String(options[id]).trim();
    if (options.lowercase) value = value.toLowerCase();
    if (options.underscores) value = value.replace(/\s+/g, "_");
    return value ? [[name, value]] : [];
  });
}

export const run: RunTool = (inputs, options) => {
  const lines = String(inputs.urls ?? "").split("\n");
  const wanted = tags(options);
  const names = new Set(wanted.map(([name]) => name));
  let links = 0;
  let removed = 0;

  const written = lines.map((line, index) => {
    const typed = line.trim();
    if (!typed) return "";
    if (++links > MOST)
      throw new ToolError("too_large", `There are more than ${MOST.toLocaleString("en")} links.`, { fix: "Split the list into smaller parts." });
    const text = /^https?:\/\//i.test(typed) ? typed : `https://${typed}`;
    const url = /\s/.test(typed) || /^[a-z][a-z\d+.-]*:(?!\d)/i.test(typed.replace(/^https?:\/\//i, "")) ? null : URL.parse(text);
    if (!url || (!url.hostname.includes(".") && url.hostname !== "localhost"))
      throw new ToolError("invalid_input", `Line ${index + 1} is not a web link.`, {
        fix: "Write one address on each line, such as https://example.com/page.",
        at: { line: index + 1, column: 1 },
      });
    // Cuts the pairs out of the text, so that the others stay as written.
    const old = url.search.slice(1).split("&").filter(Boolean);
    const kept = old.filter((pair) => {
      const name = nameOf(pair);
      return options.strip ? !TRACKING.test(name) : !names.has(name.toLowerCase());
    });
    removed += old.length - kept.length;
    url.search = [...kept, ...wanted.map(([name, value]) => `${name}=${encodeURIComponent(value.toWellFormed())}`)].join("&");
    return url.href;
  });

  if (!links) throw new ToolError("invalid_input", "There are no links.", { fix: "Paste one or more addresses, one on each line." });
  const facts = [count(links, "link")];
  facts.push(wanted.length ? `${count(wanted.length, "tag")} added` : "No tags filled in");
  if (removed) facts.push(`${removed} old removed`);
  if (wanted.length && !(names.has("utm_source") && names.has("utm_medium") && names.has("utm_campaign")))
    facts.push("Set source, medium and campaign");
  return { ...textOutput(written.join("\n").trim(), facts), wrap: true };
};

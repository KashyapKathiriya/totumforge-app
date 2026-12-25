import { ToolError, type RunTool } from "../../core/contract";
import { count, recordOutput } from "../../core/text";

const TRACKING = /^(utm_\w+|fbclid|gclid|dclid|gbraid|wbraid|msclkid|yclid|twclid|ttclid|igshid|mc_cid|mc_eid|_ga|_gl|_hsenc|_hsmi|mkt_tok)$/i;
const readable = (text: string) => {
  try {
    return decodeURI(text);
  } catch {
    return text;
  }
};

export const run: RunTool = (inputs, options) => {
  const typed = String(inputs.url ?? "").trim();
  // "example.com/a" is a link too.
  const text = /^[a-z][a-z\d+.-]*:/i.test(typed) && !/^[\w.-]+:\d/.test(typed) ? typed : `https://${typed}`;
  const url = typed && !/\s/.test(typed) ? URL.parse(text) : null;
  if (!url || (/^https?:$/.test(url.protocol) && !url.hostname.includes(".") && url.hostname !== "localhost"))
    throw new ToolError("invalid_input", "This is not a link.", { fix: "Paste one address, such as https://example.com/page." });

  const parameters = [...url.searchParams];
  let removed = 0;
  const clean = new URL(url);
  if (options.strip) {
    // Cuts the pairs out of the text, so that the others stay as written.
    const kept = url.search
      .slice(1)
      .split("&")
      .filter((pair) => !TRACKING.test(new URLSearchParams(pair).keys().next().value ?? ""));
    removed = url.search.slice(1).split("&").length - kept.length;
    clean.search = kept.join("&");
  }

  const rows: [string, string][] = [
    ["Protocol", url.protocol.slice(0, -1)],
    ["User", url.username],
    ["Password", url.password],
    ["Host", url.hostname],
    ["Port", url.port],
    ["Path", readable(url.pathname)],
    ...parameters.map(([name, value]): [string, string] => [`? ${name}`, value]),
    ["Fragment", readable(url.hash.slice(1))],
  ];
  if (removed) rows.push(["Clean link", clean.href]);
  const facts = [count(parameters.length, "parameter")];
  if (removed) facts.push(`${removed} tracking removed`);
  return recordOutput(
    rows.filter(([, value]) => value !== ""),
    facts,
  );
};

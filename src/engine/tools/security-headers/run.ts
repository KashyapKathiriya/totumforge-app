import { ToolError, type OptionValues, type RunTool } from "../../core/contract";
import { count, textOutput } from "../../core/text";
import { explain } from "./explain";

function build(sources: string, options: OptionValues): [string, string][] {
  const words = sources.split(/[\s,]+/).filter(Boolean);
  const extra = words.filter((word) => !/^'?(self|none)'?$/i.test(word));
  for (const word of extra)
    if (!/^((https?|wss?):\/\/)?(\*\.)?[a-z\d-]+(\.[a-z\d-]+)+(:\d+)?(\/[\w./~%-]*)?$/i.test(word))
      throw new ToolError("invalid_input", `“${word.slice(0, 60)}” is not a site address.`, {
        fix: "Write addresses such as https://cdn.example.com, or the word self.",
      });
  const list = ["'self'", ...extra].join(" ");
  const inline = options.inlineStyles ? " 'unsafe-inline'" : "";
  const policy = [
    "default-src 'self'",
    `script-src ${list}`,
    `style-src ${list}${inline}`,
    `img-src ${list} data:`,
    `font-src ${list}`,
    `connect-src ${list}`,
    "object-src 'none'",
    "base-uri 'self'",
    "form-action 'self'",
    `frame-ancestors ${options.framing === "none" ? "'none'" : "'self'"}`,
    "upgrade-insecure-requests",
  ].join("; ");
  const headers: [string, string][] = [[options.reportOnly ? "Content-Security-Policy-Report-Only" : "Content-Security-Policy", policy]];
  const age = Number(options.hsts);
  if (age) {
    const preload = options.preload && age >= 31_536_000;
    headers.push([
      "Strict-Transport-Security",
      `max-age=${age}${options.subdomains || preload ? "; includeSubDomains" : ""}${preload ? "; preload" : ""}`,
    ]);
  }
  headers.push(
    ["X-Content-Type-Options", "nosniff"],
    ["X-Frame-Options", options.framing === "none" ? "DENY" : "SAMEORIGIN"],
    ["Referrer-Policy", String(options.referrer)],
    ["Permissions-Policy", "camera=(), microphone=(), geolocation=(), payment=(), usb=()"],
    ["Cross-Origin-Opener-Policy", "same-origin"],
  );
  return headers;
}

export const run: RunTool = (inputs, options) => {
  if (options.mode === "explain") {
    const text = String(inputs.headers ?? "");
    if (text.length > 100_000) throw new ToolError("too_large", "That is too much text.", { fix: "Paste only the response headers." });
    const found = explain(text);
    if (!found.length) throw new ToolError("invalid_input", "No headers were found.", { fix: "Paste lines such as X-Frame-Options: DENY." });
    const blocks = found.map(({ name, value, about, warnings }) =>
      [`${name}: ${value}`, about, ...warnings.map((warning) => `! ${warning}`)].join("\n"),
    );
    const total = found.reduce((sum, item) => sum + item.warnings.length, 0);
    const present = new Set(found.map((item) => item.name.toLowerCase()));
    const missing = ["Content-Security-Policy", "Strict-Transport-Security", "X-Content-Type-Options", "Referrer-Policy"].filter(
      (name) => !present.has(name.toLowerCase()),
    );
    if (missing.length) blocks.push(`Not in what you pasted: ${missing.join(", ")}`);
    return { ...textOutput(blocks.join("\n\n"), [count(found.length, "header"), count(total, "warning")]), wrap: true };
  }
  const headers = build(String(inputs.sources ?? ""), options);
  const quoted = (value: string) => `"${value}"`;
  const written: Record<string, () => string> = {
    plain: () => headers.map(([n, v]) => `${n}: ${v}`).join("\n"),
    nginx: () => headers.map(([n, v]) => `add_header ${n} ${quoted(v)} always;`).join("\n"),
    apache: () => headers.map(([n, v]) => `Header always set ${n} ${quoted(v)}`).join("\n"),
    file: () => ["/*", ...headers.map(([n, v]) => `  ${n}: ${v}`)].join("\n"),
    next: () =>
      JSON.stringify(
        headers.map(([key, value]) => ({ key, value })),
        null,
        2,
      ),
  };
  return { ...textOutput(written[String(options.format)](), [count(headers.length, "header"), "Test before you rely on them"]), wrap: true };
};

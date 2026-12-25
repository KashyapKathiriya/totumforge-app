import type { RunTool } from "../../core/contract";
import { count, textOutput } from "../../core/text";

export const run: RunTool = (_, options) => {
  const size = Number(options.bytes);
  const total = Number(options.count);
  const name = String(options.name).trim().replace(/[^\w]/g, "_") || "SECRET_KEY";
  const lines = Array.from({ length: total }, (_unused, i) => {
    const bytes = crypto.getRandomValues(new Uint8Array(size));
    if (options.format === "hex") return [...bytes].map((b) => b.toString(16).padStart(2, "0")).join("");
    const base64 = btoa(String.fromCharCode(...bytes));
    if (options.format === "base64") return base64;
    const safe = base64.replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
    return options.format === "env" ? `${name}${total > 1 ? `_${i + 1}` : ""}=${safe}` : safe;
  });
  return { ...textOutput(lines.join("\n"), [`${size * 8} bits each`, count(total, "secret")]), wrap: true };
};

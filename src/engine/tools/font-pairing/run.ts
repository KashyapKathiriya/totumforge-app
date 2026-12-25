import type { RunTool } from "../../core/contract";
import { escapeXml, svgOutput } from "../../core/svg-doc";
import { textOutput } from "../../core/text";
import { PAIRS, STACKS } from "./fonts";

/** A typed name becomes a safe, quoted family in front of a fallback. */
function family(choice: string, typed: string): string {
  const stack = STACKS[choice].css;
  const name = typed
    .replace(/[^\p{L}\p{N} _-]/gu, "")
    .trim()
    .slice(0, 60);
  return name ? `"${name}", ${stack}` : stack;
}

export const run: RunTool = (_, options) => {
  const pair = PAIRS[String(options.pair)];
  const [headingKey, bodyKey] = pair ? [pair.heading, pair.body] : [String(options.heading), String(options.body)];
  const heading = family(headingKey, String(options.headingName));
  const body = family(bodyKey, String(options.bodyName));
  const facts = [`${STACKS[headingKey].label} with ${STACKS[bodyKey].label}`, "Fonts that are missing fall back"];

  if (options.output === "svg") {
    const title = String(options.title).trim().slice(0, 40) || "Measure twice, cut once";
    const lines = [
      "Good type is quiet. It lets the words do the work,",
      "with room to breathe and a clear order of sizes.",
      "0123456789 — AaBbCcDdEeFfGg",
    ];
    const text = lines.map((line, i) => `<text x="32" y="${140 + i * 30}">${escapeXml(line)}</text>`).join("");
    return svgOutput(
      "font-pairing.svg",
      640,
      250,
      `<rect width="100%" height="100%" fill="#fff"/><text x="32" y="76" font-family="${escapeXml(heading)}" font-size="40" font-weight="700" fill="#111">${escapeXml(title)}</text><g font-family="${escapeXml(body)}" font-size="18" fill="#333">${text}</g>`,
      facts,
    );
  }
  return textOutput(
    `:root {\n  --font-heading: ${heading};\n  --font-body: ${body};\n}\n\nbody {\n  font-family: var(--font-body);\n  line-height: 1.6;\n}\n\nh1, h2, h3, h4 {\n  font-family: var(--font-heading);\n  line-height: 1.2;\n}`,
    facts,
  );
};

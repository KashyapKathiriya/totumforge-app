import type { DetectTool } from "../../core/contract";

export const detect: DetectTool = (text) =>
  /^(#([\da-f]{3,4}|[\da-f]{6}|[\da-f]{8})|(rgb|hsl|hwb|lab|lch|oklab|oklch|cmyk)a?\([^()]+\))$/i.test(text)
    ? { score: 95, why: "This is a color" }
    : null;

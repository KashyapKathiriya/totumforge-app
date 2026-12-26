import { defineTool } from "../../core/contract";
import { SAMPLE_FONT } from "./sample-font";

export default defineTool({
  slug: "font-inspector",
  ref: "DSN-11",
  name: "Font inspector",
  description: "See a font’s characters, features and license",
  category: "design",
  aliases: ["ttf", "otf", "woff", "font metadata", "glyphs", "variable font", "opentype"],
  layout: "transform",
  network: "none",
  limits: "Fonts up to 30 MB",
  inputs: [
    {
      id: "font",
      kind: "text",
      label: "Font",
      placeholder: "Open a TTF, OTF or WOFF file",
      sample: SAMPLE_FONT,
      format: "wrap",
      acceptsFile: true,
      keepFile: true,
    },
  ],
  options: [],
});

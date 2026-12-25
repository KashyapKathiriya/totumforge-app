import { defineTool, type Option } from "../../core/contract";

const size = (id: string, label: string, value: number, min: number, max: number): Option => ({
  id,
  type: "range",
  label,
  default: value,
  min,
  max,
  unit: "px",
  typed: true,
});

export default defineTool({
  slug: "css-units",
  ref: "DSN-16",
  name: "CSS unit converter",
  description: "Convert px, rem, em, vw and build clamp()",
  category: "design",
  aliases: ["px to rem", "rem to px", "clamp", "viewport units", "em"],
  layout: "transform",
  network: "none",
  inputs: [{ id: "value", kind: "text", label: "Value", placeholder: "24px, 1.5rem or 16px 24px", sample: "24px", field: "text" }],
  options: [
    size("root", "Root font size", 16, 1, 100),
    size("parent", "Parent font size", 16, 1, 1000),
    size("width", "Screen width", 1440, 100, 10000),
    size("height", "Screen height", 900, 100, 10000),
    { ...size("narrow", "Narrowest width for clamp", 360, 100, 5000), advanced: true },
    { ...size("wide", "Widest width for clamp", 1280, 100, 10000), advanced: true },
  ],
  commands: [{ name: "rem" }],
});

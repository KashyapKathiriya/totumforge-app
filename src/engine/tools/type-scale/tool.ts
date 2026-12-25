import { defineTool } from "../../core/contract";

const ratios = [
  { value: "1.067", label: "Minor second, 1.067" },
  { value: "1.125", label: "Major second, 1.125" },
  { value: "1.2", label: "Minor third, 1.2" },
  { value: "1.25", label: "Major third, 1.25" },
  { value: "1.333", label: "Perfect fourth, 1.333" },
  { value: "1.414", label: "Augmented fourth, 1.414" },
  { value: "1.5", label: "Perfect fifth, 1.5" },
  { value: "1.618", label: "Golden ratio, 1.618" },
  { value: "custom", label: "My own" },
];
const fluid = { option: "fluid", is: [true] };

export default defineTool({
  slug: "type-scale",
  ref: "DSN-10",
  name: "Type scale",
  description: "Make font sizes by ratio, fixed or fluid",
  category: "design",
  aliases: ["font size scale", "fluid typography", "clamp generator", "modular scale"],
  layout: "generator",
  network: "none",
  inputs: [],
  options: [
    { id: "base", type: "range", label: "Base size", default: 16, min: 8, max: 40, unit: "px" },
    { id: "ratio", type: "choice", label: "Ratio", default: "1.2", choices: ratios },
    { id: "fluid", type: "switch", label: "Grow with the screen", default: true },
    { id: "wideBase", type: "range", label: "Base on wide screens", default: 18, min: 8, max: 48, unit: "px", when: fluid },
    { id: "wideRatio", type: "choice", label: "Ratio on wide screens", default: "1.25", choices: ratios, when: fluid },
    { id: "custom", type: "text", label: "My own ratio", default: "1.3", mono: true, advanced: true },
    {
      id: "narrow",
      type: "range",
      label: "Narrowest width",
      default: 360,
      min: 200,
      max: 1200,
      unit: "px",
      typed: true,
      when: fluid,
      advanced: true,
    },
    { id: "wide", type: "range", label: "Widest width", default: 1280, min: 400, max: 3840, unit: "px", typed: true, when: fluid, advanced: true },
    { id: "above", type: "range", label: "Larger steps", default: 5, min: 0, max: 9 },
    { id: "below", type: "range", label: "Smaller steps", default: 2, min: 0, max: 4 },
    {
      id: "output",
      type: "choice",
      label: "Make",
      default: "css",
      choices: [
        { value: "css", label: "CSS variables" },
        { value: "tailwind", label: "Tailwind theme" },
        { value: "json", label: "Design tokens" },
        { value: "svg", label: "Preview picture" },
      ],
    },
    { id: "text", type: "text", label: "Preview text", default: "Measure twice, cut once", when: { option: "output", is: ["svg"] } },
  ],
});

import { defineTool, type Option } from "../../core/contract";

const custom = { option: "preset", is: ["custom"] };
const size = (id: string, label: string, value: number, min: number, max: number): Option => ({
  id,
  type: "range",
  label,
  default: value,
  min,
  max,
  unit: "px",
  when: custom,
});

export default defineTool({
  slug: "shadow-editor",
  ref: "DSN-07",
  name: "Shadow maker",
  description: "Build layered box shadows for CSS and Tailwind",
  category: "design",
  aliases: ["box shadow", "css shadow", "drop shadow", "inset shadow", "tailwind shadow"],
  layout: "generator",
  network: "none",
  inputs: [],
  options: [
    {
      id: "preset",
      type: "choice",
      label: "Start from",
      default: "soft",
      choices: [
        { value: "soft", label: "Soft" },
        { value: "crisp", label: "Crisp" },
        { value: "floating", label: "Floating" },
        { value: "hard", label: "Hard" },
        { value: "pressed", label: "Pressed in" },
        { value: "glow", label: "Glow" },
        { value: "custom", label: "My own" },
      ],
    },
    size("x", "Right", 0, -100, 100),
    size("y", "Down", 16, -100, 100),
    size("blur", "Blur", 40, 0, 200),
    size("spread", "Spread", -4, -100, 100),
    { id: "color", type: "color", label: "Color", default: "#0f172a", when: custom },
    { id: "opacity", type: "range", label: "Opacity", default: 14, min: 0, max: 100, unit: "%", when: custom },
    { id: "layers", type: "range", label: "Layers", default: 3, min: 1, max: 6, when: custom },
    { id: "inset", type: "switch", label: "Inside the box", default: false, when: custom },
    { id: "extra", type: "text", label: "More layers", default: "", mono: true, placeholder: "0 2 8 0 #00000022; inset 0 1 0 white" },
    {
      id: "output",
      type: "choice",
      label: "Make",
      default: "css",
      choices: [
        { value: "css", label: "CSS" },
        { value: "tailwind", label: "Tailwind" },
        { value: "svg", label: "Preview picture" },
      ],
    },
    { id: "radius", type: "range", label: "Preview corners", default: 16, min: 0, max: 70, unit: "px", when: { option: "output", is: ["svg"] } },
  ],
});

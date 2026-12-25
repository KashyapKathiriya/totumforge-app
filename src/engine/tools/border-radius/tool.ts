import { defineTool, type Option } from "../../core/contract";

const corner = (id: string, label: string): Option => ({
  id,
  type: "range",
  label,
  default: 24,
  min: 0,
  max: 400,
  typed: true,
  when: { option: "mode", is: ["corners"] },
});

export default defineTool({
  slug: "border-radius",
  ref: "DSN-08",
  name: "Corners and shapes",
  description: "Make border radius, blobs and clip paths",
  category: "design",
  aliases: ["border radius", "clip path", "blob generator", "rounded corners", "css shape", "polygon"],
  layout: "generator",
  network: "none",
  inputs: [],
  options: [
    {
      id: "mode",
      type: "choice",
      label: "Make",
      default: "corners",
      choices: [
        { value: "corners", label: "Corners" },
        { value: "organic", label: "Organic corners" },
        { value: "blob", label: "Blob" },
        { value: "clip", label: "Clip path" },
      ],
    },
    corner("topLeft", "Top left"),
    corner("topRight", "Top right"),
    corner("bottomRight", "Bottom right"),
    corner("bottomLeft", "Bottom left"),
    {
      id: "unit",
      type: "choice",
      label: "Unit",
      default: "px",
      when: { option: "mode", is: ["corners"] },
      choices: [
        { value: "px", label: "Pixels" },
        { value: "%", label: "Percent" },
      ],
    },
    {
      id: "vertical",
      type: "text",
      label: "Vertical radii",
      default: "",
      mono: true,
      placeholder: "10 40 10 40",
      hint: "Fill in for oval corners",
      when: { option: "mode", is: ["corners"] },
    },
    { id: "seed", type: "range", label: "Variation", default: 1, min: 1, max: 9999, typed: true, when: { option: "mode", is: ["organic", "blob"] } },
    { id: "count", type: "range", label: "Points", default: 7, min: 3, max: 16, when: { option: "mode", is: ["blob"] } },
    { id: "wobble", type: "range", label: "Unevenness", default: 45, min: 0, max: 100, unit: "%", when: { option: "mode", is: ["blob"] } },
    { id: "size", type: "range", label: "Size", default: 300, min: 40, max: 2000, unit: "px", typed: true, when: { option: "mode", is: ["blob"] } },
    {
      id: "shape",
      type: "choice",
      label: "Shape",
      default: "hexagon",
      when: { option: "mode", is: ["clip"] },
      choices: [
        ...["triangle", "trapezoid", "rhombus", "pentagon", "hexagon", "octagon", "star", "arrow", "chevron", "bubble", "cross"].map((value) => ({
          value,
          label: value[0].toUpperCase() + value.slice(1),
        })),
        { value: "custom", label: "My own points" },
      ],
    },
    {
      id: "points",
      type: "text",
      label: "Points",
      default: "50% 0, 100% 100%, 0 100%",
      mono: true,
      when: { option: "shape", is: ["custom"] },
    },
    {
      id: "output",
      type: "choice",
      label: "Show as",
      default: "css",
      choices: [
        { value: "css", label: "CSS" },
        { value: "svg", label: "Preview picture" },
      ],
    },
  ],
});

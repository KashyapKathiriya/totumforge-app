import { defineTool } from "../../core/contract";

const bezier = { option: "mode", is: ["bezier"] };
const spring = { option: "mode", is: ["spring"] };

export default defineTool({
  slug: "easing-editor",
  ref: "DSN-09",
  name: "Easing maker",
  description: "Make bezier and spring curves for CSS motion",
  category: "design",
  aliases: ["cubic bezier", "css easing", "spring animation", "linear easing", "timing function"],
  layout: "generator",
  network: "none",
  inputs: [],
  options: [
    {
      id: "mode",
      type: "choice",
      label: "Curve",
      default: "bezier",
      choices: [
        { value: "bezier", label: "Bezier" },
        { value: "spring", label: "Spring" },
      ],
    },
    {
      id: "preset",
      type: "choice",
      label: "Start from",
      default: "ease",
      when: bezier,
      choices: [
        { value: "ease", label: "Ease" },
        { value: "in", label: "Ease in" },
        { value: "out", label: "Ease out" },
        { value: "in-out", label: "Ease in and out" },
        { value: "out-quart", label: "Strong ease out" },
        { value: "out-back", label: "Overshoot" },
        { value: "in-out-back", label: "Pull and overshoot" },
        { value: "custom", label: "My own" },
      ],
    },
    { id: "curve", type: "text", label: "x1, y1, x2, y2", default: "0.2, 0.8, 0.2, 1", mono: true, when: { option: "preset", is: ["custom"] } },
    { id: "mass", type: "range", label: "Mass", default: 1, min: 1, max: 10, when: spring },
    { id: "stiffness", type: "range", label: "Stiffness", default: 180, min: 1, max: 1000, when: spring },
    { id: "damping", type: "range", label: "Damping", default: 12, min: 1, max: 100, when: spring },
    {
      id: "output",
      type: "choice",
      label: "Show as",
      default: "css",
      choices: [
        { value: "css", label: "CSS" },
        { value: "svg", label: "Graph" },
      ],
    },
  ],
});

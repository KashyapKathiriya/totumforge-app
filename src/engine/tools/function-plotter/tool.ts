import { defineTool } from "../../core/contract";

export default defineTool({
  slug: "function-plotter",
  ref: "CAL-15",
  name: "Function plotter",
  description: "Graph several functions and export SVG",
  category: "calculate",
  aliases: ["graphing calculator", "plot equation", "graph function", "math graph"],
  layout: "transform",
  network: "none",
  inputs: [
    {
      id: "functions",
      kind: "text",
      label: "Functions of x",
      placeholder: "One on each line. a, b and c are the sliders.",
      sample: "a*sin(x)\nx^2/8 - b",
      format: "code",
    },
  ],
  options: [
    { id: "a", type: "range", label: "a", default: 2, min: -10, max: 10 },
    { id: "b", type: "range", label: "b", default: 3, min: -10, max: 10 },
    { id: "c", type: "range", label: "c", default: 1, min: -10, max: 10 },
    { id: "from", type: "text", label: "From x", default: "-10" },
    { id: "to", type: "text", label: "To x", default: "10" },
    { id: "low", type: "text", label: "Lowest y", default: "", placeholder: "Automatic" },
    { id: "high", type: "text", label: "Highest y", default: "", placeholder: "Automatic" },
  ],
});

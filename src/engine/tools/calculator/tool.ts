import { defineTool } from "../../core/contract";

export default defineTool({
  slug: "calculator",
  ref: "CAL-02",
  name: "Scientific calculator",
  description: "Work out expressions with variables, line by line",
  category: "calculate",
  aliases: ["calc", "math", "scientific", "expression", "exact arithmetic", "big numbers", "factorial"],
  layout: "transform",
  network: "none",
  inputs: [
    {
      id: "expressions",
      kind: "text",
      label: "Expressions",
      placeholder: "One calculation on each line. x = 5 makes a variable.",
      sample: "radius = 4.5\narea = pi * radius^2\nround(area, 2)\nsqrt(3^2 + 4^2) + 10!",
      format: "code",
    },
  ],
  options: [
    {
      id: "mode",
      type: "choice",
      label: "Numbers",
      default: "decimal",
      choices: [
        { value: "decimal", label: "Decimal" },
        { value: "exact", label: "Exact" },
      ],
      hint: "Exact keeps whole numbers and fractions without rounding",
    },
    {
      id: "angle",
      type: "choice",
      label: "Angles in",
      default: "rad",
      choices: [
        { value: "rad", label: "Radians" },
        { value: "deg", label: "Degrees" },
      ],
    },
    {
      id: "show",
      type: "choice",
      label: "Show",
      default: "both",
      choices: [
        { value: "both", label: "Sums and results" },
        { value: "results", label: "Results only" },
      ],
    },
    { id: "digits", type: "range", label: "Significant digits", default: 12, min: 3, max: 15, advanced: true },
  ],
  commands: [{ name: "calc" }],
});

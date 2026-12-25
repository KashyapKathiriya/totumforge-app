import { defineTool } from "../../core/contract";

export default defineTool({
  slug: "semver",
  ref: "DEV-32",
  name: "Semver tool",
  description: "Sort versions, test ranges and bump them",
  category: "developer",
  aliases: ["semantic version", "version compare", "version range", "bump version"],
  layout: "transform",
  network: "none",
  inputs: [
    {
      id: "versions",
      kind: "text",
      label: "Versions",
      placeholder: "One version on each line",
      sample: "1.10.0\n1.9.3\n2.0.0-rc.1\n2.0.0\n1.2.0",
      format: "code",
    },
  ],
  options: [
    { id: "range", type: "text", label: "Keep a range", default: "", mono: true, placeholder: "^1.2.0 or >=1.0.0 <2.0.0" },
    {
      id: "order",
      type: "choice",
      label: "Order",
      default: "up",
      choices: [
        { value: "up", label: "Oldest first" },
        { value: "down", label: "Newest first" },
      ],
    },
    {
      id: "bump",
      type: "choice",
      label: "Bump",
      default: "none",
      choices: [
        { value: "none", label: "No" },
        { value: "patch", label: "Patch" },
        { value: "minor", label: "Minor" },
        { value: "major", label: "Major" },
      ],
    },
  ],
});

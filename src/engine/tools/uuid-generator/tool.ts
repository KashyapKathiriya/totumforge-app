import { defineTool } from "../../core/contract";

export default defineTool({
  slug: "uuid-generator",
  ref: "DEV-04",
  name: "UUID generator",
  description: "Make random and time-ordered IDs in bulk",
  category: "developer",
  aliases: ["uuid", "guid", "ulid", "unique id", "identifier", "random id"],
  layout: "generator",
  network: "none",
  inputs: [],
  options: [
    {
      id: "version",
      type: "choice",
      label: "Kind",
      default: "4",
      choices: [
        { value: "4", label: "v4" },
        { value: "7", label: "v7" },
        { value: "ulid", label: "ULID" },
      ],
      hint: "v4 is random. v7 and ULID sort by time.",
    },
    { id: "count", type: "range", label: "How many", default: 5, min: 1, max: 1000 },
    {
      id: "format",
      type: "choice",
      label: "Write as",
      default: "plain",
      choices: [
        { value: "plain", label: "Plain" },
        { value: "compact", label: "No dashes" },
        { value: "braces", label: "In braces" },
        { value: "urn", label: "URN" },
      ],
      when: { option: "version", is: ["4", "7"] },
    },
    { id: "upper", type: "switch", label: "Uppercase", default: false, when: { option: "version", is: ["4", "7"] } },
  ],
  commands: [
    { name: "uuid", options: { count: 1 }, argument: "version" },
    { name: "ulid", options: { count: 1, version: "ulid" } },
  ],
});

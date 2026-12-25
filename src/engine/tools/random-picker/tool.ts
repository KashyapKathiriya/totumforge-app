import { defineTool } from "../../core/contract";

export default defineTool({
  slug: "random-picker",
  ref: "DAY-07",
  name: "Random picker",
  description: "Pick names, roll dice or split people into teams",
  category: "everyday",
  aliases: ["pick a winner", "shuffle names", "dice roller", "coin flip", "team generator", "raffle"],
  layout: "transform",
  network: "none",
  inputs: [
    {
      id: "list",
      kind: "text",
      label: "Choices",
      placeholder: "One per line, or dice such as 2d6",
      sample: "Asha Rao\nRavi Menon\nMeera Iyer\nKabir Shah\nZoya Khan\nIsha Nair",
      format: "wrap",
    },
  ],
  options: [
    {
      id: "action",
      type: "choice",
      label: "Do",
      default: "pick",
      choices: [
        { value: "pick", label: "Pick some" },
        { value: "shuffle", label: "Shuffle" },
        { value: "teams", label: "Make teams" },
      ],
    },
    { id: "count", type: "range", label: "How many", default: 1, min: 1, max: 100, typed: true, when: { option: "action", is: ["pick", "teams"] } },
  ],
});

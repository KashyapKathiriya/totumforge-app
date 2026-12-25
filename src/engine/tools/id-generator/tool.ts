import { defineTool } from "../../core/contract";

export default defineTool({
  slug: "id-generator",
  ref: "DEV-30",
  name: "ID generator",
  description: "Make Nano ID, CUID2 and ObjectId values",
  category: "developer",
  aliases: ["nanoid", "nano id", "cuid", "cuid2", "objectid", "mongodb id", "short id"],
  layout: "generator",
  network: "none",
  inputs: [],
  options: [
    {
      id: "kind",
      type: "choice",
      label: "Kind",
      default: "nanoid",
      choices: [
        { value: "nanoid", label: "Nano ID" },
        { value: "cuid2", label: "CUID2" },
        { value: "objectid", label: "ObjectId" },
      ],
      hint: "ObjectId starts with the time. The others are random.",
    },
    { id: "count", type: "range", label: "How many", default: 5, min: 1, max: 1000 },
    { id: "size", type: "range", label: "Length", default: 21, min: 4, max: 128, when: { option: "kind", is: ["nanoid"] } },
    { id: "length", type: "range", label: "Length", default: 24, min: 2, max: 32, when: { option: "kind", is: ["cuid2"] } },
    {
      id: "alphabet",
      type: "text",
      label: "Alphabet",
      default: "",
      mono: true,
      advanced: true,
      placeholder: "A-Z a-z 0-9 _ -",
      when: { option: "kind", is: ["nanoid"] },
    },
  ],
});

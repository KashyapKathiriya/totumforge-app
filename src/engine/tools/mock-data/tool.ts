import { defineTool } from "../../core/contract";

export default defineTool({
  slug: "mock-data",
  ref: "DAT-11",
  name: "Mock data generator",
  description: "Make fake rows as CSV, JSON or SQL",
  category: "data",
  aliases: ["fake data", "test data", "dummy data", "seed data", "random users", "sql inserts"],
  layout: "generator",
  network: "none",
  inputs: [],
  options: [
    {
      id: "schema",
      type: "text",
      label: "Fields",
      default: "id:id, name:name, email:email, joined:date, city:city",
      mono: true,
      hint: "Also uuid, phone, company, int(1..9), price, bool, pick(a|b)",
    },
    { id: "rows", type: "range", label: "Rows", default: 10, min: 1, max: 10000, typed: true },
    {
      id: "format",
      type: "choice",
      label: "Write as",
      default: "csv",
      choices: [
        { value: "csv", label: "CSV" },
        { value: "json", label: "JSON" },
        { value: "sql", label: "SQL" },
      ],
    },
    {
      id: "locale",
      type: "choice",
      label: "Locale",
      default: "en-US",
      choices: [
        { value: "en-US", label: "English (US)" },
        { value: "en-GB", label: "English (UK)" },
        { value: "en-IN", label: "English (India)" },
        { value: "de-DE", label: "German" },
        { value: "fr-FR", label: "French" },
        { value: "es-ES", label: "Spanish" },
      ],
    },
    { id: "seed", type: "text", label: "Seed", default: "1", mono: true, hint: "The same seed gives the same rows" },
    { id: "table", type: "text", label: "Table name", default: "users", mono: true, when: { option: "format", is: ["sql"] } },
  ],
});

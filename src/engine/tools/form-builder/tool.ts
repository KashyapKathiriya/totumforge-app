import { defineTool } from "../../core/contract";

export default defineTool({
  slug: "form-builder",
  ref: "DAY-50",
  name: "Form builder",
  description: "Build a form, collect answers and export them as CSV",
  category: "everyday",
  aliases: ["typeform", "google forms", "survey maker", "questionnaire", "feedback form", "poll"],
  layout: "view",
  network: "none",
  inputs: [],
  options: [],
});

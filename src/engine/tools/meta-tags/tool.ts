import { defineTool } from "../../core/contract";

export default defineTool({
  slug: "meta-tags",
  ref: "DEV-37",
  name: "Meta tag builder",
  description: "Title, sharing tags and a preview of both",
  category: "developer",
  aliases: ["open graph", "og tags", "twitter card", "x card", "seo", "social preview"],
  layout: "view",
  network: "none",
  inputs: [],
  options: [],
});

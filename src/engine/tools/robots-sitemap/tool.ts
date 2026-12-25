import { defineTool } from "../../core/contract";

export default defineTool({
  slug: "robots-sitemap",
  ref: "DEV-38",
  name: "robots.txt and sitemap builder",
  description: "Build both files and test a path",
  category: "developer",
  aliases: ["robots", "sitemap.xml", "crawler", "seo", "disallow", "googlebot"],
  layout: "view",
  network: "none",
  inputs: [],
  options: [],
});

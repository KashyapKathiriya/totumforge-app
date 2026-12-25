import { defineTool } from "../../core/contract";

export default defineTool({
  slug: "openapi-viewer",
  ref: "DEV-40",
  name: "OpenAPI viewer",
  description: "Browse an API spec with sample payloads",
  category: "developer",
  aliases: ["swagger", "api docs", "openapi", "swagger viewer", "api spec"],
  layout: "view",
  network: "none",
  inputs: [],
  options: [],
});

import { defineTool } from "../../core/contract";

export default defineTool({
  slug: "http-reference",
  ref: "DEV-24",
  name: "HTTP reference",
  description: "Look up status codes, headers and MIME types",
  category: "developer",
  aliases: ["status codes", "http headers", "mime types", "http methods", "content type"],
  layout: "transform",
  network: "none",
  inputs: [{ id: "search", kind: "text", field: "text", label: "Search", placeholder: "404, cache, .svg", sample: "cache" }],
  options: [
    {
      id: "kind",
      type: "choice",
      label: "Show",
      default: "all",
      choices: [
        { value: "all", label: "All" },
        { value: "status", label: "Status codes" },
        { value: "method", label: "Methods" },
        { value: "header", label: "Headers" },
        { value: "mime", label: "MIME types" },
      ],
    },
  ],
});

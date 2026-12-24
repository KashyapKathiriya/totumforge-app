import { defineTool } from "../../core/contract";

export default defineTool({
  slug: "url-encoder",
  ref: "DEV-03",
  name: "URL encoder",
  description: "Encode and decode values, whole URLs and form data",
  category: "developer",
  aliases: ["url", "percent encoding", "urlencode", "decode url", "uri component"],
  layout: "transform",
  network: "none",
  inputs: [
    {
      id: "text",
      kind: "text",
      label: "Input",
      placeholder: "Paste text or a URL",
      sample: "https://example.com/search?q=bar clamp & vise&page=2",
    },
  ],
  options: [
    {
      id: "mode",
      type: "choice",
      label: "Direction",
      default: "encode",
      choices: [
        { value: "encode", label: "Encode" },
        { value: "decode", label: "Decode" },
      ],
    },
    {
      id: "scope",
      type: "choice",
      label: "Treat input as",
      default: "component",
      choices: [
        { value: "component", label: "One value" },
        { value: "url", label: "Whole URL" },
        { value: "form", label: "Form data, spaces as +" },
      ],
    },
    { id: "lines", type: "switch", label: "Each line on its own", default: true, advanced: true },
  ],
  commands: [
    { name: "url", options: { mode: "encode" } },
    { name: "unurl", options: { mode: "decode" } },
  ],
});

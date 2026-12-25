import { defineTool } from "../../core/contract";

export default defineTool({
  slug: "svg-to-component",
  ref: "DEV-35",
  name: "SVG to component",
  description: "Turn an SVG into React, Vue, CSS or a data URL",
  category: "developer",
  aliases: ["svg to react", "svg to jsx", "svg to vue", "svg data url", "svg css background"],
  layout: "transform",
  network: "none",
  inputs: [
    {
      id: "svg",
      kind: "text",
      label: "SVG",
      placeholder: "<svg …>",
      sample:
        '<svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round">\n  <circle cx="12" cy="12" r="9"/>\n  <path d="M12 7v5l3 3"/>\n</svg>',
      format: "code",
    },
  ],
  options: [
    {
      id: "to",
      type: "choice",
      label: "Make",
      default: "react",
      choices: [
        { value: "react", label: "React component" },
        { value: "vue", label: "Vue component" },
        { value: "url", label: "Data URL" },
        { value: "css", label: "CSS background" },
      ],
    },
    { id: "name", type: "text", label: "Name", default: "Icon", mono: true },
    { id: "typescript", type: "switch", label: "TypeScript", default: true, when: { option: "to", is: ["react", "vue"] } },
    {
      id: "encoding",
      type: "choice",
      label: "Encoding",
      default: "url",
      when: { option: "to", is: ["url", "css"] },
      choices: [
        { value: "url", label: "URL encoded" },
        { value: "base64", label: "Base64" },
      ],
    },
  ],
});

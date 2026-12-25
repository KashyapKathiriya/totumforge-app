import { defineTool } from "../../core/contract";

export default defineTool({
  slug: "json-flattener",
  ref: "DAT-13",
  name: "JSON flattener",
  description: "Turn nested JSON into dotted keys and back",
  category: "data",
  aliases: ["flatten json", "unflatten", "dot notation", "nested json"],
  layout: "transform",
  network: "none",
  inputs: [
    {
      id: "json",
      kind: "text",
      label: "JSON",
      placeholder: "Paste JSON",
      sample: '{"order":{"id":"TF-7","items":[{"sku":"BIT-08","qty":2},{"sku":"CLP-31","qty":1}]},"paid":true}',
      format: "code",
    },
  ],
  options: [
    {
      id: "mode",
      type: "choice",
      label: "Direction",
      default: "flatten",
      choices: [
        { value: "flatten", label: "Flatten" },
        { value: "unflatten", label: "Unflatten" },
      ],
    },
    {
      id: "separator",
      type: "choice",
      label: "Between keys",
      default: ".",
      choices: [
        { value: ".", label: "Dot" },
        { value: "/", label: "Slash" },
        { value: "_", label: "Underscore" },
      ],
    },
  ],
});

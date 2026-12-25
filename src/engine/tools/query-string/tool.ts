import { defineTool } from "../../core/contract";

export default defineTool({
  slug: "query-string",
  ref: "DEV-21",
  name: "Query string builder",
  description: "Turn query strings into JSON and back",
  category: "developer",
  aliases: ["querystring", "url parameters", "query to json", "json to query", "search params"],
  layout: "transform",
  network: "none",
  inputs: [
    {
      id: "text",
      kind: "text",
      label: "Query string or JSON",
      placeholder: 'a=1&tags[]=x or {"a": 1}',
      sample: "https://shop.example.com/search?q=oak+chisel&size[]=12&size[]=18&price[min]=5&price[max]=40&page=2",
      format: "wrap",
    },
  ],
  options: [
    {
      id: "direction",
      type: "choice",
      label: "Convert",
      default: "auto",
      choices: [
        { value: "auto", label: "Detect" },
        { value: "json", label: "To JSON" },
        { value: "query", label: "To query" },
      ],
    },
    {
      id: "arrays",
      type: "choice",
      label: "Lists as",
      default: "brackets",
      choices: [
        { value: "brackets", label: "a[]=1" },
        { value: "index", label: "a[0]=1" },
        { value: "repeat", label: "a=1&a=2" },
        { value: "comma", label: "a=1,2" },
      ],
    },
    {
      id: "space",
      type: "choice",
      label: "Spaces as",
      default: "percent",
      advanced: true,
      choices: [
        { value: "percent", label: "%20" },
        { value: "plus", label: "+" },
      ],
    },
    { id: "encode", type: "switch", label: "Encode brackets", default: false, advanced: true },
    { id: "types", type: "switch", label: "Read numbers and booleans", default: false, advanced: true },
  ],
});

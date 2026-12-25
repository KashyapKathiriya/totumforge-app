import { defineTool } from "../../core/contract";

export default defineTool({
  slug: "curl-converter",
  ref: "DEV-22",
  name: "curl converter",
  description: "Turn a curl command into code. Sends nothing",
  category: "developer",
  aliases: ["curl to fetch", "curl to python", "curl to axios", "curl to go", "http request"],
  layout: "transform",
  network: "none",
  sensitive: true,
  inputs: [
    {
      id: "command",
      kind: "text",
      label: "curl command",
      format: "code",
      placeholder: "curl https://example.com",
      sample:
        'curl -X POST https://api.example.com/v1/orders \\\n  -H "Authorization: Bearer EXAMPLE_TOKEN" \\\n  -H "Content-Type: application/json" \\\n  -d \'{"sku":"BIT-08","qty":2}\'',
      sensitive: true,
    },
  ],
  options: [
    {
      id: "target",
      type: "choice",
      label: "Write",
      default: "fetch",
      choices: [
        { value: "fetch", label: "JavaScript fetch" },
        { value: "axios", label: "Axios" },
        { value: "python", label: "Python requests" },
        { value: "go", label: "Go" },
      ],
    },
  ],
});

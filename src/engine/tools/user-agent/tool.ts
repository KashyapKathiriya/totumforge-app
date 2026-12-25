import { defineTool } from "../../core/contract";

export default defineTool({
  slug: "user-agent",
  ref: "DEV-25",
  name: "User-agent parser",
  description: "Read the browser, system and device from a UA",
  category: "developer",
  aliases: ["user agent", "browser detect", "ua string", "which browser", "device"],
  layout: "transform",
  network: "none",
  inputs: [
    {
      id: "ua",
      kind: "text",
      label: "User-agent string",
      placeholder: "Mozilla/5.0 (…)",
      sample:
        "Mozilla/5.0 (Linux; Android 13; SM-S918B) AppleWebKit/537.36 (KHTML, like Gecko) SamsungBrowser/23.0 Chrome/115.0.0.0 Mobile Safari/537.36",
      format: "wrap",
    },
  ],
  options: [],
});

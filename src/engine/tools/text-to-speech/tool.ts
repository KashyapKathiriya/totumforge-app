import { defineTool } from "../../core/contract";

export default defineTool({
  slug: "text-to-speech",
  ref: "TXT-19",
  name: "Text to speech",
  description: "Read text aloud with your system voices",
  category: "text",
  aliases: ["read aloud", "tts", "speak", "voice", "narrator"],
  layout: "view",
  network: "none",
  inputs: [],
  options: [],
});

import { defineTool } from "../../core/contract";

export default defineTool({
  slug: "device-check",
  ref: "DAY-20",
  name: "Device check",
  description: "Test your screen, keyboard, mic and camera",
  category: "everyday",
  aliases: ["webcam test", "mic test", "dead pixel test", "screen size", "keyboard test", "browser features"],
  layout: "view",
  network: "none",
  inputs: [],
  options: [],
});

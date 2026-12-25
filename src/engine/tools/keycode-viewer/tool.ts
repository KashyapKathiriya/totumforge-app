import { defineTool } from "../../core/contract";

export default defineTool({
  slug: "keycode-viewer",
  ref: "DEV-43",
  name: "Keycode viewer",
  description: "See the key, code and modifiers of any key you press",
  category: "developer",
  aliases: ["keycode", "key codes", "keyboard events", "event.key", "key tester"],
  layout: "view",
  network: "none",
  inputs: [],
  options: [],
});

import { defineTool } from "../../core/contract";

export default defineTool({
  slug: "code-sandbox",
  ref: "DEV-92",
  name: "Code sandbox",
  description: "Write and run JavaScript, TypeScript and Python in your browser",
  category: "developer",
  aliases: ["python online", "typescript playground", "replit", "code runner", "online compiler", "pyodide"],
  layout: "view",
  network: "none",
  inputs: [],
  options: [],
});

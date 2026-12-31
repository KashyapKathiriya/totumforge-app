import { defineTool } from "../../core/contract";

export default defineTool({
  slug: "api-client",
  ref: "DEV-90",
  name: "API client",
  description: "Send HTTP requests and WebSocket messages, and keep them in collections",
  category: "developer",
  aliases: ["postman", "http client", "rest client", "websocket tester", "api tester", "insomnia"],
  layout: "view",
  network: "data",
  sensitive: true,
  inputs: [],
  options: [],
});

import { defineTool } from "../../core/contract";

export default defineTool({
  slug: "email-signature",
  ref: "DAY-12",
  name: "Email signature builder",
  description: "Design a signature, preview it dark and copy it",
  category: "everyday",
  aliases: ["email signature", "signature generator", "html signature", "mail footer"],
  layout: "view",
  network: "none",
  inputs: [],
  options: [],
});

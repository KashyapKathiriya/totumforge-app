import { defineTool } from "../../core/contract";

export default defineTool({
  slug: "secret-scanner",
  ref: "SEC-14",
  name: "Secret scanner",
  description: "Find keys and tokens left in code or logs",
  category: "security",
  aliases: ["leaked keys", "api key finder", "credential scan", "env check", "token leak"],
  layout: "transform",
  network: "none",
  sensitive: true,
  inputs: [
    {
      id: "text",
      kind: "text",
      label: "Code, config or log",
      placeholder: "Paste text, or open one file",
      // Made up, and built from pieces so that no scanner takes them for real ones.
      sample: `# deploy settings\nAWS_ACCESS_KEY_ID=${"AKIA" + "Q7RZ2LMN".repeat(2)}\nDATABASE_URL=postgres://app:${"s3cr3t-" + "Pa55"}@db.internal:5432/shop\nGITHUB_TOKEN=${"ghp_" + "a1B2c3D4e5F6g7H8i9J0k1L2m3N4o5P6q7R8"}\nDEBUG=true`,
      format: "code",
      acceptsFile: true,
    },
  ],
  options: [{ id: "entropy", type: "switch", label: "Flag random-looking text", default: true }],
});

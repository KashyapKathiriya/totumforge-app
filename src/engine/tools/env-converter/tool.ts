import { defineTool, type Condition } from "../../core/contract";

const converting: Condition = { option: "action", is: ["convert"] };

export default defineTool({
  slug: "env-converter",
  ref: "DEV-28",
  name: ".env converter",
  description: "Convert or compare environment files",
  category: "developer",
  aliases: ["env", "dotenv", "env to json", "env to yaml", "docker env", "environment variables", "compare env"],
  layout: "transform",
  network: "none",
  sensitive: true,
  inputs: [
    {
      id: "text",
      kind: "text",
      label: "Variables",
      format: "code",
      placeholder: "Paste .env, JSON or YAML",
      sample:
        "# Local settings\nAPP_NAME=\"Tool Forge\"\nPORT=3000\nDEBUG=true\nDATABASE_URL=postgres://app:example@localhost:5432/forge\nexport GREETING='Hello, world'",
      sensitive: true,
    },
    {
      id: "other",
      kind: "text",
      label: "Compare with",
      format: "code",
      placeholder: "The second file",
      sample: 'APP_NAME="Tool Forge"\nPORT=8080\nDATABASE_URL=postgres://app:example@localhost:5432/forge\nLOG_LEVEL=warn',
      when: { option: "action", is: ["compare"] },
      sensitive: true,
    },
  ],
  options: [
    {
      id: "action",
      type: "choice",
      label: "Do",
      default: "convert",
      choices: [
        { value: "convert", label: "Convert" },
        { value: "compare", label: "Compare two" },
      ],
    },
    {
      id: "from",
      type: "choice",
      label: "From",
      default: "auto",
      choices: [
        { value: "auto", label: "Auto" },
        { value: "env", label: ".env or shell" },
        { value: "json", label: "JSON" },
        { value: "yaml", label: "YAML" },
      ],
    },
    {
      id: "to",
      type: "choice",
      label: "To",
      default: "json",
      when: converting,
      choices: [
        { value: "env", label: ".env" },
        { value: "json", label: "JSON" },
        { value: "yaml", label: "YAML" },
        { value: "shell", label: "Shell export" },
        { value: "compose", label: "Docker Compose" },
        { value: "docker-run", label: "docker run" },
        { value: "docker-env", label: "Docker env file" },
      ],
    },
    { id: "values", type: "switch", label: "Show values", default: true, when: { option: "action", is: ["compare"] } },
  ],
});

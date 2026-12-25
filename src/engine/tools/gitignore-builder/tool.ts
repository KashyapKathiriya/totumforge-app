import { defineTool } from "../../core/contract";

export default defineTool({
  slug: "gitignore-builder",
  ref: "DEV-29",
  name: "Gitignore builder",
  description: "Combine ignore templates and test paths",
  category: "developer",
  aliases: ["gitignore", ".gitignore", "git ignore", "ignore file", "ignore rules"],
  layout: "transform",
  network: "none",
  inputs: [
    {
      id: "templates",
      kind: "text",
      label: "Templates",
      placeholder: "node, python, macos, vscode",
      sample: "node, nextjs, env, macos, vscode",
      format: "code",
    },
    {
      id: "own",
      kind: "text",
      label: "Your own rules",
      placeholder: "One rule on each line (optional)",
      sample: "/scratch/\n*.local.json",
      format: "code",
      optional: true,
    },
    {
      id: "paths",
      kind: "text",
      label: "Paths to test",
      placeholder: "One path on each line",
      sample: "node_modules/react/index.js\n.env.example\nsrc/app.ts\n.vscode/settings.json",
      format: "code",
      when: { option: "mode", is: ["test"] },
    },
  ],
  options: [
    {
      id: "mode",
      type: "choice",
      label: "Do",
      default: "build",
      choices: [
        { value: "build", label: "Build the file" },
        { value: "test", label: "Test paths" },
      ],
    },
    { id: "comments", type: "switch", label: "Section headings", default: true },
  ],
});

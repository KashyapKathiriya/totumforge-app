import { defineTool } from "../../core/contract";

export default defineTool({
  slug: "design-tokens",
  ref: "DSN-17",
  name: "Design token converter",
  description: "Turn tokens into CSS, JSON or a Tailwind theme",
  category: "design",
  aliases: ["css variables", "tailwind theme", "style dictionary", "dtcg", "custom properties"],
  layout: "transform",
  network: "none",
  inputs: [
    {
      id: "tokens",
      kind: "text",
      label: "Tokens",
      placeholder: "CSS variables or token JSON",
      sample:
        ':root {\n  --color-brand-500: #6b4eff;\n  --color-brand-700: #4a2fd6;\n  --color-accent: var(--color-brand-500);\n  --spacing-4: 1rem;\n  --radius-lg: 12px;\n  --font-sans: "Inter", sans-serif;\n}',
      format: "code",
    },
  ],
  options: [
    {
      id: "to",
      type: "choice",
      label: "Convert to",
      default: "json",
      choices: [
        { value: "css", label: "CSS variables" },
        { value: "json", label: "Token JSON" },
        { value: "theme", label: "Tailwind 4 @theme" },
        { value: "config", label: "Tailwind 3 config" },
      ],
    },
  ],
});

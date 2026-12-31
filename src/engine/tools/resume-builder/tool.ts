import { defineTool } from "../../core/contract";

export default defineTool({
  slug: "resume-builder",
  ref: "DAY-17",
  name: "Resume builder",
  description: "Write your resume as plain text, get a clean PDF",
  category: "everyday",
  aliases: ["cv", "cv maker", "resume", "curriculum vitae", "job application"],
  layout: "transform",
  network: "none",
  inputs: [
    {
      id: "resume",
      kind: "text",
      label: "Resume",
      placeholder: "# Your name, then ## Sections, ### Entries | dates and - bullets",
      sample:
        "# Asha Rao\nFurniture maker\nasha@example.com | +91 98765 43210 | Pune\nI make solid wood furniture and teach others how.\n\n## Experience\n### Lead joiner, Example Workshop | 2022 to now\n- Built and fitted 40 kitchens\n- Trained three apprentices\n### Apprentice, Lake Road Joinery | 2019 to 2022\n- Made drawers and doors\n\n## Education\n### Diploma in furniture design | 2019\n\n## Skills\nJoinery, finishing, drawing, teaching",
      format: "code",
    },
  ],
  options: [
    {
      id: "as",
      type: "choice",
      label: "Save as",
      default: "pdf",
      choices: [
        { value: "pdf", label: "PDF" },
        { value: "json", label: "JSON" },
      ],
    },
    {
      id: "theme",
      type: "choice",
      label: "Theme",
      default: "modern",
      choices: [
        { value: "modern", label: "Modern" },
        { value: "classic", label: "Classic" },
        { value: "compact", label: "Compact" },
        { value: "banner", label: "Banner" },
        { value: "plain", label: "Plain, for scanners" },
      ],
      when: { option: "as", is: ["pdf"] },
    },
    {
      id: "paper",
      type: "choice",
      label: "Paper",
      default: "a4",
      choices: [
        { value: "a4", label: "A4" },
        { value: "letter", label: "Letter" },
      ],
      when: { option: "as", is: ["pdf"] },
    },
    { id: "color", type: "color", label: "Accent", default: "#1a5f7a", when: { option: "as", is: ["pdf"] } },
  ],
});

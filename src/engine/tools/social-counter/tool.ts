import { defineTool } from "../../core/contract";

export default defineTool({
  slug: "social-counter",
  ref: "DAY-15",
  name: "Social text counter",
  description: "Check a post against each platform's limit",
  category: "everyday",
  aliases: ["tweet counter", "character limit", "caption length", "sms counter", "linkedin limit"],
  layout: "transform",
  network: "none",
  inputs: [
    {
      id: "text",
      kind: "text",
      label: "Post",
      placeholder: "Type or paste your post",
      sample:
        "We are opening the workshop on Saturday.\n\nCome and try the lathe, the planes and the steam box. Tea is on us.\n#woodworking #openday",
      format: "wrap",
    },
  ],
  options: [
    {
      id: "show",
      type: "choice",
      label: "Show",
      default: "all",
      choices: [
        { value: "all", label: "Everything" },
        { value: "short", label: "Short posts" },
        { value: "social", label: "Captions" },
        { value: "video", label: "Video" },
      ],
    },
    { id: "preview", type: "switch", label: "Preview the first view", default: true },
  ],
});

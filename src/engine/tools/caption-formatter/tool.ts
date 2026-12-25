import { defineTool } from "../../core/contract";

export default defineTool({
  slug: "caption-formatter",
  ref: "DAY-22",
  name: "Caption and thread formatter",
  description: "Split posts to fit each platform, with hashtags",
  category: "everyday",
  aliases: ["thread splitter", "tweet", "instagram caption", "character limit", "hashtags", "line breaks", "social post"],
  layout: "transform",
  network: "none",
  inputs: [
    {
      id: "caption",
      kind: "text",
      label: "Caption",
      placeholder: "Write your post. A line with --- starts a new one.",
      sample:
        "We spent the winter rebuilding our workshop, and it is finally open again.\n\nNew benches, better light and a proper dust extractor. The first classes start in January: spoon carving, sharpening, and a two-day course on building a simple side table.\n\nPlaces are limited to six people, so that everyone gets a bench and some help. Book on our site, or drop by on Saturday and see the room for yourself.",
      format: "wrap",
    },
    {
      id: "hashtags",
      kind: "text",
      label: "Hashtags",
      placeholder: "woodworking, workshop",
      sample: "woodworking workshop",
      field: "text",
      optional: true,
    },
  ],
  options: [
    {
      id: "platform",
      type: "choice",
      label: "Platform",
      default: "x",
      choices: [
        { value: "x", label: "X (280)" },
        { value: "bluesky", label: "Bluesky (300)" },
        { value: "threads", label: "Threads (500)" },
        { value: "mastodon", label: "Mastodon (500)" },
        { value: "instagram", label: "Instagram (2,200)" },
        { value: "linkedin", label: "LinkedIn (3,000)" },
        { value: "tiktok", label: "TikTok (4,000)" },
        { value: "custom", label: "Your own" },
      ],
    },
    {
      id: "limit",
      type: "range",
      label: "Characters per post",
      default: 280,
      min: 20,
      max: 10000,
      typed: true,
      when: { option: "platform", is: ["custom"] },
    },
    { id: "number", type: "switch", label: "Number the posts", default: true, hint: "Adds 1/3, 2/3 and so on" },
    {
      id: "breaks",
      type: "switch",
      label: "Keep empty lines",
      default: true,
      when: { option: "platform", is: ["instagram"] },
      hint: "Puts an invisible character on each, so Instagram does not remove them",
    },
  ],
});

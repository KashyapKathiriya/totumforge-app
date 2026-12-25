import { defineTool } from "../../core/contract";

export default defineTool({
  slug: "ad-metrics",
  ref: "DAY-21",
  name: "Ad metrics",
  description: "Work out CTR, CPC, CPM, ROAS and conversion rate",
  category: "everyday",
  aliases: ["ctr", "cpm", "cpc", "roas", "cpa", "conversion rate", "marketing", "campaign"],
  layout: "transform",
  network: "none",
  inputs: [
    {
      id: "numbers",
      kind: "text",
      label: "Campaign numbers",
      placeholder: "spend: 500\nimpressions: 120000\nclicks: 1800\nconversions: 90\nrevenue: 2100",
      sample: "spend: $500\nimpressions: 120,000\nclicks: 1,800\nconversions: 90\nrevenue: $2,100",
      format: "code",
    },
  ],
  options: [],
});

import type { InputValues, Output, Sample } from "../../core/contract";
import { sampleInputs } from "../../core/contract";
import tool from "./tool";

const has =
  (...parts: string[]) =>
  (output: Output) => {
    if (output.kind !== "text") throw new Error("Expected text");
    for (const part of parts) if (!output.value.includes(part)) throw new Error(`Missing ${part} in ${output.value}`);
  };
const of = (type: string, name: string, ...parts: string[]): Sample => ({
  name,
  inputs: sampleInputs(tool, { type }),
  options: { type },
  expect: has(`"@type": "${type}"`, ...parts),
});
const fails = (name: string, inputs: InputValues, type = "Article"): Sample => ({ name, inputs, options: { type }, error: "invalid_input" });

const samples: Sample[] = [
  of("Article", "article", '"headline"', '"datePublished": "2026-03-09"', "<script type="),
  of("Product", "product", '"priceCurrency": "EUR"', "https://schema.org/InStock", '"ratingCount": "36"'),
  of("FAQPage", "questions", '"acceptedAnswer"'),
  of("BreadcrumbList", "breadcrumbs", '"position": 3'),
  of("Organization", "organization", '"logo"', '"sameAs"'),
  of("LocalBusiness", "business", '"PostalAddress"', '"openingHours"'),
  of("Event", "event", '"startDate"', '"Guild Hall"'),
  of("Recipe", "recipe", '"HowToStep"', "PT45M"),
  of("Person", "person", '"jobTitle"'),
  { name: "text cannot close the script", inputs: { name: "</script>" }, expect: has("\\u003c/script>") },
  fails("no headline", {}),
  fails("impossible date", { name: "A", date: "2026-02-30" }),
  fails("half an address", { name: "A", url: "example.com" }),
  fails("a line without an answer", { questions: "Why?" }, "FAQPage"),
  {
    name: "an event that ends on the day it starts",
    inputs: { name: "A", street: "B", date: "2026-03-09T19:30", endDate: "2026-03-09" },
    options: { type: "Event" },
    expect: has('"endDate": "2026-03-09"'),
  },
  fails("an event that ends too early", { name: "A", street: "B", date: "2026-03-09T19:30", endDate: "2026-03-09T18:00" }, "Event"),
  fails(
    "an event that ends too early in another zone",
    { name: "A", street: "B", date: "2026-03-09T19:30Z", endDate: "2026-03-09T20:00+01:00" },
    "Event",
  ),
];
export default samples;

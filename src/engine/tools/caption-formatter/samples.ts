import type { OptionValues, Output, Sample } from "../../core/contract";

const posts = (name: string, caption: string, options: OptionValues, check: (list: string[], facts: string) => boolean, hashtags = ""): Sample => ({
  name,
  inputs: { caption, hashtags },
  options,
  expect: (output: Output) => {
    if (output.kind !== "text") throw new Error("Not text");
    if (!check(output.value.split("\n\n---\n\n"), output.facts.join("|"))) throw new Error(`${output.value.slice(0, 300)} ${output.facts.join("|")}`);
  },
});

const sentence = "This is a sentence about the launch. ";

const samples: Sample[] = [
  { name: "hashtags", inputs: { caption: "Hello world", hashtags: "launch, #Launch new_thing 2026" }, expect: "Hello world\n\n#launch #new_thing" },
  posts("thread", sentence.repeat(20), {}, (list) => list.length === 3 && list.every((p, i) => p.length <= 280 && p.endsWith(`. ${i + 1}/3`))),
  posts("manual break", "One\n---\nTwo", { number: false }, (list) => list.join(",") === "One,Two"),
  posts("long word", "a".repeat(700), { number: false }, (list) => list.map((p) => p.length).join(",") === "280,280,140"),
  posts("wide characters on x", "漢".repeat(200), { number: false }, (list) => list.length === 2 && list[0].length === 140),
  posts("link counts 23", `${"a".repeat(250)} https://example.com/${"b".repeat(100)}`, {}, (list) => list.length === 1),
  posts("instagram breaks", "One\n\nTwo", { platform: "instagram" }, (list) => list[0] === "One\n\u2800\nTwo"),
  posts("instagram tags", "Hi", { platform: "instagram" }, (_, facts) => facts.includes("allows 5"), "a b c d e f"),
  posts("custom limit", "one two three four five six", { platform: "custom", limit: 20, number: false }, (list) => list.every((p) => p.length <= 20)),
  { name: "empty", inputs: { caption: "  " }, error: "invalid_input" },
  { name: "too long", inputs: { caption: "a ".repeat(30_000) }, error: "too_large" },
  posts("full stop after a link is counted", `https://a.com/x. ${"a".repeat(256)}`, { number: false }, (list) => list.length === 2),
];
export default samples;

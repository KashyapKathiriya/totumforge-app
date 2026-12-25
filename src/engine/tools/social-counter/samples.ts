import type { Output, Sample } from "../../core/contract";

const row = (label: string, value: string, note?: string) => (output: Output) => {
  if (output.kind !== "record") throw new Error("Expected rows");
  const found = output.rows.find((r) => r.label === label);
  if (found?.value !== value || (note && found.note !== note)) throw new Error(JSON.stringify(found));
};

const samples: Sample[] = [
  { name: "counts a short post", inputs: { text: "Hello #wood" }, expect: row("X post", "11 / 280", "269 left") },
  { name: "X counts a link as 23", inputs: { text: "See https://example.com/a/very/long/path/indeed." }, expect: row("X post", "28 / 280") },
  { name: "X counts wide letters twice", inputs: { text: "木工👨‍👩‍👧" }, expect: row("X post", "6 / 280") },
  { name: "Mastodon leaves out the server", inputs: { text: "@asha@example.social hi" }, expect: row("Mastodon post", "8 / 500") },
  { name: "says when it is too long", inputs: { text: "a".repeat(301) }, expect: row("Bluesky post", "301 / 300", "1 over") },
  { name: "splits a long text message", inputs: { text: "a".repeat(161) }, expect: row("Text message (SMS)", "161 in 2 messages") },
  { name: "special letters shrink a message", inputs: { text: "ł".repeat(71) }, expect: row("Text message (SMS)", "71 in 2 messages") },
  { name: "previews the first lines", inputs: { text: "a\nb\nc\nd" }, expect: row("Instagram caption, first view", "a\nb\nc… more") },
  { name: "needs text", inputs: { text: "  " }, error: "invalid_input" },
];
export default samples;

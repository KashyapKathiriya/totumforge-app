import type { Output, Sample } from "../../core/contract";

const gives = (ratio: string, target: string, label: string, value: string): Sample => ({
  name: `${ratio} ${target} ${label}`,
  inputs: { ratio, target },
  expect: (output: Output) => {
    const found = output.kind === "record" ? output.rows.find((row) => row.label === label)?.value : output.kind;
    if (found !== value) throw new Error(String(found));
  },
});

const samples: Sample[] = [
  gives("1920 x 1080", "", "Simplest ratio", "16:9"),
  gives("1080x1920", "", "Close to", "16:9, turned upright"),
  gives("2.5:1.5", "", "Simplest ratio", "5:3"),
  gives("16:9", "1280w", "New size", "1280 × 720"),
  gives("4:3", "300h", "New size", "400 × 300"),
  gives("3:2", "100", "Rounded", "100 × 67"),
  { name: "zero", inputs: { ratio: "0:1" }, error: "invalid_input" },
  { name: "bad target", inputs: { ratio: "1:1", target: "big" }, error: "invalid_input" },
  gives("4.35:1", "", "Simplest ratio", "87:20"),
];
export default samples;

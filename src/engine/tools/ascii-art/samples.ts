import type { Output, Sample } from "../../core/contract";

const text = (output: Output) => (output.kind === "text" ? output.value : "");

const samples: Sample[] = [
  { name: "draws banner letters", inputs: { text: "Hi" }, expect: "#   #  ###\n#   #   #\n#   #   #\n#####   #\n#   #   #\n#   #   #\n#   #  ###" },
  { name: "half blocks", inputs: { text: "T" }, options: { fill: "half" }, expect: "▀▀█▀▀\n  █\n  █\n  ▀" },
  {
    name: "box without banner",
    inputs: { text: "ab\nabcd" },
    options: { banner: false, frame: "single" },
    expect: "┌──────┐\n│ ab   │\n│ abcd │\n└──────┘",
  },
  {
    name: "wide characters line up",
    inputs: { text: "中\nab" },
    options: { banner: false, frame: "plain" },
    expect: "+----+\n| 中 |\n| ab |\n+----+",
  },
  { name: "comment", inputs: { text: "note */" }, options: { banner: false, comment: "block" }, expect: "/*\n * note * /\n */" },
  {
    name: "wraps to the width",
    inputs: { text: "ONE TWO" },
    options: { width: 30 },
    expect: (o) => {
      const lines = text(o).split("\n");
      if (lines.length !== 15 || lines.some((l) => l.length > 30)) throw new Error(text(o));
    },
  },
  { name: "letter without a shape", inputs: { text: "é" }, error: "invalid_input" },
  { name: "empty", inputs: { text: "" }, error: "invalid_input" },
];
export default samples;

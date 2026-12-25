import type { Output, Sample } from "../../core/contract";

const shows = (wanted: Record<string, string | RegExp>) => (output: Output) => {
  if (output.kind !== "record") throw new Error("Expected a record");
  for (const [label, value] of Object.entries(wanted)) {
    const found = output.rows.find((row) => row.label === label)?.value ?? "";
    if (typeof value === "string" ? found !== value : !value.test(found)) throw new Error(`${label}: ${found}`);
  }
};
const gives = (text: string, background: string, wanted: Record<string, string | RegExp>): Sample => ({
  name: `${text} on ${background}`,
  inputs: { text, background },
  expect: shows(wanted),
});

const samples: Sample[] = [
  gives("#000000", "#ffffff", { "Contrast (WCAG 2.2)": "21.00:1", APCA: "Lc 106.0", "AAA normal text": "Pass" }),
  gives("white", "black", { APCA: "Lc -107.9" }),
  gives("#888", "#fff", { "Contrast (WCAG 2.2)": "3.54:1", APCA: "Lc 63.1", "AA normal text": "Fail", "Nearest passing text": /^#7[0-7]/ }),
  gives("#fff", "#888", { APCA: "Lc -68.5" }),
  gives("#777777", "#777777", { "Contrast (WCAG 2.2)": "1.00:1", APCA: "Lc 0.0" }),
  gives("rgb(0 0 0 / 0%)", "#ffffff", { "Contrast (WCAG 2.2)": "1.00:1" }),
  { name: "not a color", inputs: { text: "wood", background: "#fff" }, error: "invalid_input" },
  { name: "empty", inputs: { text: "", background: "#fff" }, error: "invalid_input" },
];
export default samples;

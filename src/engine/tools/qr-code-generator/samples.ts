import type { InputValues, OptionValues, Output, Sample } from "../../core/contract";
import { contentFor } from "./content";

const svg = async (output: Output) => {
  if (output.kind !== "file" || output.file.type !== "image/svg+xml") throw new Error("Expected an SVG");
  return { text: await output.file.blob.text(), facts: output.facts };
};
const passes = async (output: Output) => {
  const { facts } = await svg(output);
  if (facts[0] !== "Test scan passed") throw new Error(facts[0]);
};
/** Checks the text inside the code. The scan test then shows that the code really holds it. */
const holds = (name: string, inputs: InputValues, options: OptionValues, content: string): Sample => ({
  name,
  inputs,
  options,
  expect: async (output) => {
    const found = contentFor(inputs, options);
    if (found !== content) throw new Error(`Unexpected content: ${JSON.stringify(found)}`);
    await passes(output);
  },
});

const samples: Sample[] = [
  { name: "makes a code for a link", inputs: { text: "https://example.com" }, expect: passes },
  { name: "makes a code for other alphabets", inputs: { text: "नमस्ते, こんにちは 🔧" }, expect: passes },
  { name: "handles a long text", inputs: { text: "Measure twice, cut once. ".repeat(80) }, expect: passes },
  holds(
    "escapes Wi-Fi details",
    { network: "Shop; 2", password: ' a:b"c ' },
    { kind: "wifi", hidden: true },
    'WIFI:T:WPA;S:Shop\\; 2;P: a\\:b\\"c ;H:true;;',
  ),
  holds("makes an open network", { network: "Cafe" }, { kind: "wifi" }, "WIFI:T:nopass;S:Cafe;;"),
  holds(
    "makes a contact",
    { name: "Asha M Rao", phone: "+91 1", company: "Rao, Ltd" },
    { kind: "contact" },
    "BEGIN:VCARD\r\nVERSION:3.0\r\nN:Rao;Asha M\r\nFN:Asha M Rao\r\nORG:Rao\\, Ltd\r\nTEL:+91 1\r\nEND:VCARD",
  ),
  holds(
    "makes an event",
    { title: "Open day", start: "2027-01-16T10:00", end: "2027-01-16T13:30" },
    { kind: "event" },
    "BEGIN:VCALENDAR\r\nVERSION:2.0\r\nBEGIN:VEVENT\r\nSUMMARY:Open day\r\nDTSTART:20270116T100000\r\nDTEND:20270116T133000\r\nEND:VEVENT\r\nEND:VCALENDAR",
  ),
  {
    name: "uses the chosen colors, size and dots",
    inputs: { text: "a" },
    options: { color: "#112233", background: "#ffeedd", size: 300, shape: "dots" },
    expect: async (output) => {
      const { text } = await svg(output);
      if (!["#112233", "#ffeedd", 'width="300"', "a.45.45"].every((part) => text.includes(part))) throw new Error(text.slice(0, 300));
    },
  },
  {
    name: "warns about faint colors",
    inputs: { text: "a" },
    options: { color: "#cccccc" },
    expect: async (output) => {
      if (!(await svg(output)).facts[0].includes("contrast")) throw new Error("Expected a warning");
    },
  },
  { name: "needs text", inputs: { text: " " }, error: "invalid_input" },
  { name: "needs a network name", inputs: { password: "x" }, options: { kind: "wifi" }, error: "invalid_input" },
  {
    name: "sees an event that ends too early",
    inputs: { title: "a", start: "2027-01-02T10:00", end: "2027-01-01T10:00" },
    options: { kind: "event" },
    error: "invalid_input",
  },
  { name: "refuses text that does not fit", inputs: { text: "x".repeat(4000) }, error: "too_large" },
];
export default samples;

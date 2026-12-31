import { PDFDocument } from "@cantoo/pdf-lib";
import type { Output, Sample } from "../../core/contract";
import { readResume } from "./model";

const text = `# Asha Rao
Furniture maker
asha@example.com | +91 98765 43210 | Pune

## Experience
### Lead joiner, Example Workshop | 2022 to now
- Built 40 kitchens

## Skills
Joinery, finishing`;

const pages = (wanted: number) => async (output: Output) => {
  if (output.kind !== "file") throw new Error("Expected a file");
  const found = (await PDFDocument.load(await output.file.blob.arrayBuffer())).getPageCount();
  if (found !== wanted) throw new Error(`${found} pages`);
};

const samples: Sample[] = [
  { name: "one page", inputs: { resume: text }, expect: pages(1) },
  { name: "classic", inputs: { resume: text }, options: { theme: "classic" }, expect: pages(1) },
  { name: "compact", inputs: { resume: text }, options: { theme: "compact", paper: "letter" }, expect: pages(1) },
  { name: "banner", inputs: { resume: text }, options: { theme: "banner" }, expect: pages(1) },
  { name: "plain", inputs: { resume: text }, options: { theme: "plain" }, expect: pages(1) },
  { name: "runs over to more pages", inputs: { resume: `${text}\n${"- More work\n".repeat(80)}` }, expect: pages(2) },
  {
    name: "JSON and back",
    inputs: { resume: text },
    options: { as: "json" },
    expect: async (output) => {
      if (output.kind !== "file") throw new Error("Expected a file");
      const again = readResume(await output.file.blob.text());
      if (JSON.stringify(again) !== JSON.stringify(readResume(text))) throw new Error("Changed on the way");
      if (again.contact.length !== 3 || again.sections[0].entries[0].side !== "2022 to now") throw new Error(JSON.stringify(again));
    },
  },
  { name: "needs a name", inputs: { resume: "## Skills\nx" }, error: "invalid_input" },
  { name: "rejects broken JSON", inputs: { resume: "{ name" }, error: "invalid_input" },
  { name: "rejects other JSON", inputs: { resume: '{"a":1}' }, error: "invalid_input" },
  { name: "rejects nothing", inputs: { resume: "" }, error: "invalid_input" },
];
export default samples;

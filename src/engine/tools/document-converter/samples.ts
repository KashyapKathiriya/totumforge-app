import { strFromU8, strToU8, unzipSync, zipSync } from "fflate";
import type { Output, Sample } from "../../core/contract";
import { sampleFiles } from "./sample-files";

const file = async (output: Output) => {
  if (output.kind !== "file") throw new Error("Expected a file");
  return output.file;
};
const holds =
  (...wanted: string[]) =>
  async (output: Output) => {
    const text = await (await file(output)).blob.text();
    for (const part of wanted) if (!text.includes(part)) throw new Error(`Missing ${part} in ${text}`);
  };
const inside =
  (part: string, ...wanted: string[]) =>
  async (output: Output) => {
    const xml = strFromU8(unzipSync(new Uint8Array(await (await file(output)).blob.arrayBuffer()))[part]);
    for (const one of wanted) if (!xml.includes(one)) throw new Error(`Missing ${one} in ${xml}`);
  };
const text = (name: string, value: string) => ({ files: [{ name, blob: new Blob([value]) }] });

const RTF = String.raw`{\rtf1\ansi{\fonttbl{\f0 Arial;}}{\stylesheet{\s1 heading 1;}}\pard\s1 Title\par\pard Some {\b bold} and caf\'e9 \u8364?\par\trowd\intbl A\cell B\cell\row\pard End\par}`;

const PPTX = () =>
  zipSync(
    Object.fromEntries(
      Object.entries({
        "ppt/presentation.xml": '<p:presentation><p:sldIdLst><p:sldId id="256" r:id="rId1"/></p:sldIdLst></p:presentation>',
        "ppt/_rels/presentation.xml.rels": '<Relationships><Relationship Id="rId1" Type="slide" Target="slides/slide1.xml"/></Relationships>',
        "ppt/slides/slide1.xml":
          '<p:sld><p:cSld><p:spTree><p:sp><p:nvSpPr><p:nvPr><p:ph type="title"/></p:nvPr></p:nvSpPr><p:txBody><a:p><a:r><a:t>Opening</a:t></a:r></a:p></p:txBody></p:sp><p:sp><p:nvSpPr><p:nvPr><p:ph type="body"/></p:nvPr></p:nvSpPr><p:txBody><a:p><a:r><a:t>First point</a:t></a:r></a:p></p:txBody></p:sp></p:spTree></p:cSld></p:sld>',
      }).map(([path, xml]) => [path, strToU8(xml)]),
    ),
  ) as Uint8Array<ArrayBuffer>;

const samples = async (): Promise<Sample[]> => {
  const files = { files: await sampleFiles() };
  return [
    { name: "turns ODT into Word", inputs: files, expect: inside("word/document.xml", "Workshop plan", "Heading1", "<w:b/>", "<w:tbl>") },
    { name: "writes Markdown", inputs: files, options: { to: "markdown" }, expect: holds("# Workshop plan", "**bench**", "- Buy oak", "| Leg | 720 |") },
    { name: "writes ODT", inputs: files, options: { to: "odt" }, expect: inside("content.xml", "Sharpen the chisels", "table:table") },
    { name: "writes a book", inputs: files, options: { to: "epub" }, expect: inside("book/c1.xhtml", "<h1>Workshop plan</h1>") },
    {
      name: "writes a PDF",
      inputs: files,
      options: { to: "pdf" },
      expect: async (output) => {
        if (!(await file(output)).name.endsWith(".pdf")) throw new Error("Not a PDF");
      },
    },
    { name: "reads Rich Text", inputs: text("a.rtf", RTF), options: { to: "markdown" }, expect: holds("# Title", "**bold**", "café €", "| A | B |", "End") },
    {
      name: "reads slides",
      inputs: { files: [{ name: "a.pptx", blob: new Blob([PPTX()]) }] },
      options: { to: "markdown" },
      expect: holds("# Opening", "- First point"),
    },
    { name: "reads plain text", inputs: text("a.txt", "One\n\nTwo"), options: { to: "html" }, expect: holds("<p>One</p>", "<p>Two</p>") },
    { name: "rejects another ZIP", inputs: { files: [{ name: "a.zip", blob: new Blob([zipSync({ "a.txt": strToU8("x") }) as Uint8Array<ArrayBuffer>]) }] }, error: "unsupported_format" },
    { name: "rejects an empty document", inputs: text("a.txt", " "), error: "invalid_input" },
  ];
};
export default samples;

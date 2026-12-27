import { PDFDocument } from "@cantoo/pdf-lib";
import type { Output, Sample } from "../../core/contract";
import { sampleFiles } from "./sample-files";

const load = async (output: Output) => {
  if (output.kind !== "file") throw new Error("Expected a file");
  return PDFDocument.load(await output.file.blob.arrayBuffer(), { updateMetadata: false });
};

const samples = async (): Promise<Sample[]> => {
  const files = { files: await sampleFiles() };
  return [
    {
      name: "shows the information",
      inputs: files,
      expect: (output) => {
        if (output.kind !== "record") throw new Error("Expected rows");
        const values = output.rows.map((row) => row.value);
        for (const want of ["A. Carpenter", "internal draft", "2026-03-04 09:30:00 UTC"])
          if (!values.includes(want)) throw new Error(`Missing ${want}: ${values}`);
      },
    },
    {
      name: "edits and clears fields",
      inputs: files,
      options: { mode: "edit", title: "Figures", author: "-" },
      expect: async (output) => {
        const pdf = await load(output);
        if (pdf.getTitle() !== "Figures" || pdf.getAuthor()) throw new Error(`${pdf.getTitle()} / ${pdf.getAuthor()}`);
      },
    },
    {
      name: "removes everything",
      inputs: files,
      options: { mode: "remove" },
      expect: async (output) => {
        const pdf = await load(output);
        const left = [pdf.getTitle(), pdf.getAuthor(), pdf.getProducer(), pdf.getCreationDate()].filter(Boolean);
        if (left.length) throw new Error(`Left: ${left}`);
      },
    },
    { name: "needs something to edit", inputs: files, options: { mode: "edit" }, error: "invalid_input" },
    { name: "rejects a damaged file", inputs: { files: [{ name: "d.pdf", blob: new Blob(["%PDF-1.7\nno"]) }] }, error: "invalid_input" },
    {
      name: "keeps the commas between keywords",
      inputs: files,
      options: { mode: "edit", keywords: "annual report, 2026" },
      expect: async (output) => {
        const words = (await load(output)).getKeywords();
        if (words !== "annual report, 2026") throw new Error(words);
      },
    },
  ];
};
export default samples;

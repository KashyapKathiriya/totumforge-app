import { PDFDocument } from "@cantoo/pdf-lib";
import type { Output, Sample } from "../../core/contract";
import { makePdf } from "../../core/sample-pdf";
import { sampleFiles } from "./sample-files";

const load = async (output: Output) => {
  if (output.kind !== "file") throw new Error("Expected a file");
  return PDFDocument.load(await output.file.blob.arrayBuffer());
};

const samples = async (): Promise<Sample[]> => {
  const files = { files: await sampleFiles() };
  const values = "name=Ada Carpenter; newsletter=yes; level=advanced; course=Joinery";
  return [
    {
      name: "lists the fields",
      inputs: files,
      expect: (output) => {
        if (output.kind !== "record" || output.rows.length !== 4) throw new Error(JSON.stringify(output));
      },
    },
    {
      name: "fills and keeps the form editable",
      inputs: files,
      options: { mode: "fill", values },
      expect: async (output) => {
        const form = (await load(output)).getForm();
        const got = [
          form.getTextField("name").getText(),
          form.getCheckBox("newsletter").isChecked(),
          form.getRadioGroup("level").getSelected(),
          form.getDropdown("course").getSelected()[0],
        ].join();
        if (got !== "Ada Carpenter,true,advanced,Joinery") throw new Error(got);
      },
    },
    {
      name: "flattens",
      inputs: files,
      options: { mode: "fill", values: '{"name": "Ada", "newsletter": false}', flatten: true },
      expect: async (output) => {
        const left = (await load(output)).getForm().getFields().length;
        if (left) throw new Error(`${left} fields left`);
      },
    },
    {
      name: "saves the values",
      inputs: files,
      options: { mode: "save" },
      expect: async (output) => {
        if (output.kind !== "file" || !(await output.file.blob.text()).includes('"newsletter": false')) throw new Error("No values");
      },
    },
    { name: "rejects an unknown field", inputs: files, options: { mode: "fill", values: "age=3" }, error: "invalid_input" },
    { name: "rejects an unknown choice", inputs: files, options: { mode: "fill", values: "course=Forging" }, error: "invalid_input" },
    { name: "rejects broken values", inputs: files, options: { mode: "fill", values: "{oops" }, error: "invalid_input" },
    { name: "rejects letters the font lacks", inputs: files, options: { mode: "fill", values: "name=王" }, error: "invalid_input" },
    { name: "says when there is no form", inputs: { files: [await makePdf("a.pdf", ["x"])] }, error: "invalid_input" },
  ];
};
export default samples;

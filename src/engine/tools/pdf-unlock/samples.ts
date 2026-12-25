import type { Output, Sample } from "../../core/contract";
import { makePdf } from "../../core/sample-pdf";
import { readPdf } from "../../core/pdfjs";
import { PDFDocument, StandardFonts } from "@cantoo/pdf-lib";

const open = async (output: Output) => {
  if (output.kind !== "file") throw new Error("Expected a file");
  if ((await output.file.blob.text()).includes("/Encrypt")) throw new Error("Still has a lock");
  await PDFDocument.load(await output.file.blob.arrayBuffer());
  const { task, pdf } = await readPdf(output.file, "", "x");
  const content = await (await pdf.getPage(1)).getTextContent();
  await task.destroy();
  if (!content.items.some((item) => "str" in item && item.str.includes("Prices"))) throw new Error("Lost the text");
};

async function made(algorithm: "AES-256" | "AES-128", userPassword: string, ownerPassword: string) {
  const pdf = await PDFDocument.create();
  pdf.addPage().drawText("Prices", { font: await pdf.embedFont(StandardFonts.Helvetica) });
  pdf.encrypt({ algorithm, userPassword, ownerPassword, permissions: {} });
  return { files: [{ name: "r.pdf", blob: new Blob([(await pdf.save()) as Uint8Array<ArrayBuffer>]) }] };
}

const samples = async (): Promise<Sample[]> => {
  const files = { files: [await makePdf("l.pdf", ["Prices"], "clamp")] };
  const limited = await made("AES-256", "", "boss");
  return [
    { name: "removes the password", inputs: files, options: { password: "clamp" }, expect: open },
    { name: "opens an older AES-128 file", inputs: await made("AES-128", "u", "o"), options: { password: "u" }, expect: open },
    { name: "removes limits with the owner password", inputs: limited, options: { password: "boss" }, expect: open },
    { name: "refuses a wrong owner password", inputs: limited, options: { password: "guess" }, error: "password_required" },
    { name: "refuses a wrong password", inputs: files, options: { password: "vise" }, error: "password_required" },
    { name: "needs the password", inputs: files, error: "password_required" },
    { name: "needs it for limits too", inputs: limited, error: "password_required" },
    { name: "says when nothing is locked", inputs: { files: [await makePdf("p.pdf", ["x"])] }, error: "invalid_input" },
  ];
};
export default samples;

import { PDFDocument } from "@cantoo/pdf-lib";
import { ToolError, type FileItem, type RunTool } from "../../core/contract";
import { checkPdf, damagedPdf, openPdf } from "../../core/pdf";
import { dropUnused, pdfName, pdfResult } from "../../core/pdf-tools";
import { count } from "../../core/text";

export const run: RunTool = async (inputs, options) => {
  const [file] = inputs.files as FileItem[];
  await checkPdf(file);
  const probe = await PDFDocument.load(await file.blob.arrayBuffer(), { ignoreEncryption: true, updateMetadata: false }).catch((error: Error) => {
    throw damagedPdf(file, undefined, error.message);
  });
  if (!probe.isEncrypted)
    throw new ToolError("invalid_input", `${file.name} is not locked.`, { fix: "There is nothing to remove. Use the file as it is." });
  const password = String(options.password);
  if (!password)
    throw new ToolError("password_required", `Type the password of ${file.name}.`, {
      fix: "For a file that opens freely but limits copying or printing, this is the owner password.",
    });
  const pdf = await openPdf(file, { password, fix: "Check the password. This tool cannot guess or break it." });
  await dropUnused(pdf);
  return pdfResult(pdf, pdfName(file.name, "unlocked"), ["Password and limits removed", count(pdf.getPageCount(), "page")]);
};

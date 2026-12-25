import { ToolError, type FileItem, type RunTool } from "../../core/contract";
import { openForEditing, pdfName, pdfResult } from "../../core/pdf-tools";
import { count, textOutput } from "../../core/text";
import { addMarks, readMarks } from "./marks";

export const run: RunTool = async (inputs, options) => {
  const [file] = (inputs.files ?? []) as FileItem[];
  if (!file) throw new ToolError("invalid_input", "There is no file yet.", { fix: "Add a PDF." });
  const pdf = await openForEditing(file, { password: String(options.password), fix: "Type its password in the box." });
  if (options.action === "info") return textOutput(JSON.stringify({ pages: pdf.getPageCount() }), [], "json");
  const marks = readMarks(String(options.marks), pdf.getPageCount());
  await addMarks(pdf, marks);
  return pdfResult(pdf, pdfName(file.name, "annotated"), [count(marks.length, "mark")]);
};

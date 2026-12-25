import { ToolError, type FileItem, type RunTool } from "../../core/contract";
import { openPdf } from "../../core/pdf";
import { dropUnused, pdfName, pdfResult } from "../../core/pdf-tools";

export const run: RunTool = async (inputs, options) => {
  const [file] = inputs.files as FileItem[];
  const open = String(options.password);
  const owner = String(options.owner);
  const current = String(options.current);
  const limited = !(options.printing && options.copying && options.editing && options.annotating && options.forms);
  if (!open && !limited)
    throw new ToolError("invalid_input", "There is no password yet.", {
      fix: "Type a password to open the file, or switch off something that readers may do.",
    });
  if (open && owner === open && limited)
    throw new ToolError("invalid_input", "With the same two passwords, anyone who opens the file may do everything.", {
      fix: "Use a different owner password, or leave it empty.",
    });
  const pdf = await openPdf(file, { password: current, fix: "Type the current password under More options." });
  await dropUnused(pdf);
  // Without an owner password of its own, the open password would also lift every limit.
  const random = Array.from(crypto.getRandomValues(new Uint8Array(24)), (b) => b.toString(16).padStart(2, "0")).join("");
  try {
    pdf.encrypt({
      algorithm: "AES-256",
      userPassword: open,
      ownerPassword: owner || random,
      permissions: {
        printing: options.printing ? "highResolution" : false,
        copying: Boolean(options.copying),
        modifying: Boolean(options.editing),
        documentAssembly: Boolean(options.editing),
        annotating: Boolean(options.annotating),
        fillingForms: Boolean(options.forms),
        contentAccessibility: true,
      },
    });
  } catch (error) {
    throw new ToolError("invalid_input", `${file.name} cannot be locked.`, {
      fix: "Files made for long-term archiving (PDF/A) may not be locked. Print it to a plain PDF first.",
      details: error instanceof Error ? error.message : String(error),
    });
  }
  const facts = ["AES-256", open ? "Password needed to open" : "Opens without a password"];
  if (limited) facts.push("Limits work only in readers that honor them");
  return pdfResult(pdf, pdfName(file.name, "protected"), facts);
};

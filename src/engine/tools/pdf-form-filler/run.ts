import { PDFDict, PDFName, StandardFonts } from "@cantoo/pdf-lib";
import { ToolError, type FileItem, type RunTool } from "../../core/contract";
import { baseName, safeName } from "../../core/files";
import { checkLetters, openForEditing, pdfName, pdfResult } from "../../core/pdf-tools";
import { count } from "../../core/text";
import { describe, fill, parseValues } from "./fields";

export const run: RunTool = async (inputs, options) => {
  const [file] = inputs.files as FileItem[];
  const pdf = await openForEditing(file, { password: String(options.password), fix: "Type its password under More options." });
  const acro = pdf.catalog.lookup(PDFName.of("AcroForm"));
  const xfa = acro instanceof PDFDict && acro.has(PDFName.of("XFA"));
  const form = acro ? pdf.getForm() : undefined;
  const fields = form?.getFields() ?? [];
  if (!form || !fields.length)
    throw new ToolError("invalid_input", `${file.name} has no form fields.`, {
      fix: xfa ? "It is an XFA form, which only some Adobe programs can fill." : "To write on it, use Sign PDF or Watermark PDF.",
    });
  const mode = String(options.mode);

  if (mode === "list" || mode === "save") {
    const found = fields.flatMap((field) => {
      const about = describe(field);
      return about ? [{ name: field.getName(), ...about }] : [];
    });
    if (mode === "save") {
      const json = JSON.stringify(Object.fromEntries(found.map((f) => [f.name, f.value])), null, 2);
      const blob = new Blob([json], { type: "application/json" });
      return {
        kind: "file",
        file: { name: `${safeName(baseName(file.name))} values.json`, blob, type: "application/json" },
        facts: [count(found.length, "field")],
      };
    }
    return {
      kind: "record",
      rows: found.map((f) => ({
        label: f.name,
        value: Array.isArray(f.value) ? f.value.join(", ") : f.value === true ? "yes" : f.value === false ? "no" : f.value,
        note: f.choices ? `${f.type}: ${f.choices.join(", ")}` : f.type,
      })),
      facts: [count(found.length, "field")],
    };
  }

  const values = parseValues(String(options.values));
  const names = new Map(fields.map((field) => [field.getName(), field]));
  for (const [name, value] of values) {
    const field = names.get(name);
    if (!field)
      throw new ToolError("invalid_input", `There is no field called ${name}.`, {
        fix: `The fields are: ${[...names.keys()].slice(0, 30).join(", ")}.`,
      });
    fill(field, value);
  }
  const font = await pdf.embedFont(StandardFonts.Helvetica);
  for (const [name] of values) {
    const about = describe(names.get(name)!);
    if (about && typeof about.value !== "boolean" && about.type !== "One of") checkLetters(font, [about.value].flat().join(""));
  }
  try {
    form.updateFieldAppearances(font);
    if (options.flatten) form.flatten({ updateFieldAppearances: false });
  } catch (error) {
    throw new ToolError("invalid_input", "The form cannot be redrawn.", {
      fix: "Use Latin letters only. If that does not help, the form is damaged.",
      details: error instanceof Error ? error.message : String(error),
    });
  }
  const facts = [`${count(values.length, "field")} filled`, options.flatten ? "Flattened: no longer editable" : "Still editable"];
  if (xfa) facts.push("The XFA version of the form was removed");
  return pdfResult(pdf, pdfName(file.name, "filled"), facts);
};

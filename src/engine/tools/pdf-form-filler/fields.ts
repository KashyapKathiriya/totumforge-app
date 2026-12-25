import { PDFCheckBox, PDFDropdown, PDFOptionList, PDFRadioGroup, PDFTextField, type PDFField } from "@cantoo/pdf-lib";
import { ToolError } from "../../core/contract";

export type Value = string | boolean | string[];

export function describe(field: PDFField): { type: string; value: Value; choices?: string[] } | null {
  if (field instanceof PDFTextField) return { type: field.isMultiline() ? "Long text" : "Text", value: field.getText() ?? "" };
  if (field instanceof PDFCheckBox) return { type: "Check box", value: field.isChecked() };
  if (field instanceof PDFRadioGroup) return { type: "One of", value: field.getSelected() ?? "", choices: field.getOptions() };
  if (field instanceof PDFDropdown) return { type: "Drop-down", value: field.getSelected()[0] ?? "", choices: field.getOptions() };
  if (field instanceof PDFOptionList) return { type: "List", value: field.getSelected(), choices: field.getOptions() };
  // Buttons and signature fields hold nothing to type.
  return null;
}

/** Reads {"name": "Ann"} or name=Ann; agree=yes. */
export function parseValues(text: string): [string, unknown][] {
  if (!text.trim()) return [];
  if (text.trim().startsWith("{")) {
    try {
      return Object.entries(JSON.parse(text) as Record<string, unknown>);
    } catch (error) {
      throw new ToolError("invalid_input", "The values are not valid JSON.", {
        fix: 'Write them like {"name": "Ann"}, or as name=Ann; agree=yes.',
        details: String(error),
      });
    }
  }
  return text
    .split(/[;\n]/)
    .filter((part) => part.trim())
    .map((part) => {
      const at = part.indexOf("=");
      if (at < 1) throw new ToolError("invalid_input", `“${part.trim()}” has no field name and = sign.`, { fix: "Write name=Ann; agree=yes." });
      return [part.slice(0, at).trim(), part.slice(at + 1).trim()];
    });
}

export function fill(field: PDFField, given: unknown) {
  const name = field.getName();
  const text = Array.isArray(given) ? given.join(", ") : String(given ?? "");
  const oneOf = (value: string, choices: string[]) => {
    if (!choices.includes(value))
      throw new ToolError("invalid_input", `“${value}” is not a choice for ${name}.`, { fix: `Choose from: ${choices.join(", ")}.` });
    return value;
  };
  if (field.isReadOnly()) throw new ToolError("invalid_input", `The field ${name} is read only.`, { fix: "Leave it out of the values." });
  if (field instanceof PDFTextField) {
    const most = field.getMaxLength();
    if (most !== undefined && text.length > most)
      throw new ToolError("invalid_input", `${name} takes at most ${most} characters.`, { fix: "Shorten the value." });
    if (text.includes("\n")) field.enableMultiline();
    field.setText(text);
  } else if (field instanceof PDFCheckBox) {
    if (/^(yes|true|on|x|1)$/i.test(text)) field.check();
    else if (/^(no|false|off|0|)$/i.test(text)) field.uncheck();
    else throw new ToolError("invalid_input", `${name} is a check box.`, { fix: "Use yes or no." });
  } else if (field instanceof PDFRadioGroup) {
    if (text) field.select(oneOf(text, field.getOptions()));
    else field.clear();
  } else if (field instanceof PDFDropdown) {
    if (!text) field.clear();
    else field.select(field.isEditable() ? text : oneOf(text, field.getOptions()));
  } else if (field instanceof PDFOptionList) {
    const values = (Array.isArray(given) ? given.map(String) : text.split(",")).map((v) => v.trim()).filter(Boolean);
    if (values.length) field.select(values.map((v) => oneOf(v, field.getOptions())));
    else field.clear();
  } else throw new ToolError("invalid_input", `${name} cannot be filled in here.`, { fix: "Leave it out of the values." });
}

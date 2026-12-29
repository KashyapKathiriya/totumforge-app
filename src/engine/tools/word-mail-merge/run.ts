import { ToolError, type EngineFile, type FileItem, type RunTool } from "../../core/contract";
import { baseName, formatBytes, safeName, sniffFile } from "../../core/files";
import { editParagraphs, type Match } from "../../core/office-text";
import { openOffice, saveOffice } from "../../core/office-zip";
import { parseRecords, readTableFile, uniqueNames } from "../../core/table";
import { count } from "../../core/text";
import { packFiles } from "../../core/zip";

const MOST = 500;

export const run: RunTool = async (inputs, options, { signal, progress }) => {
  const files = inputs.files as FileItem[];
  const types = await Promise.all(files.map((file) => sniffFile(file.blob)));
  const template = files.find((_, i) => types[i] === "application/zip");
  const data = files.find((_, i) => types[i] === "text/plain");
  if (!template || !data || files.length !== 2)
    throw new ToolError("invalid_input", "Mail merge needs one Word template and one CSV file.", {
      fix: "In a spreadsheet, save your list as CSV, then add it with the template.",
    });
  const { records } = parseRecords(await readTableFile(data));
  const [header, ...rows] = records.filter((row) => row.some((cell) => cell.trim()));
  if (!rows?.length)
    throw new ToolError("invalid_input", `${data.name} has no rows under its header.`, { fix: "Put column names on the first line and one person on each line after." });
  if (rows.length > MOST) throw new ToolError("too_large", `${data.name} has over ${MOST} rows.`, { fix: "Split the list and merge it in parts." });
  const columns = header.map((name) => name.trim().toLowerCase());
  const named = columns.indexOf(String(options.name).trim().toLowerCase());
  if (String(options.name).trim() && named < 0)
    throw new ToolError("invalid_input", `There is no column called ${String(options.name)}.`, { fix: `Use one of: ${header.join(", ")}.` });

  const names = uniqueNames(
    rows.map((row, i) => safeName(named >= 0 && row[named]?.trim() ? row[named].trim() : `${baseName(template.name)} ${i + 1}`)),
    true,
  );
  const missing = new Set<string>();
  let filled = 0;
  let total = 0;
  const parts: EngineFile[] = [];
  for (const [i, row] of rows.entries()) {
    signal.throwIfAborted();
    progress(i / rows.length, `Row ${i + 1}`);
    const office = await openOffice(template, "Add a .docx or .pptx template.");
    filled += editParagraphs(office, (text) =>
      [...text.matchAll(/\{\{\s*([^{}]+?)\s*\}\}/g)].flatMap((match): Match[] => {
        const at = columns.indexOf(match[1].toLowerCase());
        if (at < 0) {
          missing.add(match[1]);
          return [];
        }
        return [{ from: match.index, to: match.index + match[0].length, with: row[at] ?? "" }];
      }),
    );
    const bytes = saveOffice(office);
    total += bytes.length;
    if (total > 300 * 1024 ** 2) throw new ToolError("too_large", "The merged files are over 300 MB.", { fix: "Use smaller pictures or fewer rows." });
    const extension = office.kind === "powerpoint" ? "pptx" : "docx";
    parts.push({ name: `${names[i]}.${extension}`, blob: new Blob([bytes], { type: "application/zip" }), type: "application/zip" });
  }
  if (!filled)
    throw new ToolError("invalid_input", "No {{marks}} in the template match a column.", {
      fix: `Write a mark such as {{${header[0]}}} where each value should go.`,
    });
  const facts = [count(rows.length, "document"), formatBytes(parts.reduce((sum, part) => sum + part.blob.size, 0))];
  if (missing.size) facts.push(`No column for: ${[...missing].join(", ")}`);
  return packFiles(parts, `${safeName(baseName(template.name))} merged`, facts);
};

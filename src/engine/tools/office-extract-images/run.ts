import { ToolError, type EngineFile, type FileItem, type RunTool } from "../../core/contract";
import { baseName, formatBytes, safeName } from "../../core/files";
import { openPackage } from "../../core/ooxml";
import { count } from "../../core/text";
import { packFiles } from "../../core/zip";

const FIX = "Add a .docx, .pptx, .xlsx, .odt or .epub file.";
const PICTURE = /\.(png|jpe?g|gif|bmp|tiff?|webp|svg|emf|wmf)$/i;
const TYPES: Record<string, string> = { png: "image/png", jpg: "image/jpeg", jpeg: "image/jpeg", gif: "image/gif", webp: "image/webp", svg: "image/svg+xml" };

export const run: RunTool = async (inputs) => {
  const [file] = inputs.files as FileItem[];
  const pack = await openPackage(file, FIX);
  // The preview of the first page is not a picture in the document.
  const paths = pack.paths.filter((path) => PICTURE.test(path) && !/(^|\/)(docProps|Thumbnails)\//.test(path)).sort();
  if (!paths.length) throw new ToolError("invalid_input", `${file.name} holds no pictures.`, { fix: "Charts and shapes drawn in the document are not picture files." });
  const used = new Set<string>();
  const parts: EngineFile[] = [];
  for (const path of paths) {
    const given = safeName(path.split("/").pop()!);
    let name = given;
    for (let n = 2; used.has(name.toLowerCase()); n++) name = given.replace(/(\.\w+)$/, ` ${n}$1`);
    used.add(name.toLowerCase());
    const type = TYPES[name.split(".").pop()!.toLowerCase()] ?? "application/octet-stream";
    parts.push({ name, type, blob: new Blob([(await pack.bytes(path))!], { type }) });
  }
  return packFiles(parts, `${safeName(baseName(file.name))} pictures`, [
    count(parts.length, "picture"),
    formatBytes(parts.reduce((sum, part) => sum + part.blob.size, 0)),
  ]);
};

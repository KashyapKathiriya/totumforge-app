import { ToolError, type FileItem, type RecordRow, type RunTool } from "../../core/contract";
import { formatBytes } from "../../core/files";
import { identifyBytes } from "./types";

export const run: RunTool = async (inputs) => {
  const [file] = inputs.files as FileItem[];
  if (!file.blob.size) throw new ToolError("invalid_input", `${file.name} is empty.`, { fix: "Choose a file with something in it." });
  // The start and end are enough, so large files open at once.
  const slice = async (from: number, to: number) => new Uint8Array(await file.blob.slice(from, to).arrayBuffer());
  let bytes = await slice(0, 131072);
  if (file.blob.size > bytes.length) {
    const tail = await slice(Math.max(bytes.length, file.blob.size - 65536), file.blob.size);
    const joined = new Uint8Array(bytes.length + tail.length);
    joined.set(bytes);
    joined.set(tail, bytes.length);
    bytes = joined;
  }
  const type = identifyBytes(bytes);
  const dot = file.name.lastIndexOf(".");
  const extension = dot > 0 ? file.name.slice(dot + 1).toLowerCase() : "";
  const unknown = !type.extensions.length;
  const matches = type.extensions.includes(extension);
  const usual = type.extensions
    .filter(Boolean)
    .slice(0, 3)
    .map((e) => `.${e}`)
    .join(", ");

  const rows: RecordRow[] = [
    { label: "Type", value: type.label },
    { label: "MIME type", value: type.mime },
    { label: "Name", value: file.name },
    { label: "Size", value: `${formatBytes(file.blob.size)} (${file.blob.size.toLocaleString("en")} bytes)` },
  ];
  if (usual) rows.push({ label: "Usual extension", value: usual });
  rows.push({
    label: "Name matches content",
    value: unknown ? "Cannot tell" : matches ? "Yes" : extension ? `No, .${extension} does not fit` : "The name has no extension",
    tone: unknown || (!matches && !extension) ? undefined : matches ? "good" : "bad",
  });
  // Such names try to look like a document.
  if (
    /\.(pdf|docx?|xlsx?|jpe?g|png|txt)\s*\.(exe|scr|bat|cmd|js|vbs|com|msi|ps1|lnk)$/i.test(file.name) ||
    /[\u202a-\u202e\u2066-\u2069]/.test(file.name)
  )
    rows.push({ label: "Warning", value: "The name is made to look like another kind of file", tone: "bad" });
  rows.push({ label: "First bytes", value: [...bytes.subarray(0, 16)].map((b) => b.toString(16).padStart(2, "0")).join(" ") });
  return { kind: "record", rows, facts: [type.label, unknown || matches ? "Read from the content" : "Check the extension"] };
};

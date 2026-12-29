/** Opens an Office or OpenDocument file so that parts of it can be changed and the rest kept as it was. */
import { strFromU8, strToU8, zipSync, type Zippable } from "fflate";
import { ToolError, type EngineFile } from "./contract";
import { openPackage } from "./ooxml";

export interface OfficeFile {
  kind: "word" | "excel" | "powerpoint" | "opendocument";
  parts: Map<string, Uint8Array>;
  read: (path: string) => string;
  write: (path: string, text: string) => void;
}

export async function openOffice(file: EngineFile, fix: string): Promise<OfficeFile> {
  const pack = await openPackage(file, fix);
  const kind = pack.has("word/document.xml")
    ? "word"
    : pack.has("xl/workbook.xml")
      ? "excel"
      : pack.has("ppt/presentation.xml")
        ? "powerpoint"
        : pack.has("content.xml")
          ? "opendocument"
          : null;
  if (!kind) throw new ToolError("unsupported_format", `${file.name} is not an Office document.`, { fix });
  const parts = new Map<string, Uint8Array>();
  for (const path of pack.paths) if (!path.endsWith("/")) parts.set(path, (await pack.bytes(path))!);
  return {
    kind,
    parts,
    read: (path) => strFromU8(parts.get(path) ?? new Uint8Array()),
    write: (path, text) => parts.set(path, strToU8(text)),
  };
}

export function saveOffice({ parts }: OfficeFile): Uint8Array<ArrayBuffer> {
  const out: Zippable = {};
  // OpenDocument files say what they are in a first part that is not packed.
  const paths = [...parts.keys()].sort((a, b) => Number(b === "mimetype") - Number(a === "mimetype"));
  for (const path of paths) out[path] = [parts.get(path)!, { level: path === "mimetype" || /\.(png|jpe?g|gif|mp4|mp3)$/i.test(path) ? 0 : 6 }];
  return zipSync(out) as Uint8Array<ArrayBuffer>;
}

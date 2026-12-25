import { createSHA256 } from "hash-wasm";
import { ToolError, type EngineFile, type FileItem, type RunTool } from "../../core/contract";
import { formatBytes } from "../../core/files";
import { count } from "../../core/text";
import { packFiles } from "../../core/zip";

const MB = 1024 ** 2;
const MOST = 500 * MB;
const UNITS: Record<string, number> = { kb: 1024, mb: MB };

async function sha256(blobs: Blob[], signal: AbortSignal) {
  const hash = await createSHA256();
  for (const blob of blobs)
    for (let at = 0; at < blob.size; at += 8 * MB) {
      signal.throwIfAborted();
      hash.update(new Uint8Array(await blob.slice(at, at + 8 * MB).arrayBuffer()));
    }
  return hash.digest("hex");
}

/** "photo.zip.003" gives the name "photo.zip" and the number 3. */
export const partOf = (name: string) => {
  const match = /^(.+)\.(\d{3,})$/.exec(name);
  return match && Number(match[2]) > 0 ? { base: match[1], number: Number(match[2]) } : null;
};

export const run: RunTool = async (inputs, options, { signal, progress }) => {
  const files = (inputs.files ?? []) as FileItem[];
  if (!files.length) throw new ToolError("invalid_input", "There are no files yet.", { fix: "Add a file to split, or parts to join." });
  if (files.reduce((sum, file) => sum + file.blob.size, 0) > MOST)
    throw new ToolError("too_large", "This is over 500 MB.", { fix: "Use a desktop program for very large files." });
  const lists = files.filter((file) => /\.sha256$/i.test(file.name));
  const parts = files.map((file, i) => ({ file, i, ...partOf(file.name) })).filter((part) => part.base !== undefined);
  const join = options.action === "join" || (options.action === "auto" && parts.length > 0 && parts.length + lists.length === files.length);

  if (!join) {
    if (files.length > 1) throw new ToolError("invalid_input", "Split one file at a time.", { fix: "Remove the others, or choose Join." });
    const [file] = files;
    const size = Math.round(Number(options.size) * UNITS[String(options.unit)]);
    if (!file.blob.size) throw new ToolError("invalid_input", `${file.name} is empty.`, { fix: "Add a file with something in it." });
    const total = Math.ceil(file.blob.size / size);
    if (total < 2)
      throw new ToolError("invalid_input", `${file.name} is ${formatBytes(file.blob.size)}, which already fits in one part.`, {
        fix: "Choose a smaller part size.",
      });
    if (total > 999) throw new ToolError("too_large", "This would make more than 999 parts.", { fix: "Choose a larger part size." });
    const out: EngineFile[] = [];
    let list = `${await sha256([file.blob], signal)}  ${file.name}\n`;
    for (let i = 0; i < total; i++) {
      progress(i / total, `Part ${i + 1} of ${total}`);
      const name = `${file.name}.${String(i + 1).padStart(3, "0")}`;
      const blob = file.blob.slice(i * size, (i + 1) * size);
      list += `${await sha256([blob], signal)}  ${name}\n`;
      out.push({ name, blob, type: "application/octet-stream" });
    }
    out.push({ name: `${file.name}.sha256`, blob: new Blob([list]), type: "text/plain" });
    return packFiles(out, `${file.name} parts`, [count(total, "part"), `${formatBytes(file.blob.size)} in all`, "SHA-256 list included"]);
  }

  if (!parts.length)
    throw new ToolError("invalid_input", "None of these files is a numbered part.", { fix: "Add files whose names end in .001, .002 and so on." });
  const base = parts[0].base!;
  const stray =
    parts.find((part) => part.base !== base) ?? files.map((file, i) => ({ file, i })).find(({ file }) => !partOf(file.name) && !lists.includes(file));
  if (stray)
    throw new ToolError("invalid_input", `${stray.file.name} does not belong with the parts of ${base}.`, {
      fix: "Join one file at a time.",
      file: stray.i,
    });
  parts.sort((a, b) => a.number! - b.number!);
  for (const [i, part] of parts.entries())
    if (part.number !== i + 1)
      throw new ToolError("invalid_input", part.number! < i + 1 ? `${part.file.name} was added twice.` : `Part ${i + 1} of ${base} is missing.`, {
        fix: "Add every part once.",
      });
  const known = new Map<string, string>();
  for (const list of lists)
    for (const [, hash, name] of (await list.blob.text()).matchAll(/^([\da-f]{64})[ \t]+\*?(.+?)\r?$/gim)) known.set(name, hash.toLowerCase());
  const blobs = parts.map((part) => part.file.blob);
  progress(0.3, "Checking");
  const whole = await sha256(blobs, signal);
  const wanted = known.get(base);
  if (wanted && wanted !== whole) {
    for (const part of parts) {
      const hash = known.get(part.file.name);
      if (hash && hash !== (await sha256([part.file.blob], signal)))
        throw new ToolError("invalid_input", `${part.file.name} is damaged: its checksum does not match.`, {
          fix: "Get that part again.",
          file: part.i,
        });
    }
    throw new ToolError("invalid_input", "The joined file does not match its checksum.", {
      fix: "A part is probably missing at the end. Add every part.",
    });
  }
  const blob = new Blob(blobs, { type: "application/octet-stream" });
  return {
    kind: "file",
    file: { name: base, blob },
    facts: [count(parts.length, "part"), formatBytes(blob.size), wanted ? "Checksum matches" : `Not checked, SHA-256 ${whole}`],
  };
};

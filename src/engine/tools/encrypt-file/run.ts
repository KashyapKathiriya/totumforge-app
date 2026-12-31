import { decodeBase64, encodeBase64 } from "../../core/base64";
import { ToolError, type EngineFile, type RunTool } from "../../core/contract";
import { formatBytes, safeName } from "../../core/files";
import { count, textOutput } from "../../core/text";
import { seal, unseal } from "../../core/seal";

const MAX = 200 * 1024 ** 2;

export const run: RunTool = async (inputs, options, { signal, progress }) => {
  const passphrase = String(inputs.passphrase ?? "");
  const encrypting = options.mode === "encrypt";
  if (!passphrase) throw new ToolError("password_required", "There is no passphrase yet.", { fix: "Type one in the passphrase box." });
  if (encrypting && [...passphrase].length < 8)
    throw new ToolError("invalid_input", "The passphrase is shorter than 8 characters.", { fix: "Use several unrelated words." });
  const file = typeof inputs.data === "object" ? (inputs.data as EngineFile) : null;
  const text = file ? "" : String(inputs.data ?? "");
  if (!file && !text) throw new ToolError("invalid_input", "There is nothing to work on yet.", { fix: "Type some text or open a file." });
  if ((file?.blob.size ?? text.length) > MAX) throw new ToolError("too_large", "This is over 200 MB.", { fix: "Split it into smaller files." });

  let bytes: Uint8Array<ArrayBuffer> = file ? new Uint8Array(await file.blob.arrayBuffer()) : new TextEncoder().encode(text);
  signal.throwIfAborted();
  progress(0.1, "Deriving the key");

  if (encrypting) {
    const sealed = await seal(bytes, file?.name ?? "", passphrase);
    signal.throwIfAborted();
    const facts = ["AES-256-GCM, Argon2id", `${formatBytes(sealed.length)}`, "A lost passphrase cannot be recovered"];
    if (options.write === "text") return { ...textOutput(encodeBase64(sealed), facts), wrap: true };
    const name = file ? `${safeName(file.name)}.tfenc` : "message.tfenc";
    const type = "application/octet-stream";
    return { kind: "file", file: { name, blob: new Blob([sealed], { type }), type }, facts };
  }

  // Pasted or saved Base64 is turned back into bytes first.
  if (new TextDecoder().decode(bytes.subarray(0, 6)) !== "TFENC1") {
    try {
      bytes = decodeBase64(new TextDecoder().decode(bytes));
    } catch {
      throw new ToolError("unsupported_format", "This was not encrypted by this tool.", { fix: "Open the .tfenc file, or paste its Base64 text." });
    }
  }
  const { name, data } = await unseal(bytes, passphrase);
  signal.throwIfAborted();
  if (!name) {
    const decoded = new TextDecoder("utf-8").decode(data);
    return { ...textOutput(decoded, ["Decrypted", count([...decoded].length, "character")]), wrap: true };
  }
  const type = "application/octet-stream";
  return { kind: "file", file: { name: safeName(name), blob: new Blob([data], { type }), type }, facts: ["Decrypted", formatBytes(data.length)] };
};

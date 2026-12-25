import { ToolError, type EngineFile, type RunTool } from "../../core/contract";
import { formatBytes } from "../../core/files";
import { textOutput } from "../../core/text";
import { complete, describe, isPrivate, parseKey, publicOnly, toBase64, writeDer, writeJwk, writePem, writeSsh } from "./keys";

export const run: RunTool = async (inputs, options) => {
  const given = (inputs.key ?? "") as string | EngineFile;
  const tooLarge = () => new ToolError("too_large", "This is too large to be one key.", { fix: "Paste a single key." });
  let source: string | Uint8Array;
  if (typeof given === "string") source = given;
  else {
    if (given.blob.size > 100_000) throw tooLarge();
    source = new Uint8Array(await given.blob.arrayBuffer());
  }
  if (source.length > 100_000) throw tooLarge();
  if (typeof source === "string" && !source.trim())
    throw new ToolError("invalid_input", "There is no key yet.", { fix: "Paste a PEM, JWK or SSH public key." });

  let key = await complete(parseKey(source));
  const to = String(options.to);
  if (options.publicOnly || to === "ssh") key = publicOnly(key);
  const facts = [describe(key)];
  if (isPrivate(key)) facts.push("Keep it secret");
  else if (to === "ssh") facts.push("SSH holds the public half only");

  if (to === "jwk") return textOutput(JSON.stringify(writeJwk(key), null, 2), facts, "json");
  if (to === "ssh") return { ...textOutput(writeSsh(key, String(options.comment)), facts), wrap: true };
  if (to === "der") {
    const blob = new Blob([writeDer(key, "pkcs8")], { type: "application/octet-stream" });
    return {
      kind: "file",
      file: { name: `${isPrivate(key) ? "private" : "public"}-key.der`, blob, type: blob.type },
      facts: [...facts, formatBytes(blob.size)],
    };
  }
  if (to === "base64") return { ...textOutput(toBase64(writeDer(key, "pkcs8")), facts), wrap: true };
  return textOutput(writePem(key, to === "legacy" ? "legacy" : "pkcs8"), facts);
};

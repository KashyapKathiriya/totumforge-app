import { ToolError, type EngineFile, type RunTool } from "../../core/contract";
import { count, recordOutput } from "../../core/text";

const bad = (kind: string) => new ToolError("invalid_input", `The key is not ${kind}.`, { fix: "Check the key, or change “Key is”." });

function keyBytes(text: string, as: string): Uint8Array {
  if (as === "text") return new TextEncoder().encode(text);
  const clean = text.replace(/\s/g, "");
  if (as === "hex") {
    if (!/^([\da-f]{2})+$/i.test(clean)) throw bad("hex");
    return Uint8Array.from(clean.match(/../g)!, (pair) => parseInt(pair, 16));
  }
  try {
    return Uint8Array.from(atob(clean.replace(/-/g, "+").replace(/_/g, "/")), (c) => c.charCodeAt(0));
  } catch {
    throw bad("Base64");
  }
}

export const run: RunTool = async (inputs, options) => {
  const raw = keyBytes(String(inputs.key ?? ""), String(options.keyAs));
  if (!raw.length) throw new ToolError("invalid_input", "The key is empty.", { fix: "Type the secret to sign with." });
  const message =
    typeof inputs.message === "string" ? new TextEncoder().encode(inputs.message) : await (inputs.message as EngineFile).blob.arrayBuffer();
  const key = await crypto.subtle.importKey("raw", new Uint8Array(raw), { name: "HMAC", hash: String(options.hash) }, false, ["sign"]);
  const signed = new Uint8Array(await crypto.subtle.sign("HMAC", key, message));
  const value = options.output === "hex" ? [...signed].map((b) => b.toString(16).padStart(2, "0")).join("") : btoa(String.fromCharCode(...signed));
  return recordOutput([[`HMAC-${options.hash}`, value]], [count(message.byteLength, "byte") + " signed"]);
};

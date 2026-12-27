import { ToolError } from "../../core/contract";

export interface Expected {
  hex: string;
  /** Empty when the line does not say. */
  algorithm: string;
  name: string;
}
const MOST = 20_000;

const hexOf = (text: string) => Array.from(atob(text), (c) => c.charCodeAt(0).toString(16).padStart(2, "0")).join("");
const isHex = (text: string) => /^(?:[\da-f]{8}|[\da-f]{32}|[\da-f]{40}|[\da-f]{56}|[\da-f]{64}|[\da-f]{96}|[\da-f]{128})$/i.test(text);
const BASE64 = /^[A-Za-z\d+/]{22,86}={0,2}$/;

function readLine(line: string): Expected | null {
  // BSD style: SHA256 (file.iso) = 9f86...
  const bsd = /^([A-Za-z][\w-]*) ?\((.+)\) ?= ?([\da-fA-F]+)$/.exec(line);
  if (bsd) return isHex(bsd[3]) ? { algorithm: bsd[1], name: bsd[2], hex: bsd[3].toLowerCase() } : null;
  // A web page integrity value or "sha256:..." as container tools write it.
  const tagged = /^(sha1|sha256|sha384|sha512|md5)[-:]([A-Za-z\d+/=]+)$/i.exec(line);
  if (tagged) {
    const [, algorithm, value] = tagged;
    if (isHex(value)) return { algorithm, name: "", hex: value.toLowerCase() };
    return BASE64.test(value) && isHex(hexOf(value)) ? { algorithm, name: "", hex: hexOf(value) } : null;
  }
  // GNU style: hash, two spaces or " *", then the name.
  const [, first, name = ""] = /^(\S+)(?:\s+\*?(.*))?$/.exec(line) ?? [];
  if (first && isHex(first)) return { algorithm: "", name: name.trim(), hex: first.toLowerCase() };
  // Headings such as "SHA-256: abc..." from a download page.
  const labelled = /^([A-Za-z][\w -]*?)\s*[:=]\s*([\da-fA-F]+)$/.exec(line);
  if (labelled && isHex(labelled[2])) {
    const algorithm = /^(md[45]|sha[\d -]+|blake\d\w*(?:-\d+)?|crc32)/i.exec(labelled[1])?.[0] ?? "";
    return { algorithm, name: "", hex: labelled[2].toLowerCase() };
  }
  if (BASE64.test(line) && line.length % 4 === 0 && isHex(hexOf(line))) return { algorithm: "", name: "", hex: hexOf(line) };
  return null;
}

export function readExpected(text: string): Expected[] {
  const lines = text
    .split(/\r?\n/)
    .map((line) => line.trim())
    .filter((line) => line && !line.startsWith("#") && !line.startsWith("-----"));
  if (lines.length > MOST) throw new ToolError("too_large", "That checksum list is too long.", { fix: "Paste only the line for your file." });
  const found = lines.map(readLine).filter((one) => one !== null);
  if (!found.length)
    throw new ToolError("invalid_input", lines.length ? "No hash was found in what you pasted." : "There is no hash to compare with.", {
      fix: "Paste the published checksum, or the lines of a SHA256SUMS file.",
    });
  return found;
}

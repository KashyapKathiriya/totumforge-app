import { decodeBase64 } from "../../core/base64";
import { ToolError, type EngineFile, type RecordRow, type RunTool } from "../../core/contract";
import { count } from "../../core/text";
import { damaged, hex } from "./der";
import { decode, SIGNATURES, verify, type Signed } from "./x509";

const MAX = 1024 ** 2;

/** PEM blocks, one DER file, or bare Base64 or hex. */
function blocks(bytes: Uint8Array<ArrayBuffer>): Uint8Array<ArrayBuffer>[] {
  if (bytes[0] === 0x30 && (bytes[1] & 0x80 || bytes[1] === bytes.length - 2)) return [bytes];
  const written = new TextDecoder().decode(bytes).trim();
  if (!written) throw new ToolError("invalid_input", "There is nothing to decode yet.", { fix: "Paste a certificate or open a file." });
  if (/-----BEGIN [A-Z ]*PRIVATE KEY-----/.test(written))
    throw new ToolError("invalid_input", "This contains a private key, which this tool does not read.", {
      fix: "Remove the private key block, and never share it.",
    });
  const found = [...written.matchAll(/-----BEGIN ((?:NEW |TRUSTED |X509 )?CERTIFICATE(?: REQUEST)?)-----([\s\S]*?)-----END \1-----/g)];
  try {
    if (found.length) return found.map((block) => decodeBase64(block[2]));
    if (written.includes("-----BEGIN")) throw damaged("Not a certificate or request block.");
    const plain = written.replace(/[\s:]/g, "");
    if (/^30([\da-f]{2})+$/i.test(plain)) return [Uint8Array.from(plain.match(/../g)!, (pair) => parseInt(pair, 16))];
    return [decodeBase64(written)];
  } catch (error) {
    if (error instanceof ToolError) throw error;
    throw damaged("Bad Base64.");
  }
}

const date = (d: Date) => d.toISOString().replace("T", " ").replace(".000Z", " UTC");
const DAY = 86_400_000;

async function fingerprint(hash: string, bytes: Uint8Array<ArrayBuffer>) {
  return hex(new Uint8Array(await crypto.subtle.digest(hash, bytes)), ":").toUpperCase();
}

async function describe(item: Signed, now: number): Promise<RecordRow[]> {
  const signature = SIGNATURES[item.algorithm]?.label ?? item.algorithm;
  const weak = /MD5|SHA-1/.test(signature);
  const rows: RecordRow[] = [
    { label: "Type", value: item.kind === "certificate" ? `X.509 certificate, version ${item.version}` : "Signing request (CSR)" },
    { label: "Subject", value: item.subject || "(empty)" },
  ];
  if (item.kind === "certificate") {
    const expired = item.until!.getTime() < now;
    const early = item.from!.getTime() > now;
    const days = Math.floor(Math.abs(item.until!.getTime() - now) / DAY);
    rows.push(
      { label: "Issuer", value: item.issuer!, note: item.issuer === item.subject ? "same as subject" : undefined },
      { label: "Valid from", value: date(item.from!), note: early ? "not yet valid" : undefined, tone: early ? "bad" : undefined },
      {
        label: "Valid until",
        value: date(item.until!),
        note: expired ? `expired ${count(days, "day")} ago` : `${count(days, "day")} left`,
        tone: expired || days < 14 ? "bad" : "good",
      },
      { label: "Serial number", value: item.serial! },
    );
  }
  rows.push(
    { label: "Public key", value: item.key.label, note: item.key.note, tone: item.key.weak ? "bad" : undefined },
    { label: "Signature", value: signature, tone: weak ? "bad" : undefined, note: weak ? "weak" : undefined },
    ...item.extensions.map(([label, value]) => ({ label, value })),
    { label: "SHA-256 fingerprint", value: await fingerprint("SHA-256", item.raw) },
    { label: "SHA-1 fingerprint", value: await fingerprint("SHA-1", item.raw) },
    { label: "Public key SHA-256", value: await fingerprint("SHA-256", item.key.spki) },
  );
  return rows;
}

export const run: RunTool = async (inputs, _options, { signal }) => {
  const input = inputs.certificate;
  if (typeof input === "object" && (input as EngineFile).blob.size > MAX)
    throw new ToolError("too_large", "The file is over 1 MB.", { fix: "Open a certificate or a chain, not a whole bundle." });
  const bytes =
    typeof input === "object"
      ? new Uint8Array(await (input as EngineFile).blob.arrayBuffer())
      : new TextEncoder().encode(String(input ?? "").slice(0, MAX));
  const found = blocks(bytes);
  if (found.length > 10) throw new ToolError("too_large", "There are more than 10 blocks.", { fix: "Decode one chain at a time." });
  const items = found.map(decode);
  const now = Date.now();
  const rows: RecordRow[] = [];
  for (const [i, item] of items.entries()) {
    signal.throwIfAborted();
    const own = await describe(item, now);
    if (item.kind === "request") {
      const good = await verify(item, item.key);
      own.push(signatureRow("Request signature", good, "Signed by its own key"));
    } else {
      // The issuer is whichever block has its name and, when it can be checked, the key that signed.
      const named = items.filter((other) => other.kind === "certificate" && other.subject === item.issuer);
      let good: boolean | null = null;
      for (const issuer of named) if ((good = await verify(item, issuer.key))) break;
      if (named.length)
        own.push(signatureRow("Chain", good, item.issuer === item.subject ? "Signed by its own key" : "Signed by the issuer in this list"));
      else if (items.length > 1) own.push({ label: "Chain", value: "Its issuer is not in this list" });
    }
    rows.push(...own.map((row) => (items.length > 1 ? { ...row, label: `${i + 1} · ${row.label}` } : row)));
  }
  const facts = [count(items.length, items[0].kind === "request" ? "request" : "certificate")];
  facts.push("Trust and revocation are not checked");
  return { kind: "record", rows, facts };
};

const signatureRow = (label: string, good: boolean | null, when: string): RecordRow => ({
  label,
  value: good ? when : good === false ? "The signature does not match" : "This kind of signature cannot be checked here",
  tone: good ? "good" : good === false ? "bad" : undefined,
});

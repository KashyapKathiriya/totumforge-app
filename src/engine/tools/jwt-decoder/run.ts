import { ToolError, type RecordRow, type RunTool } from "../../core/contract";
import { decodeBase64, readUtf8 } from "../../core/base64";
import { localTimeZone, longDate, relativeTime } from "../../core/dates";
import { verify } from "./verify";

const TIMES: Record<string, string> = { exp: "Expires", nbf: "Valid from", iat: "Issued", auth_time: "Signed in" };
const NAMES: Record<string, string> = {
  iss: "Issuer",
  sub: "Subject",
  aud: "Audience",
  jti: "Token ID",
  scope: "Scope",
  name: "Name",
  email: "Email",
};

function readPart(part: string, name: string): Record<string, unknown> {
  try {
    const value: unknown = JSON.parse(readUtf8(decodeBase64(part))!);
    if (typeof value === "object" && value) return value as Record<string, unknown>;
  } catch {
    // The error below says what to do.
  }
  throw new ToolError("invalid_input", `The ${name} of this token cannot be read.`, {
    fix: "Copy the whole token again. Part of it may be missing.",
  });
}

export const run: RunTool = async (inputs, options) => {
  const token = String(inputs.text ?? "").replace(/^\s*(?:Authorization:\s*)?(?:Bearer\s+)?|\s+/gi, "");
  if (!token) return { kind: "record", rows: [], facts: [] };
  const parts = token.split(".");
  if (parts.length === 5)
    throw new ToolError("unsupported_format", "This token is encrypted, so nothing in it can be read.", {
      fix: "Only the service that it was made for can open it.",
    });
  if (parts.length !== 3)
    throw new ToolError("invalid_input", "This is not a JSON Web Token.", {
      fix: "A token has three parts with dots between them, and starts with eyJ.",
    });
  const header = readPart(parts[0], "header");
  const payload = readPart(parts[1], "content");
  const key = String(options.key);
  const alg = String(header.alg ?? "none");

  let signature: RecordRow = { label: "Signature", value: `${alg}, not checked. Add the key to check it.` };
  if (/^none$/i.test(alg)) signature = { label: "Signature", value: "None. Anyone could have written this token.", tone: "bad" };
  else if (key) {
    let bytes: Uint8Array<ArrayBuffer>;
    try {
      bytes = decodeBase64(parts[2]);
    } catch {
      throw new ToolError("invalid_input", "The signature of this token cannot be read.", { fix: "Copy the whole token again." });
    }
    const valid = await verify(header, `${parts[0]}.${parts[1]}`, bytes, key, Boolean(options.base64));
    signature =
      valid === null
        ? { label: "Signature", value: `${alg} cannot be checked here` }
        : { label: "Signature", value: valid ? `${alg}, valid for this key` : `${alg}, does not match this key`, tone: valid ? "good" : "bad" };
  }

  const now = Date.now();
  const zone = localTimeZone();
  let [expired, early] = [false, false];
  const times: RecordRow[] = [];
  const claims: RecordRow[] = [];
  for (const [id, value] of Object.entries(payload)) {
    const time = typeof value === "number" ? value * 1000 : NaN;
    if (Object.hasOwn(TIMES, id) && Math.abs(time) <= 8.64e15) {
      if (id === "exp" && time <= now) expired = true;
      if (id === "nbf" && time > now) early = true;
      times.push({
        label: TIMES[id],
        value: `${longDate(time, zone)}, ${relativeTime(time, now)}`,
        ...(id === "exp" ? { tone: expired ? "bad" : "good" } : {}),
      });
    } else claims.push({ label: Object.hasOwn(NAMES, id) ? NAMES[id] : id, value: typeof value === "string" ? value : JSON.stringify(value) });
  }
  const state = expired ? "Expired" : early ? "Not valid yet" : payload.exp === undefined ? "Never expires" : "Not expired";
  return {
    kind: "record",
    rows: [
      signature,
      ...times,
      ...claims,
      { label: "Header", value: JSON.stringify(header, null, 2) },
      { label: "Content", value: JSON.stringify(payload, null, 2) },
    ],
    facts: [state, `Times in ${zone}`],
  };
};

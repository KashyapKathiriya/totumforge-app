import { argon2id, argon2Verify, bcrypt, bcryptVerify, scrypt } from "hash-wasm";
import { ToolError, type RunTool } from "../../core/contract";
import { byteLength, recordOutput } from "../../core/text";

const HASH_BYTES = 32;
const SALT_BYTES = 16;

const toBase64 = (bytes: Uint8Array) => btoa(String.fromCharCode(...bytes)).replace(/=+$/, "");
const fromBase64 = (text: string) => Uint8Array.from(atob(text.replace(/\./g, "+")), (c) => c.charCodeAt(0));

const unreadable = () =>
  new ToolError("invalid_input", "This is not a bcrypt, scrypt or Argon2 hash.", {
    fix: "Paste the whole value. It starts with $2b$, $scrypt$ or $argon2id$.",
  });
const tooCostly = () =>
  new ToolError("too_large", "This hash asks for more work than a browser should do.", { fix: "Verify it on a server or with a command line tool." });

function checkBcryptLength(password: string) {
  if (byteLength(password) > 72)
    throw new ToolError("too_large", "bcrypt only reads the first 72 bytes of a password.", { fix: "Shorten it, or use Argon2id." });
}

const scryptKey = (password: string, salt: Uint8Array, ln: number, r: number, p: number, length: number) =>
  scrypt({ password, salt, costFactor: 2 ** ln, blockSize: r, parallelism: p, hashLength: length, outputType: "binary" });

async function verify(password: string, hash: string): Promise<{ matches: boolean; kind: string; settings: string }> {
  const two = /^\$2[abxy]\$(\d\d)\$[./A-Za-z\d]{53}$/.exec(hash);
  if (two) {
    const cost = Number(two[1]);
    if (cost < 4 || cost > 31) throw unreadable();
    if (cost > 16) throw tooCostly();
    checkBcryptLength(password);
    return { matches: await bcryptVerify({ password, hash }), kind: "bcrypt", settings: `cost ${cost}` };
  }
  const argon = /^\$(argon2(?:id|i|d))\$v=19\$m=(\d+),t=(\d+),p=(\d+)\$[A-Za-z\d+/]{11,}\$[A-Za-z\d+/]{6,}$/.exec(hash);
  if (argon) {
    const [, kind, m, t, p] = argon;
    if (Number(t) < 1 || Number(p) < 1 || Number(m) < 8 * Number(p)) throw unreadable();
    if (Number(m) > 1024 * 1024 || Number(t) * Number(m) > 4 * 1024 * 1024 || Number(p) > 64) throw tooCostly();
    return { matches: await argon2Verify({ password, hash }), kind, settings: `m=${m} KiB, t=${t}, p=${p}` };
  }
  const script = /^\$scrypt\$ln=(\d+),r=(\d+),p=(\d+)\$([A-Za-z\d+/.]+)\$([A-Za-z\d+/.]+)$/.exec(hash);
  if (script) {
    const [ln, r, p] = script.slice(1, 4).map(Number);
    if (ln < 1 || r < 1 || p < 1) throw unreadable();
    if (ln > 20 || r > 32 || p > 16 || 128 * r * 2 ** ln > 1024 ** 3) throw tooCostly();
    let salt: Uint8Array;
    let stored: Uint8Array;
    try {
      salt = fromBase64(script[4]);
      stored = fromBase64(script[5]);
    } catch {
      throw unreadable();
    }
    if (stored.length < 16 || stored.length > 128) throw unreadable();
    const made = await scryptKey(password, salt, ln, r, p, stored.length);
    // Every byte is looked at, whatever the first difference.
    const matches = made.reduce((different, byte, i) => different | (byte ^ stored[i]), 0) === 0;
    return { matches, kind: "scrypt", settings: `N=2^${ln}, r=${r}, p=${p}` };
  }
  throw unreadable();
}

export const run: RunTool = async (inputs, options) => {
  const password = String(inputs.password ?? "");
  if (!password) throw new ToolError("invalid_input", "The password is empty.", { fix: "Type the password to hash or check." });
  if (byteLength(password) > 4096) throw new ToolError("too_large", "That password is very long.", { fix: "Use at most 4,096 bytes." });

  if (options.mode === "verify") {
    const { matches, kind, settings } = await verify(password, String(inputs.hash ?? "").trim());
    return {
      kind: "record",
      rows: [
        { label: "Result", value: matches ? "The password matches" : "The password does not match", tone: matches ? "good" : "bad" },
        { label: "Algorithm", value: kind },
        { label: "Settings", value: settings },
      ],
      facts: [matches ? "Matches" : "Does not match"],
    };
  }

  const salt = crypto.getRandomValues(new Uint8Array(SALT_BYTES));
  let hash: string;
  let settings: string;
  if (options.algorithm === "bcrypt") {
    checkBcryptLength(password);
    const cost = Number(options.cost);
    hash = await bcrypt({ password, salt, costFactor: cost, outputType: "encoded" });
    settings = `cost ${cost}`;
  } else if (options.algorithm === "scrypt") {
    const ln = Number(options.ln);
    hash = `$scrypt$ln=${ln},r=8,p=1$${toBase64(salt)}$${toBase64(await scryptKey(password, salt, ln, 8, 1, HASH_BYTES))}`;
    settings = `N=2^${ln}, r=8, p=1`;
  } else {
    const memorySize = Number(options.memory) * 1024;
    const [iterations, parallelism] = [Number(options.iterations), Number(options.parallelism)];
    hash = await argon2id({ password, salt, memorySize, iterations, parallelism, hashLength: HASH_BYTES, outputType: "encoded" });
    settings = `m=${memorySize} KiB, t=${iterations}, p=${parallelism}`;
  }
  return recordOutput(
    [
      ["Hash", hash],
      ["Settings", settings],
    ],
    ["New random salt each run"],
  );
};

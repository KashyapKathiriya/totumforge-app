/** A password vault: its entries, and the sealed bytes they are kept as. The bytes are all that is ever stored. */
import { ToolError } from "../core/contract";
import { base32, hotp } from "../core/otp";
import { randomBelow } from "../core/random";
import { seal, unseal } from "../core/seal";
import { parseRecords } from "../core/table";

export interface Entry {
  id: string;
  title: string;
  user: string;
  password: string;
  url: string;
  notes: string;
  /** A Base32 secret or an otpauth:// link, for two-step sign-in codes. */
  totp: string;
}

export const MOST_ENTRIES = 2_000;
export const SHORTEST_PASSWORD = 10;

const record = (value: unknown): Record<string, unknown> => (value && typeof value === "object" ? (value as Record<string, unknown>) : {});
const text = (value: unknown, most = 2_000) => (typeof value === "string" ? value.slice(0, most) : "");
let counter = 0;
export const newEntry = (with_: Partial<Entry> = {}): Entry => ({
  id: `${Date.now().toString(36)}${(counter++).toString(36)}${randomBelow(1e9).toString(36)}`,
  title: "",
  user: "",
  password: "",
  url: "",
  notes: "",
  totp: "",
  ...with_,
});

const clean = (value: unknown): Entry => {
  const raw = record(value);
  return newEntry({
    ...(text(raw.id) ? { id: text(raw.id, 60) } : {}),
    title: text(raw.title, 200),
    user: text(raw.user),
    password: text(raw.password),
    url: text(raw.url),
    notes: text(raw.notes, 20_000),
    totp: text(raw.totp),
  });
};

export async function lockVault(entries: Entry[], password: string): Promise<Uint8Array<ArrayBuffer>> {
  return seal(new TextEncoder().encode(JSON.stringify({ totumforgeVault: 1, entries })), "vault", password);
}

export async function unlockVault(bytes: Uint8Array, password: string): Promise<Entry[]> {
  const wrong = () => new ToolError("password_required", "The password is wrong, or the vault was changed.", { fix: "Type the vault's password." });
  let data: Record<string, unknown>;
  try {
    const opened = await unseal(new Uint8Array(bytes), password);
    data = record(JSON.parse(new TextDecoder().decode(opened.data)));
  } catch {
    throw wrong();
  }
  if (data.totumforgeVault !== 1 || !Array.isArray(data.entries)) throw wrong();
  return data.entries.slice(0, MOST_ENTRIES).map(clean);
}

/** The six digits to type now, and the seconds they still work for. Null when the secret cannot be read. */
export async function codeFor(totp: string, now = Date.now()): Promise<{ code: string; left: number } | null> {
  let secret = totp.trim();
  let digits = 6;
  let period = 30;
  let hash = "SHA-1";
  if (/^otpauth:/i.test(secret)) {
    const url = URL.parse(secret);
    if (!url || url.hostname.toLowerCase() !== "totp") return null;
    secret = url.searchParams.get("secret") ?? "";
    digits = Number(url.searchParams.get("digits") ?? 6);
    period = Number(url.searchParams.get("period") ?? 30);
    hash = (url.searchParams.get("algorithm") ?? "SHA1").toUpperCase().replace(/^SHA-?/, "SHA-");
    if (![6, 7, 8].includes(digits) || !Number.isInteger(period) || period < 1 || !/^SHA-(1|256|512)$/.test(hash)) return null;
  }
  try {
    const seconds = Math.floor(now / 1000);
    return { code: await hotp(base32(secret), Math.floor(seconds / period), digits, hash), left: period - (seconds % period) };
  } catch {
    return null;
  }
}

/** Letters, digits and signs that are not easily taken for one another. */
export function suggestPassword(length = 20): string {
  const sets = ["abcdefghijkmnopqrstuvwxyz", "ABCDEFGHJKLMNPQRSTUVWXYZ", "23456789", "!#$%&*+-=?@^_"];
  const all = sets.join("");
  for (;;) {
    const out = Array.from({ length }, () => all[randomBelow(all.length)]).join("");
    if (sets.every((set) => [...out].some((char) => set.includes(char)))) return out;
  }
}

/** A CSV export from a browser or another password manager. */
export function fromCsv(source: string): Entry[] {
  const [header, ...rows] = parseRecords(source).records;
  if (!header) return [];
  const at = (...names: string[]) => header.findIndex((h) => names.includes(h.trim().toLowerCase()));
  const columns = {
    title: at("name", "title"),
    user: at("username", "login_username", "user", "login", "email"),
    password: at("password", "login_password"),
    url: at("url", "login_uri", "website"),
    notes: at("notes", "note", "comment"),
    totp: at("totp", "login_totp", "otpauth"),
  };
  if (columns.password < 0) throw new ToolError("invalid_input", "That file has no password column.", { fix: "Export from your password manager as CSV." });
  return rows
    .slice(0, MOST_ENTRIES)
    .filter((row) => row.some((cell) => cell.trim()))
    .map((row) => clean(Object.fromEntries(Object.entries(columns).map(([key, column]) => [key, row[column] ?? ""]))));
}

import { ToolError, type RecordRow, type RunTool } from "../../core/contract";
import { count } from "../../core/text";

type Version = 4 | 6;
interface Address {
  version: Version;
  value: bigint;
}
interface Block extends Address {
  prefix: number;
}

const BITS = { 4: 32, 6: 128 } as const;
const SHOWN = 256;
const fix = "Write 192.168.1.0/24, 2001:db8::/48 or a range such as 10.0.0.5 - 10.0.0.90.";
const bad = (text: string) => new ToolError("invalid_input", `“${text.slice(0, 50)}” is not an IP address or block.`, { fix });

function v4(text: string): bigint | null {
  const parts = text.split(".");
  // A leading zero is refused, because some programs read it as octal.
  if (parts.length !== 4 || !parts.every((p) => /^(0|[1-9]\d{0,2})$/.test(p) && Number(p) < 256)) return null;
  return parts.reduce((sum, p) => (sum << 8n) | BigInt(p), 0n);
}

function v6(text: string): bigint | null {
  let body = text.replace(/%[\w.-]+$/, "");
  const dotted = /(^|:)(\d+\.\d+\.\d+\.\d+)$/.exec(body);
  if (dotted) {
    const value = v4(dotted[2]);
    if (value === null) return null;
    body = `${body.slice(0, -dotted[2].length)}${(value >> 16n).toString(16)}:${(value & 0xffffn).toString(16)}`;
  }
  const halves = body.split("::");
  if (halves.length > 2) return null;
  const [head, tail] = halves.map((half) => (half ? half.split(":") : []));
  const groups = [...head, ...(tail ?? [])];
  if (!groups.every((g) => /^[\da-f]{1,4}$/i.test(g))) return null;
  if (tail === undefined ? groups.length !== 8 : groups.length > 7) return null;
  const full = tail === undefined ? head : [...head, ...Array<string>(8 - groups.length).fill("0"), ...tail];
  return full.reduce((sum, g) => (sum << 16n) | BigInt(`0x${g}`), 0n);
}

function address(text: string): Address | null {
  const version: Version = text.includes(":") ? 6 : 4;
  const value = version === 6 ? v6(text) : v4(text);
  return value === null ? null : { version, value };
}

const dotted = (value: bigint) => [24n, 16n, 8n, 0n].map((shift) => String((value >> shift) & 255n)).join(".");
const groups = (value: bigint) => Array.from({ length: 8 }, (_, i) => Number((value >> BigInt(112 - i * 16)) & 0xffffn));
const expanded = (value: bigint) =>
  groups(value)
    .map((g) => g.toString(16).padStart(4, "0"))
    .join(":");

/** The short form from RFC 5952. */
function short(value: bigint): string {
  if (value >> 32n === 0xffffn) return `::ffff:${dotted(value & 0xffffffffn)}`;
  const parts = groups(value);
  let best = { at: -1, length: 1 };
  for (let i = 0; i < 8; i++) {
    let end = i;
    while (end < 8 && parts[end] === 0) end++;
    if (end - i > best.length) best = { at: i, length: end - i };
    if (end > i) i = end - 1;
  }
  const hex = parts.map((g) => g.toString(16));
  if (best.at < 0) return hex.join(":");
  return `${hex.slice(0, best.at).join(":")}::${hex.slice(best.at + best.length).join(":")}`;
}

const write = (value: bigint, version: Version) => (version === 4 ? dotted(value) : short(value));
const sizeOf = (version: Version, prefix: number) => 1n << BigInt(BITS[version] - prefix);
const first = ({ version, value, prefix }: Block) => value - (value % sizeOf(version, prefix));
const last = (block: Block) => first(block) + sizeOf(block.version, block.prefix) - 1n;
const cidr = (block: Block) => `${write(first(block), block.version)}/${block.prefix}`;
const maskOf = (version: Version, prefix: number) => (1n << BigInt(BITS[version])) - sizeOf(version, prefix);

function total(version: Version, prefix: number): string {
  const size = sizeOf(version, prefix);
  const bits = BITS[version] - prefix;
  return bits > 32 ? `2^${bits} (${size.toLocaleString("en")})` : size.toLocaleString("en");
}

/** Reads "a/24", "a/255.255.255.0", "a 255.255.255.0" or a lone address. */
function block(text: string): Block {
  const [left, right, ...more] = text.split(/\s*\/\s*|\s+/);
  const base = address(left);
  if (!base || more.length) throw bad(text);
  if (right === undefined) return { ...base, prefix: BITS[base.version] };
  if (/^\d{1,3}$/.test(right)) {
    if (Number(right) > BITS[base.version])
      throw new ToolError("invalid_input", `A prefix for IPv${base.version} goes from 0 to ${BITS[base.version]}.`, { fix });
    return { ...base, prefix: Number(right) };
  }
  const mask = base.version === 4 ? v4(right) : null;
  if (mask === null) throw bad(text);
  for (let prefix = 0; prefix <= 32; prefix++) if (maskOf(4, prefix) === mask) return { ...base, prefix };
  throw new ToolError("invalid_input", `${right} is not a netmask.`, { fix: "A netmask is ones followed by zeros, such as 255.255.254.0." });
}

/** The fewest blocks that cover the range exactly. */
function cover(version: Version, low: bigint, high: bigint): Block[] {
  const blocks: Block[] = [];
  while (low <= high) {
    let prefix = 0;
    while (low % sizeOf(version, prefix) !== 0n || low + sizeOf(version, prefix) - 1n > high) prefix++;
    blocks.push({ version, value: low, prefix });
    low += sizeOf(version, prefix);
  }
  return blocks;
}

const KINDS: Record<Version, [string, string][]> = {
  4: [
    ["0.0.0.0/8", "This network"],
    ["10.0.0.0/8", "Private (RFC 1918)"],
    ["100.64.0.0/10", "Carrier-grade NAT"],
    ["127.0.0.0/8", "Loopback"],
    ["169.254.0.0/16", "Link-local"],
    ["172.16.0.0/12", "Private (RFC 1918)"],
    ["192.0.0.0/24", "Protocol assignments"],
    ["192.0.2.0/24", "Documentation"],
    ["192.168.0.0/16", "Private (RFC 1918)"],
    ["198.18.0.0/15", "Benchmarking"],
    ["198.51.100.0/24", "Documentation"],
    ["203.0.113.0/24", "Documentation"],
    ["224.0.0.0/4", "Multicast"],
    ["255.255.255.255/32", "Broadcast"],
    ["240.0.0.0/4", "Reserved"],
  ],
  6: [
    ["::/128", "Unspecified"],
    ["::1/128", "Loopback"],
    ["::ffff:0:0/96", "IPv4-mapped"],
    ["64:ff9b::/96", "IPv4 translation (NAT64)"],
    ["2001:db8::/32", "Documentation"],
    ["2002::/16", "6to4"],
    ["3fff::/20", "Documentation"],
    ["2000::/3", "Global unicast"],
    ["fc00::/7", "Unique local (private)"],
    ["fe80::/10", "Link-local"],
    ["ff00::/8", "Multicast"],
  ],
};

function kind(net: Block): string {
  const { version } = net;
  let mixed = false;
  for (const [range, name] of KINDS[version]) {
    const known = block(range);
    if (first(net) >= first(known) && last(net) <= last(known)) return name;
    if (first(net) <= first(known) && last(net) >= last(known)) mixed = true;
  }
  if (mixed) return "Mixed: holds special ranges";
  return version === 4 ? "Public" : "Reserved";
}

function checks(text: string, inside: (one: Block) => boolean): RecordRow[] {
  const lines = text
    .split(/[\n,]+/)
    .map((line) => line.trim())
    .filter(Boolean);
  if (lines.length > SHOWN)
    throw new ToolError("too_large", `There are more than ${SHOWN} addresses to check.`, { fix: "Check them in smaller groups." });
  return lines.map((line) => {
    const yes = inside(block(line));
    return { label: line, value: yes ? "Inside" : "Outside", tone: yes ? "good" : "bad" };
  });
}

export const run: RunTool = (inputs, options) => {
  const text = String(inputs.address ?? "").trim();
  if (!text) throw new ToolError("invalid_input", "There is no address.", { fix });
  if (text.length > 200) throw bad(text);
  const rows: RecordRow[] = [];
  const add = (label: string, value: string) => rows.push({ label, value });
  const members = String(inputs.check ?? "");
  if (members.length > 20_000) throw new ToolError("too_large", "There are too many addresses to check.", { fix: "Check them in smaller groups." });

  const range = text.split(/\s*(?:-|–| to )\s*/);
  if (range.length === 2) {
    const [low, high] = range.map(address);
    if (!low || !high) throw bad(text);
    if (low.version !== high.version || low.value > high.value)
      throw new ToolError("invalid_input", "The range does not go from a lower address to a higher one.", { fix });
    const version = low.version;
    const blocks = cover(version, low.value, high.value);
    add("First address", write(low.value, version));
    add("Last address", write(high.value, version));
    add("Addresses", (high.value - low.value + 1n).toLocaleString("en"));
    add("CIDR blocks", blocks.map(cidr).join("\n"));
    rows.push(...checks(members, (one) => one.version === version && first(one) >= low.value && last(one) <= high.value));
    return { kind: "record", rows, facts: [`IPv${version} range`, count(blocks.length, "block")] };
  }

  const net = block(text);
  const { version, prefix } = net;
  const start = first(net);
  const end = last(net);
  add("Block", cidr(net));
  if (version === 4) {
    // RFC 3021: both addresses of a /31 are hosts.
    const edges = prefix < 31 ? 1n : 0n;
    add("Netmask", dotted(maskOf(4, prefix)));
    add("Wildcard mask", dotted(sizeOf(4, prefix) - 1n));
    add("Network address", dotted(start));
    if (prefix < 31) add("Broadcast address", dotted(end));
    add("First host", dotted(start + edges));
    add("Last host", dotted(end - edges));
    add("Usable hosts", (sizeOf(4, prefix) - 2n * edges).toLocaleString("en"));
  } else {
    add("First address", short(start));
    add("Last address", short(end));
    add("Address in full", expanded(net.value));
    add("Address shortened", short(net.value));
  }
  add("Total addresses", total(version, prefix));
  add("Type", kind(net));
  rows.push(...checks(members, (one) => one.version === version && first(one) >= start && last(one) <= end));

  const facts = [`IPv${version}`, `/${prefix}`];
  const wanted = String(options.split).trim().replace(/^\//, "");
  if (wanted) {
    const to = /^\d{1,3}$/.test(wanted) ? Number(wanted) : -1;
    if (to <= prefix || to > BITS[version])
      throw new ToolError("invalid_input", `This block can only be split into /${prefix + 1} to /${BITS[version]}.`, {
        fix: "Type a longer prefix than the block has, or leave the box empty.",
      });
    const pieces = 1n << BigInt(to - prefix);
    const shown = pieces > BigInt(SHOWN) ? SHOWN : Number(pieces);
    const list = Array.from({ length: shown }, (_, i) => cidr({ version, value: start + BigInt(i) * sizeOf(version, to), prefix: to }));
    rows.push({ label: `Split into /${to}`, value: list.join("\n"), note: pieces > BigInt(SHOWN) ? `First ${SHOWN} shown` : undefined });
    facts.push(`${pieces.toLocaleString("en")} subnets`);
  }
  return { kind: "record", rows, facts };
};

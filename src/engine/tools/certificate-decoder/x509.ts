/** Certificates (RFC 5280) and signing requests (RFC 2986), read into plain objects. */
import { bits, damaged, hex, oid, parts, readDer, text, time, value, type Node } from "./der";

const ATTRIBUTES: Record<string, string> = {
  "2.5.4.3": "CN",
  "2.5.4.4": "SN",
  "2.5.4.5": "serialNumber",
  "2.5.4.6": "C",
  "2.5.4.7": "L",
  "2.5.4.8": "ST",
  "2.5.4.9": "STREET",
  "2.5.4.10": "O",
  "2.5.4.11": "OU",
  "2.5.4.12": "title",
  "2.5.4.42": "GN",
  "2.5.4.97": "organizationIdentifier",
  "1.2.840.113549.1.9.1": "emailAddress",
  "0.9.2342.19200300.100.1.25": "DC",
  "1.3.6.1.4.1.311.60.2.1.3": "jurisdictionC",
};
export const SIGNATURES: Record<string, { label: string; kind?: "RSASSA-PKCS1-v1_5" | "ECDSA" | "Ed25519"; hash?: string }> = {
  "1.2.840.113549.1.1.4": { label: "MD5 with RSA" },
  "1.2.840.113549.1.1.5": { label: "SHA-1 with RSA", kind: "RSASSA-PKCS1-v1_5", hash: "SHA-1" },
  "1.2.840.113549.1.1.10": { label: "RSA-PSS" },
  "1.2.840.113549.1.1.11": { label: "SHA-256 with RSA", kind: "RSASSA-PKCS1-v1_5", hash: "SHA-256" },
  "1.2.840.113549.1.1.12": { label: "SHA-384 with RSA", kind: "RSASSA-PKCS1-v1_5", hash: "SHA-384" },
  "1.2.840.113549.1.1.13": { label: "SHA-512 with RSA", kind: "RSASSA-PKCS1-v1_5", hash: "SHA-512" },
  "1.2.840.10045.4.1": { label: "ECDSA with SHA-1", kind: "ECDSA", hash: "SHA-1" },
  "1.2.840.10045.4.3.2": { label: "ECDSA with SHA-256", kind: "ECDSA", hash: "SHA-256" },
  "1.2.840.10045.4.3.3": { label: "ECDSA with SHA-384", kind: "ECDSA", hash: "SHA-384" },
  "1.2.840.10045.4.3.4": { label: "ECDSA with SHA-512", kind: "ECDSA", hash: "SHA-512" },
  "1.3.101.112": { label: "Ed25519", kind: "Ed25519" },
  "1.3.101.113": { label: "Ed448" },
};
export const CURVES: Record<string, { name: string; bytes: number }> = {
  "1.2.840.10045.3.1.7": { name: "P-256", bytes: 32 },
  "1.3.132.0.34": { name: "P-384", bytes: 48 },
  "1.3.132.0.35": { name: "P-521", bytes: 66 },
  "1.3.132.0.10": { name: "secp256k1", bytes: 32 },
};
const PURPOSES: Record<string, string> = {
  "1.3.6.1.5.5.7.3.1": "Server",
  "1.3.6.1.5.5.7.3.2": "Client",
  "1.3.6.1.5.5.7.3.3": "Code signing",
  "1.3.6.1.5.5.7.3.4": "Email",
  "1.3.6.1.5.5.7.3.8": "Time stamps",
  "1.3.6.1.5.5.7.3.9": "OCSP signing",
  "2.5.29.37.0": "Any",
};
const USAGES = [
  "Digital signature",
  "Non-repudiation",
  "Key encipherment",
  "Data encipherment",
  "Key agreement",
  "Sign certificates",
  "Sign revocation lists",
  "Encipher only",
  "Decipher only",
];

/** Written with the most specific part first, as RFC 4514 does. */
export function distinguishedName(node: Node | undefined): string {
  return parts(node)
    .map((set) =>
      parts(set, 17)
        .map((pair) => {
          const [type, content] = parts(pair);
          const id = oid(type);
          if (!content) throw damaged("Name without a value.");
          return `${ATTRIBUTES[id] ?? id}=${text(content)
            .replace(/[,+"\\<>;]/g, "\\$&")
            .replace(/[\u0000-\u001f]/g, "?")}`;
        })
        .join("+"),
    )
    .reverse()
    .join(", ");
}

function address(bytes: Uint8Array): string {
  if (bytes.length === 4) return bytes.join(".");
  if (bytes.length !== 16) return hex(bytes, ":");
  const groups = Array.from({ length: 8 }, (_, i) => ((bytes[2 * i] << 8) | bytes[2 * i + 1]).toString(16)).join(":");
  // The longest run of zeros becomes "::".
  const runs = [...groups.matchAll(/(?:^|:)0(?::0)+(?=:|$)/g)].sort((a, b) => b[0].length - a[0].length);
  if (!runs[0]) return groups;
  return `${groups.slice(0, runs[0].index)}::${groups.slice(runs[0].index + runs[0][0].length).replace(/^:/, "")}`;
}

function generalName(node: Node): string {
  const latin = () => [...node.content].map((b) => (b < 32 || b > 126 ? "?" : String.fromCharCode(b))).join("");
  if (node.kind !== 2) throw damaged("Bad alternative name.");
  if (node.tag === 1) return `email:${latin()}`;
  if (node.tag === 2) return `DNS:${latin()}`;
  if (node.tag === 6) return `URI:${latin()}`;
  if (node.tag === 7) return `IP:${address(node.content)}`;
  if (node.tag === 4) return `Name:${distinguishedName(node.children?.[0])}`;
  return `Other name (type ${node.tag})`;
}

export interface PublicKey {
  label: string;
  note?: string;
  weak: boolean;
  spki: Uint8Array<ArrayBuffer>;
  curve?: string;
}
function publicKey(node: Node | undefined): PublicKey {
  const [algorithm, key] = parts(node);
  const [type, parameter] = parts(algorithm);
  const id = oid(type);
  const spki = node!.raw;
  if (id === "1.2.840.113549.1.1.1" || id === "1.2.840.113549.1.1.10") {
    const [modulus, exponent] = parts(readDer(bits(key).data)).map((n) => value(n, 2));
    if (!modulus || !exponent) throw damaged("Bad RSA key.");
    const lead = modulus[0] === 0 ? 1 : 0;
    const size = (modulus.length - lead - 1) * 8 + modulus[lead].toString(2).length;
    const e = exponent.length <= 6 ? String(exponent.reduce((n, b) => n * 256 + b, 0)) : `${hex(exponent).slice(0, 20)}…`;
    return { label: `RSA ${size} bits`, note: `exponent ${e}`, weak: size < 2048, spki };
  }
  if (id === "1.2.840.10045.2.1") {
    const curve = CURVES[oid(parameter)];
    return { label: `Elliptic curve ${curve?.name ?? oid(parameter)}`, weak: false, spki, curve: curve?.name };
  }
  const named: Record<string, string> = { "1.3.101.112": "Ed25519", "1.3.101.113": "Ed448", "1.3.101.110": "X25519", "1.2.840.10040.4.1": "DSA" };
  return { label: named[id] ?? `Unknown (${id})`, weak: id === "1.2.840.10040.4.1", spki };
}

/** The extensions that matter to people, as label and value. */
function extensions(list: Node[]): [string, string][] {
  return list.map((extension): [string, string] => {
    const fields = parts(extension);
    const id = oid(fields[0]);
    const critical = fields.length === 3 && value(fields[1], 1)[0] !== 0;
    const data = value(fields.at(-1), 4);
    const mark = critical ? " (critical)" : "";
    const inner = () => readDer(data);
    if (id === "2.5.29.17") return ["Alternative names", parts(inner()).map(generalName).join("\n")];
    if (id === "2.5.29.19") {
      const fields = parts(inner());
      const authority = fields[0]?.tag === 1 && fields[0].content[0] !== 0;
      const length = fields.find((n) => n.tag === 2);
      return ["Certificate authority", `${authority ? "Yes" : "No"}${length ? `, path length ${parseInt(hex(length.content), 16)}` : ""}${mark}`];
    }
    if (id === "2.5.29.15") {
      const { data: flags } = bits(inner());
      return ["Key usage", USAGES.filter((_, i) => flags[i >> 3] & (0x80 >> (i % 8))).join(", ") + mark];
    }
    if (id === "2.5.29.37")
      return [
        "Used for",
        parts(inner())
          .map((n) => PURPOSES[oid(n)] ?? oid(n))
          .join(", ") + mark,
      ];
    if (id === "2.5.29.14") return ["Subject key ID", hex(value(inner(), 4), ":")];
    if (id === "2.5.29.35") {
      const key = parts(inner()).find((n) => n.kind === 2 && n.tag === 0);
      return ["Authority key ID", key ? hex(key.content, ":") : "Given by name and serial"];
    }
    if (id === "1.3.6.1.5.5.7.1.1")
      return [
        "Authority information",
        parts(inner())
          .map((entry) => {
            const [method, place] = parts(entry);
            return `${oid(method) === "1.3.6.1.5.5.7.48.1" ? "OCSP" : "Issuer"} ${generalName(place)}`;
          })
          .join("\n"),
      ];
    if (id === "2.5.29.31") {
      const found: string[] = [];
      const walk = (n: Node) => (n.children ? n.children.forEach(walk) : n.kind === 2 && n.tag === 6 && found.push(generalName(n)));
      walk(inner());
      return ["Revocation lists", found.join("\n") || "Present"];
    }
    if (id === "2.5.29.32")
      return [
        "Policies",
        parts(inner())
          .map((n) => oid(parts(n)[0]))
          .join(", "),
      ];
    if (id === "1.3.6.1.4.1.11129.2.4.2") return ["Transparency logs", "Timestamps included"];
    return [`Extension ${id}`, `${data.length} bytes${mark}`];
  });
}

export interface Signed {
  kind: "certificate" | "request";
  raw: Uint8Array<ArrayBuffer>;
  subject: string;
  key: PublicKey;
  extensions: [string, string][];
  algorithm: string;
  signed: Uint8Array<ArrayBuffer>;
  signature: Uint8Array<ArrayBuffer>;
  /** Certificates only. */
  issuer?: string;
  serial?: string;
  version?: number;
  from?: Date;
  until?: Date;
}

export function decode(bytes: Uint8Array<ArrayBuffer>): Signed {
  const [body, algorithm, signature, ...extra] = parts(readDer(bytes));
  if (extra.length) throw damaged("Too many parts.");
  const fields = parts(body);
  const common = { raw: bytes, signed: body.raw, algorithm: oid(parts(algorithm)[0]), signature: bits(signature).data };

  // A request is version, name, key, attributes. In a certificate the third part is an algorithm identifier.
  const request = fields[0]?.tag === 2 && fields[0].kind === 0 && fields[1]?.children?.every((n) => n.tag === 17) && fields[3]?.kind === 2;
  if (request) {
    const asked: [string, string][] = [];
    for (const attribute of parts(fields[3], 0, 2)) {
      const [type, values] = parts(attribute);
      if (oid(type) === "1.2.840.113549.1.9.14") asked.push(...extensions(parts(parts(values, 17)[0])));
    }
    return { ...common, kind: "request", subject: distinguishedName(fields[1]), key: publicKey(fields[2]), extensions: asked };
  }

  let version = 1;
  if (fields[0]?.kind === 2 && fields[0].tag === 0) version = (value(parts(fields.shift(), 0, 2)[0], 2)[0] ?? 0) + 1;
  const [serial, , issuer, validity, subject, key, ...rest] = fields;
  const [from, until] = parts(validity);
  const extra3 = rest.find((n) => n.kind === 2 && n.tag === 3);
  return {
    ...common,
    kind: "certificate",
    version,
    serial: hex(value(serial, 2), ":").replace(/^00:/, "").toUpperCase(),
    issuer: distinguishedName(issuer),
    from: time(from),
    until: time(until),
    subject: distinguishedName(subject),
    key: publicKey(key),
    extensions: extra3 ? extensions(parts(parts(extra3, 3, 2)[0])) : [],
  };
}

/** True or false for the signature, or null when this browser cannot check this kind. */
export async function verify(item: Signed, signer: PublicKey): Promise<boolean | null> {
  const found = SIGNATURES[item.algorithm];
  if (!found?.kind) return null;
  const { kind, hash } = found;
  try {
    let signature = item.signature;
    if (kind === "ECDSA") {
      // WebCrypto wants r and s side by side at a fixed width, not the DER pair.
      const curve = Object.values(CURVES).find((c) => c.name === signer.curve);
      if (!curve) return null;
      const pair = parts(readDer(signature)).map((n) => value(n, 2));
      signature = new Uint8Array(curve.bytes * 2);
      for (const [i, number] of pair.entries()) {
        const trimmed = number[0] === 0 ? number.subarray(1) : number;
        if (trimmed.length > curve.bytes) return false;
        signature.set(trimmed, (i + 1) * curve.bytes - trimmed.length);
      }
    }
    const algorithm = kind === "ECDSA" ? { name: kind, namedCurve: signer.curve } : { name: kind, hash };
    const key = await crypto.subtle.importKey("spki", signer.spki, algorithm, false, ["verify"]);
    return await crypto.subtle.verify({ name: kind, hash }, key, signature, item.signed);
  } catch {
    return null;
  }
}

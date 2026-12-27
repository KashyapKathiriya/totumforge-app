/** One vCard 3.0 (RFC 2426), the version that phones and mail programs read most widely. */
export interface Contact {
  name?: string;
  first?: string;
  last?: string;
  phone?: string;
  email?: string;
  company?: string;
  title?: string;
  website?: string;
  address?: string;
  note?: string;
}

const escape = (text: string) =>
  text
    .replace(/\\/g, "\\\\")
    .replace(/;/g, "\\;")
    .replace(/,/g, "\\,")
    .replace(/\r\n?|\n/g, "\\n");

/** Lines of more than 75 bytes go on with a space in front. */
function fold(line: string): string {
  const encoder = new TextEncoder();
  let out = "";
  let size = 0;
  for (const letter of line) {
    const bytes = encoder.encode(letter).length;
    if (size + bytes > 75) {
      out += "\r\n ";
      size = 1;
    }
    out += letter;
    size += bytes;
  }
  return out;
}

export function vcard(contact: Contact): string {
  const full = contact.name || [contact.first, contact.last].filter(Boolean).join(" ");
  // The last word is taken as the family name when the parts were not given.
  const words = full.trim().split(/\s+/);
  const family = contact.last ?? (contact.first || words.length < 2 ? "" : words.at(-1)!);
  const given = contact.first ?? (contact.last ? "" : words.slice(0, family ? -1 : undefined).join(" "));
  const each = (name: string, value?: string, write = escape) =>
    (value ?? "")
      .split(";")
      .map((part) => part.trim())
      .filter(Boolean)
      .map((part) => `${name}:${write(part)}`);
  return [
    "BEGIN:VCARD",
    "VERSION:3.0",
    `N:${escape(family)};${escape(given)};;;`,
    `FN:${escape(full)}`,
    ...(contact.company ? [`ORG:${escape(contact.company)}`] : []),
    ...(contact.title ? [`TITLE:${escape(contact.title)}`] : []),
    // Two numbers or addresses are split by a semicolon.
    ...each("TEL;TYPE=CELL", contact.phone),
    ...each("EMAIL;TYPE=INTERNET", contact.email),
    // An address is not text, so its commas stay as they are.
    ...each("URL", contact.website, (part) => part.replace(/\s+/g, "")),
    ...(contact.address ? [`ADR:;;${escape(contact.address)};;;;`] : []),
    ...(contact.note ? [`NOTE:${escape(contact.note)}`] : []),
    "END:VCARD",
    "",
  ]
    .map(fold)
    .join("\r\n");
}

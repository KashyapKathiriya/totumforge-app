import Papa from "papaparse";
import { renderSVG } from "uqr";
import { ToolError, type RunTool } from "../../core/contract";
import { safeName } from "../../core/files";
import { count } from "../../core/text";
import { vcard, type Contact } from "./vcard";

const file = (name: string, content: string, type: string) => ({ name, blob: new Blob([content], { type }), type });

const HEADINGS: [keyof Contact, RegExp][] = [
  ["first", /^(first|given)([ _-]?name)?$/],
  ["last", /^(last|family|sur)([ _-]?name)?$/],
  ["name", /^((full|display)[ _-]?)?name$/],
  ["phone", /^(phone|mobile|tel|telephone|cell)([ _-]?(number|no\.?))?$/],
  ["email", /^e-?mail([ _-]?address)?$/],
  ["company", /^(company|organi[sz]ation|org|business)$/],
  ["title", /^((job[ _-]?)?title|role|position)$/],
  ["website", /^(website|web|url|homepage)$/],
  ["address", /^(address|street)$/],
  ["note", /^notes?$/],
];

/** A person can have several of these. */
const MANY = new Set<keyof Contact>(["phone", "email", "website"]);

function fromCsv(text: string): { contacts: Contact[]; unused: string[] } {
  if (!text.trim())
    throw new ToolError("invalid_input", "There are no contacts.", { fix: "Paste a table with a heading row, such as name,phone,email." });
  if (text.length > 2_000_000) throw new ToolError("too_large", "The table is over 2 MB.", { fix: "Split it into smaller files." });
  const [head, ...rows] = Papa.parse<string[]>(text.trim(), { delimiter: text.includes("\t") ? "\t" : "", skipEmptyLines: "greedy" }).data;
  const columns = head.map((title) => HEADINGS.find(([, pattern]) => pattern.test(title.trim().toLowerCase()))?.[0]);
  if (!columns.some((key) => key === "name" || key === "first" || key === "last"))
    throw new ToolError("invalid_input", "No column is called name.", { fix: "Start with a heading row, such as name,phone,email." });
  if (rows.length > 5000) throw new ToolError("too_large", `${rows.length} contacts are too many.`, { fix: "Make up to 5,000 at a time." });
  if (!rows.length) throw new ToolError("invalid_input", "There is only a heading row.", { fix: "Add one row for each person." });
  const unused = head.filter((title, i) => title.trim() && !columns[i]).map((title) => title.trim());
  const contacts = rows.map((row, i) => {
    const contact: Contact = {};
    columns.forEach((key, at) => {
      const value = row[at]?.trim();
      if (!key || !value) return;
      if (contact[key] === undefined) contact[key] = value;
      else if (MANY.has(key)) contact[key] += `;${value}`;
    });
    if (!contact.name && !contact.first && !contact.last)
      throw new ToolError("invalid_input", `Row ${i + 2} has no name.`, { fix: "Give every person a name." });
    return contact;
  });
  return { contacts, unused };
}

export const run: RunTool = (inputs, options) => {
  const many = options.kind === "many";
  let contacts: Contact[];
  let unused: string[] = [];
  if (many) ({ contacts, unused } = fromCsv(String(inputs.table ?? "")));
  else {
    const contact: Contact = {};
    for (const [key] of HEADINGS) {
      const value = String(inputs[key] ?? "").trim();
      if (value) contact[key] = value;
    }
    if (!contact.name) throw new ToolError("invalid_input", "The card has no name.", { fix: "Type the person's name." });
    contacts = [contact];
  }
  const cards = contacts.map(vcard).join("");
  const name = many ? "contacts" : safeName(contacts[0].name!).slice(0, 60);
  const left = unused.length ? [`Columns left out: ${unused.slice(0, 8).join(", ")}`] : [];
  if (options.save !== "qr") {
    const facts = [count(contacts.length, "contact"), "vCard 3.0", ...left];
    return { kind: "file", file: file(`${name}.vcf`, cards, "text/vcard"), facts };
  }
  if (contacts.length > 1) throw new ToolError("invalid_input", "A QR code holds one contact.", { fix: "Save as a vCard file, or keep one row." });
  let svg: string;
  try {
    svg = renderSVG(cards, { ecc: "M", border: 4, pixelSize: 10 });
  } catch (error) {
    throw new ToolError("too_large", "This card is too long for a QR code.", { fix: "Leave out the note or address.", details: String(error) });
  }
  return { kind: "file", file: file(`${name}-qr.svg`, svg, "image/svg+xml"), facts: ["Scan to add the contact", ...left] };
};

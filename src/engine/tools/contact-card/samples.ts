import type { Output, Sample } from "../../core/contract";

const has =
  (...parts: string[]) =>
  async (output: Output) => {
    if (output.kind !== "file") throw new Error("Expected a file");
    const text = await output.file.blob.text();
    for (const part of parts) if (!text.includes(part)) throw new Error(`No ${part} in\n${text}`);
  };
const one = { name: "Asha Rao", phone: "+91 98765 43210", email: "asha@example.com", company: "Example Workshop" };
const many = { kind: "many" };

const samples: Sample[] = [
  { name: "one card", inputs: one, expect: has("BEGIN:VCARD\r\n", "N:Rao;Asha;;;", "FN:Asha Rao", "TEL;TYPE=CELL:+91 98765 43210") },
  { name: "a QR code", inputs: one, options: { save: "qr" }, expect: has("<svg") },
  {
    name: "a table of people",
    inputs: { table: 'First name,Last name,Email,Company\nAsha,Rao,asha@example.com,"Rao, Sons"\nDev,,dev@example.com,' },
    options: many,
    expect: has("N:Rao;Asha;;;", "ORG:Rao\\, Sons", "FN:Dev\r\n"),
  },
  { name: "tabs from a spreadsheet", inputs: { table: "Name\tPhone\nMeera Nair\t123" }, options: many, expect: has("N:Nair;Meera;;;") },
  { name: "needs a name", inputs: { ...one, name: " " }, error: "invalid_input" },
  { name: "needs a name column", inputs: { table: "a,b\n1,2" }, options: many, error: "invalid_input" },
  { name: "rejects an empty table", inputs: { table: "" }, options: many, error: "invalid_input" },
  { name: "one contact per code", inputs: { table: "name\nA\nB" }, options: { ...many, save: "qr" }, error: "invalid_input" },
  { name: "too long for a code", inputs: { ...one, note: "x".repeat(4000) }, options: { save: "qr" }, error: "too_large" },
  {
    name: "two phone columns and a column that is not used",
    inputs: { table: "name,phone,mobile,website,fax\nA B,1,2,\"https://a.com/x,y\",9" },
    options: many,
    expect: has("TEL;TYPE=CELL:1\r\nTEL;TYPE=CELL:2\r\n", "URL:https://a.com/x,y\r\n"),
  },
];
export default samples;

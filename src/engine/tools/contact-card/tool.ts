import { defineTool, type TextInput } from "../../core/contract";

const field = (id: string, label: string, sample: string, more: Partial<TextInput> = {}): TextInput => ({
  id,
  kind: "text",
  label,
  placeholder: "",
  sample,
  field: "text",
  optional: true,
  when: { option: "kind", is: ["one"] },
  ...more,
});

export default defineTool({
  slug: "contact-card",
  ref: "DAY-14",
  name: "Contact card maker",
  description: "Make a vCard or contact QR, also from a CSV",
  category: "everyday",
  aliases: ["vcard", "vcf", "csv to vcard", "business card", "contact qr"],
  layout: "transform",
  network: "none",
  inputs: [
    field("name", "Name", "Asha Rao", { optional: false }),
    field("phone", "Phone", "+91 98765 43210"),
    field("email", "Email", "asha@example.com"),
    field("company", "Company", "Example Workshop"),
    field("title", "Job title", "Furniture maker"),
    field("website", "Website", "https://example.com"),
    field("address", "Address", "12 Example Road, Pune"),
    field("note", "Note", ""),
    {
      id: "table",
      kind: "text",
      label: "Contacts",
      placeholder: "CSV with a heading row: name, phone, email",
      sample: "name,phone,email,company\nAsha Rao,+91 98765 43210,asha@example.com,Example Workshop\nDev Menon,+91 91234 56780,dev@example.com,",
      format: "code",
      when: { option: "kind", is: ["many"] },
    },
  ],
  options: [
    {
      id: "kind",
      type: "choice",
      label: "Make",
      default: "one",
      choices: [
        { value: "one", label: "One card" },
        { value: "many", label: "From a table" },
      ],
    },
    {
      id: "save",
      type: "choice",
      label: "Save as",
      default: "vcf",
      choices: [
        { value: "vcf", label: "vCard file" },
        { value: "qr", label: "QR code" },
      ],
    },
  ],
});

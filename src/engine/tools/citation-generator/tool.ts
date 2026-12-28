import { defineTool } from "../../core/contract";

export default defineTool({
  slug: "citation-generator",
  ref: "TXT-27",
  name: "Citation generator",
  description: "Write an APA or MLA reference for a book or web page",
  category: "text",
  aliases: ["apa citation", "mla citation", "reference generator", "bibliography", "works cited", "cite a website"],
  layout: "generator",
  network: "none",
  inputs: [],
  options: [
    {
      id: "style",
      type: "choice",
      label: "Style",
      default: "apa",
      choices: [
        { value: "apa", label: "APA 7" },
        { value: "mla", label: "MLA 9" },
      ],
    },
    {
      id: "kind",
      type: "choice",
      label: "Source",
      default: "book",
      choices: [
        { value: "book", label: "Book" },
        { value: "web", label: "Web page" },
      ],
    },
    { id: "authors", type: "text", label: "Authors", default: "Jane Q. Doe; John Smith", hint: "First name first, with ; between authors" },
    { id: "title", type: "text", label: "Title", default: "The workshop bench" },
    { id: "source", type: "text", label: "Publisher or website", default: "Oak Press" },
    { id: "date", type: "text", label: "Year or date", default: "2024", hint: "2024, or 2024-03-15" },
    { id: "url", type: "text", label: "Web address", default: "", when: { option: "kind", is: ["web"] } },
  ],
});

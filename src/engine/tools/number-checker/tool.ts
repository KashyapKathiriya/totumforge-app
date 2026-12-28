import { defineTool } from "../../core/contract";

export default defineTool({
  slug: "number-checker",
  ref: "CAL-30",
  name: "Card, IBAN and ISBN checker",
  description: "Check the digits of a card, IBAN, ISBN or barcode number",
  category: "calculate",
  aliases: ["luhn", "iban validator", "credit card validator", "isbn", "ean", "upc", "check digit"],
  layout: "transform",
  network: "none",
  // A card or account number must not be kept in history or an address.
  sensitive: true,
  inputs: [
    {
      id: "number",
      kind: "text",
      label: "Number",
      placeholder: "Card, IBAN, ISBN, EAN or UPC",
      sample: "GB82 WEST 1234 5698 7654 32",
      field: "text",
    },
  ],
  options: [],
});

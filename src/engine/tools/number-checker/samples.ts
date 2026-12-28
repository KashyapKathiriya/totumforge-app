import type { Output, Sample } from "../../core/contract";

const gives = (name: string, given: Omit<Sample, "name" | "expect">, values: string[]): Sample => ({
  name,
  ...given,
  expect: (output: Output) => {
    const found = output.kind === "record" ? output.rows.map((row) => row.value).join(" | ") : output.kind;
    if (found !== values.join(" | ")) throw new Error(found);
  },
});

const samples: Sample[] = [
  gives("an IBAN", { inputs: { number: "GB82 WEST 1234 5698 7654 32" } }, ["The check digits are right", "IBAN", "GB"]),
  gives("a changed IBAN", { inputs: { number: "GB82 WEST 1234 5698 7654 33" } }, ["The check digits are wrong", "IBAN", "GB"]),
  gives("a short IBAN", { inputs: { number: "DE89 3704 0044 0532 0130" } }, ["An IBAN from DE has 22 characters, and this has 20", "IBAN"]),
  gives("a Visa card", { inputs: { number: "4111 1111 1111 1111" } }, ["The check digits are right", "Visa card"]),
  gives("a mistyped card", { inputs: { number: "4111 1111 1111 1112" } }, ["The check digits are wrong", "Visa card"]),
  gives("American Express", { inputs: { number: "378282246310005" } }, ["The check digits are right", "American Express card"]),
  gives("ISBN-10", { inputs: { number: "0-306-40615-2" } }, ["The check digits are right", "ISBN-10"]),
  gives("ISBN-13", { inputs: { number: "978-0-306-40615-7" } }, ["The check digits are right", "ISBN-13"]),
  gives("UPC", { inputs: { number: "036000291452" } }, ["The check digits are right", "UPC-A barcode"]),
  { name: "words", inputs: { number: "hello" }, error: "invalid_input" },
];
export default samples;

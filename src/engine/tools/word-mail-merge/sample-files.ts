import { makeDocx } from "../../core/sample-docx";

export const sampleFiles = async () => [
  makeDocx("letter.docx", ["# Hello {{Name}}", "Your {{Item}} is ready to collect."]),
  { name: "people.csv", type: "text/plain", blob: new Blob(["Name,Item\nAda,stool\nBram,shelf\n"]) },
];

import { makeDocx } from "../../core/sample-docx";

export const sampleFiles = async () => [
  makeDocx("contract-v1.docx", ["# Agreement", "The work costs 400 and takes two weeks."]),
  makeDocx("contract-v2.docx", ["# Agreement", "The work costs 450 and takes two weeks."]),
];

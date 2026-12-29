import { makeDocx } from "../../core/sample-docx";

export const sampleFiles = async () => [
  makeDocx("chapter-one.docx", ["# The bench", "Heavy and flat."]),
  makeDocx("chapter-two.docx", ["# The tools", "Few and sharp."]),
];

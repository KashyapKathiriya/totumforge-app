import { makePdf } from "../../core/sample-pdf";

export const sampleFiles = () =>
  Promise.all([makePdf("contract.pdf", ["Contract", "Schedule"]), makePdf("letters.pdf", ["First letter", "Reply", "Second reply"])]);

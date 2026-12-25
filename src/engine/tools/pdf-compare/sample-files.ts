import { makePdf } from "../../core/sample-pdf";

export const sampleFiles = async () => [
  await makePdf("quote-v1.pdf", ["Price: 480 for twelve oak boards", "Delivery in March"]),
  await makePdf("quote-v2.pdf", ["Price: 520 for twelve oak boards", "Delivery in April"]),
];

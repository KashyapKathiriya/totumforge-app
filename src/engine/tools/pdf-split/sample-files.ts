import { makePdf } from "../../core/sample-pdf";

export const sampleFiles = async () => [
  await makePdf("workshop-guide.pdf", ["Workshop guide", "Choosing wood", "Sharp tools", "Joints", "Glue and clamps", "Finishing"]),
];

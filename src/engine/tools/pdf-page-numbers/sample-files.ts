import { makePdf } from "../../core/sample-pdf";

export const sampleFiles = async () => [await makePdf("handbook.pdf", ["Handbook", "Safety", "Tools", "Care"])];

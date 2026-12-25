import { makePdf } from "../../core/sample-pdf";

export const sampleFiles = async () => [await makePdf("zine.pdf", ["Cover", "One", "Two", "Three", "Four", "Back"])];

import { makePdf } from "../../core/sample-pdf";

export const sampleFiles = async () => [await makePdf("workshop-notes.pdf", ["Workshop notes", "Finishing"])];

import { makePdf } from "../../core/sample-pdf";

export const sampleFiles = async () => [await makePdf("meeting-notes.pdf", ["Meeting notes", "Action list"])];

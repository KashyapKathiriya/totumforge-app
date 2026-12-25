import { makePdf } from "../../core/sample-pdf";

export const sampleFiles = async () => [await makePdf("chair-booklet.pdf", ["Cover", "Legs", "Seat", "Back", "Finish"])];

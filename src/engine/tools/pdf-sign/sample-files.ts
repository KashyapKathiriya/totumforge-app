import { makePdf } from "../../core/sample-pdf";

export const sampleFiles = async () => [await makePdf("delivery-note.pdf", ["Delivery note", "Received goods"])];

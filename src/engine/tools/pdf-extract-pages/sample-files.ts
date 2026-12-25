import { makePdf } from "../../core/sample-pdf";

export const sampleFiles = async () => [await makePdf("tool-catalogue.pdf", ["Planes", "Chisels", "Saws", "Clamps"])];

import { makePdf } from "../../core/sample-pdf";

export const sampleFiles = async () => [await makePdf("flyer.pdf", ["Open workshop day", "How to find us"])];

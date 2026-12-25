import { makePdf } from "../../core/sample-pdf";

export const sampleFiles = async () => [await makePdf("design-proposal.pdf", ["Design proposal", "Materials"])];

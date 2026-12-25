import { makePdf } from "../../core/sample-pdf";

export const sampleFiles = async () => [await makePdf("draft-plan.pdf", ["Bench plan", "Cutting list"])];

import { makePdf } from "../../core/sample-pdf";

export const sampleFiles = async () => [await makePdf("poster-drafts.pdf", ["First draft", "Second draft", "Final poster"])];

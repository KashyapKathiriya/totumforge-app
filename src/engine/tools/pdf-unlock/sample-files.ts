import { makePdf } from "../../core/sample-pdf";

export const sampleFiles = async () => [await makePdf("locked, password is clamp.pdf", ["Supplier prices", "Discounts"], "clamp")];

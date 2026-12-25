import { makePdf } from "../../core/sample-pdf";

export const sampleFiles = async () => [await makePdf("price-list.pdf", ["Price list", "Delivery terms"])];

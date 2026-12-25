import { makePdf } from "../../core/sample-pdf";

export const sampleFiles = () =>
  Promise.all([
    makePdf("bench-plan.pdf", ["Bench plan", "Cut list", "Assembly"]),
    makePdf("hardware-order.pdf", ["Hardware order"]),
    makePdf("finish-notes.pdf", ["Finish notes", "Drying times"]),
  ]);

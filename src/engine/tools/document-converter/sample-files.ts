import { writeOdt } from "../../core/write-document";

export const sampleFiles = async () => [
  {
    name: "workshop-plan.odt",
    type: "application/zip",
    blob: new Blob([
      writeOdt([
        { type: "heading", level: 1, spans: [{ text: "Workshop plan" }] },
        { type: "paragraph", quote: 0, spans: [{ text: "Build the " }, { text: "bench", b: true }, { text: " first." }] },
        { type: "item", spans: [{ text: "Buy oak" }], depth: 0, marker: "•", quote: 0 },
        { type: "item", spans: [{ text: "Sharpen the chisels" }], depth: 0, marker: "•", quote: 0 },
        { type: "table", header: true, rows: [[[{ text: "Part" }], [{ text: "Length" }]], [[{ text: "Leg" }], [{ text: "720" }]]] },
      ]),
    ]),
  },
];

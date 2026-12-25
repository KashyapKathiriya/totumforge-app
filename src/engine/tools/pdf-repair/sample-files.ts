import { makePdf } from "../../core/sample-pdf";

/** A file cut off before its index, as happens when a download stops. */
export async function sampleFiles() {
  const whole = await makePdf("half-downloaded.pdf", ["First page", "Second page", "Third page"]);
  const bytes = new Uint8Array(await whole.blob.arrayBuffer());
  return [{ ...whole, blob: new Blob([bytes.slice(0, Math.floor(bytes.length * 0.93))], { type: "application/pdf" }) }];
}

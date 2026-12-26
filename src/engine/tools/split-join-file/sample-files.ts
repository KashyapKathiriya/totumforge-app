import { run } from "./run";

/** A list long enough to cut into parts of 4 KB. */
export async function wholeFile() {
  const lines = Array.from({ length: 400 }, (_, i) => `${i + 1}, oak board, ${600 + ((i * 37) % 900)} mm`);
  return { name: "cutting-list.csv", blob: new Blob([`number, part, length\n${lines.join("\n")}\n`]), type: "text/plain" };
}

/** The sample is that list already cut, so trying it joins the parts and checks them. */
export async function sampleFiles() {
  const context = { signal: new AbortController().signal, progress: () => {} };
  const split = await run({ files: [await wholeFile()] }, { action: "split", size: 4, unit: "kb" }, context);
  if (split.kind !== "file" || !split.parts) throw new Error("Expected parts");
  return split.parts;
}

/** A tiny made-up binary file with a header, some words and counted bytes. */
export async function sampleFiles() {
  const words = new TextEncoder().encode("TotumForge sample. Oak, ash and walnut.\n");
  const counted = Uint8Array.from({ length: 512 }, (_, i) => i % 256);
  return [
    {
      name: "sample.bin",
      blob: new Blob([new Uint8Array([0x89, 0x54, 0x46, 0x0d, 0x0a, 0, 1, 2]), words, counted]),
      type: "application/octet-stream",
    },
  ];
}

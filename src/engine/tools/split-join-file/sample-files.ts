/** A list long enough to cut into parts of 4 KB. */
export async function sampleFiles() {
  const lines = Array.from({ length: 400 }, (_, i) => `${i + 1}, oak board, ${600 + ((i * 37) % 900)} mm`);
  return [{ name: "cutting-list.csv", blob: new Blob([`number, part, length\n${lines.join("\n")}\n`]), type: "text/plain" }];
}

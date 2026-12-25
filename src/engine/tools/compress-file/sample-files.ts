/** A log with many repeated words, which packs well. */
export async function sampleFiles() {
  const lines = Array.from({ length: 300 }, (_, i) => `2026-03-${String((i % 28) + 1).padStart(2, "0")} INFO order ${1000 + i} packed and sent`);
  return [{ name: "orders.log", blob: new Blob([`${lines.join("\n")}\n`]), type: "text/plain" }];
}

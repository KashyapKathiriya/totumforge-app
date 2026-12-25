/** A few minutes of a small shop's server. */
export async function sampleFiles() {
  const lines: string[] = [];
  for (let i = 0; i < 60; i++) {
    const at = `2026-03-14T09:${String(i).padStart(2, "0")}:12.000Z`;
    if (i % 17 === 5) lines.push(`${at} ERROR payment ${1000 + i} failed: card refused`, "    at charge (pay.js:41)", "    at checkout (shop.js:88)");
    else if (i % 11 === 3) lines.push(`${at} WARN stock for oak board is low (${i % 7} left)`);
    else if (i % 5 === 0) lines.push(`${at} DEBUG cache refreshed in ${20 + i} ms`);
    else lines.push(`${at} INFO order ${1000 + i} accepted`);
  }
  return [{ name: "shop.log", blob: new Blob([`${lines.join("\n")}\n`]), type: "text/plain" }];
}

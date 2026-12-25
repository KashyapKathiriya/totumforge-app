/** A mixed download folder. */
export async function sampleFiles() {
  return (
    [
      ["bench.jpg", "2026-03-04"],
      ["invoice.pdf", "2026-03-19"],
      ["prices.xlsx", "2026-04-02"],
      ["glue-up.mp4", "2026-04-11"],
      ["old/invoice.pdf", "2025-11-30"],
      ["setup.exe", "2026-01-15"],
      ["README", "2026-02-01"],
    ] as const
  ).map(([name, date]) => ({ name, blob: new Blob([name]), type: "application/octet-stream", fields: { modified: String(Date.parse(date)) } }));
}

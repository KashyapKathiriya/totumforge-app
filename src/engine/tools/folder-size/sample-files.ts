/** A made-up project folder. The files hold only zeros; their sizes are what matters here. */
export async function sampleFiles() {
  return (
    [
      ["photos/bench.jpg", 2_400_000],
      ["photos/shelf.jpg", 1_700_000],
      ["photos/planes.jpg", 900_000],
      ["video/glue-up.mp4", 5_200_000],
      ["plans/bench.pdf", 640_000],
      ["plans/stool.pdf", 310_000],
      ["notes.txt", 4_000],
    ] as const
  ).map(([name, size]) => ({ name, blob: new Blob([new Uint8Array(size)]), type: "application/octet-stream" }));
}

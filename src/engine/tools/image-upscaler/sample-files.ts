/** A small drawing with hard edges, where enlarging shows. */
export async function sampleFiles() {
  const canvas = new OffscreenCanvas(240, 160);
  const c = canvas.getContext("2d")!;
  c.fillStyle = "#e9ddcc";
  c.fillRect(0, 0, 240, 160);
  c.fillStyle = "#8a5a34";
  c.fillRect(20, 110, 200, 16);
  c.fillRect(40, 50, 26, 60);
  c.beginPath();
  c.arc(130, 82, 28, 0, Math.PI * 2);
  c.fill();
  c.fillStyle = "#2d474e";
  c.font = "600 20px sans-serif";
  c.fillText("Workshop", 70, 30);
  return [{ name: "small-sketch.png", blob: await canvas.convertToBlob({ type: "image/png" }), type: "image/png" }];
}

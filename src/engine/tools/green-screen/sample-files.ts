/** A potted plant in front of a green screen, so trying the tool needs no download. */
export async function sampleFiles() {
  const canvas = new OffscreenCanvas(900, 700);
  const c = canvas.getContext("2d")!;
  const light = c.createRadialGradient(450, 300, 100, 450, 350, 600);
  light.addColorStop(0, "#1fc456");
  light.addColorStop(1, "#0d8a3a");
  c.fillStyle = light;
  c.fillRect(0, 0, 900, 700);
  c.fillStyle = "#b4553a";
  c.beginPath();
  c.moveTo(340, 470);
  c.lineTo(560, 470);
  c.lineTo(525, 650);
  c.lineTo(375, 650);
  c.fill();
  c.lineCap = "round";
  [
    [-190, -180, "#6f7f2a"],
    [-90, -300, "#86913a"],
    [30, -340, "#5f7021"],
    [150, -260, "#86913a"],
    [220, -130, "#6f7f2a"],
  ].forEach(([dx, dy, color]) => {
    c.strokeStyle = color as string;
    c.lineWidth = 46;
    c.beginPath();
    c.moveTo(450, 470);
    c.quadraticCurveTo(450, 470 + (dy as number), 450 + (dx as number), 470 + (dy as number));
    c.stroke();
  });
  return [{ name: "plant-on-green.png", blob: await canvas.convertToBlob({ type: "image/png" }), type: "image/png" }];
}

import type { EngineFile } from "../../core/contract";
import { encodeImage, makeCanvas } from "../../core/image";

/** An invented signature on paper with a shadow across it. */
export async function sampleFiles(): Promise<EngineFile[]> {
  const [canvas, context] = makeCanvas(900, 500, "signature");
  const shade = context.createLinearGradient(0, 0, 900, 500);
  shade.addColorStop(0, "#f7f4ec");
  shade.addColorStop(1, "#c9c5bb");
  context.fillStyle = shade;
  context.fillRect(0, 0, 900, 500);
  context.strokeStyle = "#1d2a5c";
  context.lineWidth = 7;
  context.lineCap = "round";
  context.lineJoin = "round";
  context.beginPath();
  context.moveTo(170, 320);
  context.bezierCurveTo(230, 90, 300, 110, 270, 260);
  context.bezierCurveTo(250, 360, 360, 200, 390, 270);
  context.bezierCurveTo(400, 320, 450, 210, 490, 260);
  context.bezierCurveTo(520, 300, 560, 160, 590, 250);
  context.bezierCurveTo(610, 310, 660, 240, 740, 230);
  context.moveTo(200, 365);
  context.quadraticCurveTo(460, 330, 720, 350);
  context.stroke();
  return [{ name: "signature.png", blob: await encodeImage(canvas, "png", 100), type: "image/png" }];
}

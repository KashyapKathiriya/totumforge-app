import type { EngineFile } from "../../core/contract";

/** Draws a few workshop scenes, so trying the tool needs no download. */
const SCENES = [
  { name: "workbench.png", light: "#c9a27a", dark: "#8a5a34", wall: "#e9ddcc" },
  { name: "shelf.png", light: "#5d7f86", dark: "#2d474e", wall: "#d5dedb" },
  { name: "planes.png", light: "#b4634a", dark: "#6b3022", wall: "#ecd9cd" },
];
const WIDTH = 1800;
const HEIGHT = 1200;
const FLOOR = 820;

export async function sampleFiles(): Promise<EngineFile[]> {
  return Promise.all(
    SCENES.map(async ({ name, light, dark, wall }, index) => {
      const canvas = new OffscreenCanvas(WIDTH, HEIGHT);
      const c = canvas.getContext("2d")!;
      let seed = 7 + index * 31;
      const random = () => (seed = (seed * 16807) % 2147483647) / 2147483647;

      c.fillStyle = wall;
      c.fillRect(0, 0, WIDTH, HEIGHT);
      c.fillStyle = "rgb(255 255 255 / 0.35)";
      c.beginPath();
      c.moveTo(0, 0);
      c.lineTo(900, 0);
      c.lineTo(380, FLOOR);
      c.lineTo(0, FLOOR);
      c.fill();
      c.fillStyle = dark;
      c.fillRect(0, FLOOR, WIDTH, HEIGHT - FLOOR);
      c.fillStyle = light;
      c.fillRect(0, FLOOR, WIDTH, 56);

      let x = 150;
      for (let i = 0; i < 6; i++) {
        const width = 120 + random() * 120;
        const height = 200 + random() * 380;
        c.fillStyle = "rgb(0 0 0 / 0.18)";
        c.beginPath();
        c.moveTo(x + width, FLOOR - height * 0.8);
        c.lineTo(x + width + 90, FLOOR + 20);
        c.lineTo(x + 20, FLOOR + 20);
        c.fill();
        c.fillStyle = [light, dark, "#f3efe8", "#3b3f42"][Math.floor(random() * 4)];
        if (i % 3 === 1) {
          c.beginPath();
          c.arc(x + width / 2, FLOOR - width / 2, width / 2, 0, Math.PI * 2);
          c.fill();
        } else {
          c.fillRect(x, FLOOR - height, width, height);
          c.fillStyle = "rgb(255 255 255 / 0.22)";
          c.fillRect(x, FLOOR - height, 14, height);
        }
        x += width + 50 + random() * 60;
      }

      const pixels = c.getImageData(0, 0, WIDTH, HEIGHT);
      for (let i = 0; i < pixels.data.length; i += 4) {
        const grain = (random() - 0.5) * 12;
        for (let channel = 0; channel < 3; channel++) pixels.data[i + channel] += grain;
      }
      c.putImageData(pixels, 0, 0);
      return { name, blob: await canvas.convertToBlob({ type: "image/png" }), type: "image/png" };
    }),
  );
}

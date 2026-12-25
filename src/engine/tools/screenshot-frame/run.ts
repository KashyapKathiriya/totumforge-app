import { ToolError, type FileItem, type RunTool } from "../../core/contract";
import { makeCanvas, MAX_PIXELS, openImage } from "../../core/image";
import { paint, pictureOutput } from "../../core/picture";
import { frameLayout } from "./layout";

const GRADIENTS: Record<string, [string, string]> = {
  sunset: ["#ff9a62", "#e0447c"],
  ocean: ["#4bc6e8", "#2b4fd0"],
  forest: ["#7ddc8a", "#08766b"],
  grape: ["#b79bff", "#5a2fc2"],
  slate: ["#5b6472", "#232830"],
};

export const run: RunTool = async (inputs, options, { signal }) => {
  const [file] = inputs.files as FileItem[];
  const image = await openImage(file);
  signal.throwIfAborted();
  const from = { width: image.width, height: image.height };
  const style = String(options.window);
  const layout = frameLayout(from, style, Number(options.padding), String(options.ratio));
  if (layout.width * layout.height > MAX_PIXELS) {
    image.close();
    throw new ToolError("too_large", `The framed picture would be ${layout.width} × ${layout.height} pixels.`, {
      fix: "Use less padding or a smaller screenshot.",
    });
  }
  const [canvas, c] = makeCanvas(layout.width, layout.height, file.name);
  const background = String(options.background);
  const format = String(options.format);
  if (format === "jpeg") paint(c, "#ffffff");
  if (GRADIENTS[background]) {
    const gradient = c.createLinearGradient(0, 0, layout.width, layout.height);
    gradient.addColorStop(0, GRADIENTS[background][0]);
    gradient.addColorStop(1, GRADIENTS[background][1]);
    c.fillStyle = gradient;
    c.fillRect(0, 0, layout.width, layout.height);
  } else if (background === "solid") paint(c, String(options.color));

  const { x, y, width, height } = layout.window;
  const radius = Math.round((from.width * Number(options.radius)) / 1000);
  const dark = options.theme === "dark";
  const outline = () => {
    c.beginPath();
    c.roundRect(x, y, width, height, radius);
  };
  if (options.shadow) {
    c.save();
    c.shadowColor = "rgba(0, 0, 0, 0.35)";
    c.shadowBlur = Math.round(from.width * 0.04);
    c.shadowOffsetY = Math.round(from.width * 0.015);
    c.fillStyle = dark ? "#23252a" : "#ffffff";
    outline();
    c.fill();
    c.restore();
  }
  c.save();
  outline();
  c.clip();
  const { bar } = layout;
  if (bar) {
    c.fillStyle = dark ? "#2b2d33" : "#e8e9ed";
    c.fillRect(x, y, width, bar);
    const dot = bar * 0.16;
    ["#ff5f57", "#febc2e", "#28c840"].forEach((color, i) => {
      c.fillStyle = color;
      c.beginPath();
      c.arc(x + bar * 0.55 + i * dot * 3.2, y + bar / 2, dot, 0, Math.PI * 2);
      c.fill();
    });
    const title = String(options.title).trim();
    c.font = `${Math.round(bar * 0.38)}px sans-serif`;
    c.textAlign = "center";
    c.textBaseline = "middle";
    if (style === "browser") {
      c.fillStyle = dark ? "#1c1d21" : "#ffffff";
      c.beginPath();
      c.roundRect(x + width * 0.2, y + bar * 0.18, width * 0.6, bar * 0.64, bar * 0.32);
      c.fill();
    }
    c.fillStyle = dark ? "#c9ccd3" : "#4a4d55";
    if (title) c.fillText(title, x + width / 2, y + bar / 2, width * 0.55);
  }
  c.drawImage(image, x, y + bar);
  c.restore();
  image.close();
  return pictureOutput(file, canvas, format, "-framed", from);
};

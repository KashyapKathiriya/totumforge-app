import { ToolError, type RunTool } from "../../core/contract";
import { formatBytes } from "../../core/files";
import { encodeImage, makeCanvas } from "../../core/image";
import { paint } from "../../core/picture";
import { escapeXml } from "../../core/svg-doc";
import { compose, guess, PLATFORMS } from "./layout";

const FONTS: Record<string, string> = { sans: "system-ui, Arial, sans-serif", serif: "Georgia, serif", mono: "ui-monospace, monospace" };

export const run: RunTool = async (inputs, options) => {
  const words = {
    title: String(inputs.title ?? "").trim(),
    subtitle: String(inputs.subtitle ?? "").trim(),
    footer: String(inputs.footer ?? "").trim(),
  };
  if (!words.title) throw new ToolError("invalid_input", "There is no title.", { fix: "Type the main words of the picture." });
  if (words.title.length + words.subtitle.length + words.footer.length > 600)
    throw new ToolError("too_large", "That is too much text for one picture.", { fix: "Use up to 600 characters." });
  const platform = PLATFORMS[String(options.size)];
  const { width, height, safe } = platform;
  const family = FONTS[String(options.font)];
  const colors = { text: String(options.text), accent: String(options.accent) };
  const background = String(options.background);
  const wanted = String(options.format);
  // Without a canvas in the background there is still the SVG.
  const format = typeof OffscreenCanvas === "function" ? wanted : "svg";
  const guides = Boolean(options.guides);
  const box = { x: safe[3], y: safe[0], width: width - safe[1] - safe[3], height: height - safe[0] - safe[2] };

  let blob: Blob;
  if (format === "svg") {
    // The wider mono letters need more room than the guess allows.
    const wide = options.font === "mono" ? 1.15 : 1;
    const { lines, rects } = compose(platform, String(options.template), words, (t, s, b) => guess(t, s, b) * wide);
    const body = [
      `<rect width="${width}" height="${height}" fill="${background}"/>`,
      ...rects.map((r) => `<rect x="${r.x}" y="${r.y}" width="${r.width}" height="${r.height}" fill="${colors[r.color]}"/>`),
      ...lines.map(
        (l) =>
          `<text x="${Math.round(l.x)}" y="${Math.round(l.y)}" font-family="${family}" font-size="${Math.round(l.size)}"${l.bold ? ' font-weight="bold"' : ""} fill="${colors[l.color]}" text-anchor="${l.anchor}">${escapeXml(l.text)}</text>`,
      ),
      guides
        ? `<rect x="${box.x}" y="${box.y}" width="${box.width}" height="${box.height}" fill="none" stroke="#ff00ff" stroke-width="3" stroke-dasharray="14 10"/>`
        : "",
    ].join("");
    blob = new Blob([`<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}" viewBox="0 0 ${width} ${height}">${body}</svg>`], {
      type: "image/svg+xml",
    });
  } else {
    const [canvas, c] = makeCanvas(width, height, "The picture");
    const font = (size: number, bold: boolean) => `${bold ? "bold " : ""}${size}px ${family}`;
    const { lines, rects } = compose(platform, String(options.template), words, (t, s, b) => {
      c.font = font(s, b);
      return c.measureText(t).width;
    });
    paint(c, background);
    for (const r of rects) {
      c.fillStyle = colors[r.color];
      c.fillRect(r.x, r.y, r.width, r.height);
    }
    for (const line of lines) {
      c.font = font(line.size, line.bold);
      c.fillStyle = colors[line.color];
      c.textAlign = line.anchor === "middle" ? "center" : "left";
      c.fillText(line.text, line.x, line.y);
    }
    if (guides) {
      c.strokeStyle = "#ff00ff";
      c.lineWidth = 3;
      c.setLineDash([14, 10]);
      c.strokeRect(box.x, box.y, box.width, box.height);
    }
    blob = await encodeImage(canvas, format, 90);
  }
  const extension = format === "jpeg" ? "jpg" : format;
  return {
    kind: "file",
    file: { name: `social-${width}x${height}.${extension}`, blob, type: blob.type },
    facts: [
      `${width} × ${height}`,
      formatBytes(blob.size),
      ...(format === wanted ? [] : ["Saved as SVG, as this browser cannot draw pictures here"]),
    ],
  };
};

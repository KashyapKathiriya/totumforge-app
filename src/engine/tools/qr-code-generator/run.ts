import jsQR from "jsqr";
import { encode } from "uqr";
import { ToolError, type EngineFile, type RunTool } from "../../core/contract";
import { encodeBase64 } from "../../core/base64";
import { contrast, fromHex } from "../../core/color";
import { isEngineFile } from "../../core/files";
import { encodeImage, makeCanvas, openImage } from "../../core/image";
import { contentFor } from "./content";

/** A picture covers this share of the code's width. More would hide too much of it. */
const LOGO = 0.22;
/** Width of one square in the picture that is only made to test the code. */
const TEST_SCALE = 8;

interface Logo {
  /** The squares left empty for it: where they start, and how many. */
  start: number;
  span: number;
  image: ImageBitmap;
}
interface Code {
  /** Squares on each side, with the empty edge. */
  size: number;
  isDark: (x: number, y: number) => boolean;
  /** The three large corner marks stay square, because scanners look for them first. */
  isCorner: (x: number, y: number) => boolean;
  dots: boolean;
  dark: string;
  light: string;
  logo?: Logo;
}

function drawCode(code: Code, context: OffscreenCanvasRenderingContext2D, pixels: number) {
  const unit = pixels / code.size;
  context.fillStyle = code.light;
  context.fillRect(0, 0, pixels, pixels);
  context.fillStyle = code.dark;
  // Whole pixels leave no thin lines between the squares.
  const edge = (n: number) => Math.round(n * unit);
  context.beginPath();
  for (let y = 0; y < code.size; y++)
    for (let x = 0; x < code.size; x++) {
      if (!code.isDark(x, y)) continue;
      if (code.dots && !code.isCorner(x, y)) {
        context.moveTo((x + 0.95) * unit, (y + 0.5) * unit);
        context.arc((x + 0.5) * unit, (y + 0.5) * unit, 0.45 * unit, 0, Math.PI * 2);
      } else context.rect(edge(x), edge(y), edge(x + 1) - edge(x), edge(y + 1) - edge(y));
    }
  context.fill();
  if (code.logo) {
    const { image, x, y, width, height } = place(code.logo);
    context.drawImage(image, x * unit, y * unit, width * unit, height * unit);
  }
}

/** Fits the picture into its empty squares, with half a square of room around it. */
function place({ start, span, image }: Logo) {
  const room = span - 1;
  const scale = room / Math.max(image.width, image.height);
  const [width, height] = [image.width * scale, image.height * scale];
  return { image, width, height, x: start + (span - width) / 2, y: start + (span - height) / 2 };
}

async function toSvg(code: Code, pixels: number, logoFile?: EngineFile): Promise<string> {
  const squares: string[] = [];
  const dots: string[] = [];
  for (let y = 0; y < code.size; y++)
    for (let x = 0; x < code.size; x++) {
      if (!code.isDark(x, y)) continue;
      if (code.dots && !code.isCorner(x, y)) dots.push(`M${x + 0.05} ${y + 0.5}a.45.45 0 1 0 .9 0a.45.45 0 1 0-.9 0`);
      else {
        // Squares in a row become one shape, so the file stays small.
        const from = x;
        while (code.isDark(x + 1, y) && !(code.dots && !code.isCorner(x + 1, y))) x++;
        squares.push(`M${from} ${y}h${x + 1 - from}v1h${from - x - 1}z`);
      }
    }
  let picture = "";
  if (code.logo && logoFile) {
    const { x, y, width, height } = place(code.logo);
    // The picture is drawn again at a sensible size, so a large photo does not end up inside.
    const scale = Math.min(1, 512 / Math.max(code.logo.image.width, code.logo.image.height));
    const [canvas, context] = makeCanvas(
      Math.max(1, Math.round(code.logo.image.width * scale)),
      Math.max(1, Math.round(code.logo.image.height * scale)),
      logoFile.name,
    );
    context.imageSmoothingQuality = "high";
    context.drawImage(code.logo.image, 0, 0, canvas.width, canvas.height);
    const png = new Uint8Array(await (await encodeImage(canvas, "png", 100)).arrayBuffer());
    picture = `<image x="${x}" y="${y}" width="${width}" height="${height}" href="data:image/png;base64,${encodeBase64(png)}"/>`;
  }
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${pixels}" height="${pixels}" viewBox="0 0 ${code.size} ${code.size}"><path fill="${code.light}" d="M0 0h${code.size}v${code.size}H0z"/><path fill="${code.dark}" d="${squares.join("")}${dots.join("")}"${code.dots ? "" : ' shape-rendering="crispEdges"'}/>${picture}</svg>`;
}

/** Reads the finished code the way a phone does. */
function scans(code: Code, content: string): boolean {
  const pixels = code.size * TEST_SCALE;
  let data: Uint8ClampedArray;
  if (typeof OffscreenCanvas === "function") {
    const [, context] = makeCanvas(pixels, pixels, "The code");
    drawCode(code, context, pixels);
    data = context.getImageData(0, 0, pixels, pixels).data;
  } else {
    const colors = [code.light, code.dark].map((hex) => fromHex(hex).rgb.map((n) => n * 255));
    data = new Uint8ClampedArray(pixels * pixels * 4).fill(255);
    for (let y = 0; y < pixels; y++)
      for (let x = 0; x < pixels; x++)
        data.set(colors[Number(code.isDark(Math.floor(x / TEST_SCALE), Math.floor(y / TEST_SCALE)))], (y * pixels + x) * 4);
  }
  const found = jsQR(data, pixels, pixels);
  return found?.data === content || (found !== null && new TextDecoder().decode(new Uint8Array(found.binaryData)) === content);
}

export const run: RunTool = async (inputs, options, { signal }) => {
  const content = contentFor(inputs, options);
  const logoFile = isEngineFile(inputs.logo) ? inputs.logo : undefined;
  const image = logoFile && (await openImage(logoFile));
  signal.throwIfAborted();
  const margin = Number(options.margin);
  let result: ReturnType<typeof encode>;
  try {
    result = encode(content, { ecc: image ? "H" : (String(options.repair) as "L" | "M" | "Q" | "H"), border: 0, boostEcc: true });
  } catch (error) {
    throw new ToolError("too_large", `${content.length.toLocaleString("en")} characters do not fit into a QR code.`, {
      fix: "Use a shorter text, or put it online and make a code for the link.",
      details: error instanceof Error ? error.message : undefined,
    });
  }
  const { size: inner, data, version } = result;
  let logo: Logo | undefined;
  if (image) {
    // The empty part has the same number of squares on each side of it.
    const wanted = Math.max(5, Math.round(inner * LOGO));
    const span = wanted % 2 === inner % 2 ? wanted : wanted + 1;
    logo = { image, span, start: margin + (inner - span) / 2 };
  }
  const covered = (n: number) => logo && n >= logo.start && n < logo.start + logo.span;
  const code: Code = {
    size: inner + margin * 2,
    isDark: (x, y) => Boolean(data[y - margin]?.[x - margin]) && !(covered(x) && covered(y)),
    isCorner: (x, y) => {
      const [left, top] = [x - margin < 7, y - margin < 7];
      return (left && top) || (left && y - margin >= inner - 7) || (top && x - margin >= inner - 7);
    },
    dots: options.shape === "dots",
    dark: String(options.color),
    light: String(options.background),
    logo,
  };

  const [dark, light] = [fromHex(code.dark).rgb, fromHex(code.light).rgb];
  const ratio = contrast(dark, light);
  const check =
    ratio < 3
      ? "Too little contrast to scan well"
      : !scans(code, content)
        ? "The test scan failed. Try a larger edge, no picture or other colors"
        : contrast(dark, [1, 1, 1]) < contrast(light, [1, 1, 1])
          ? "Scans, but some phones cannot read light on dark"
          : "Test scan passed";

  const pixels = Number(options.size);
  let blob: Blob;
  if (options.format === "png") {
    if (typeof OffscreenCanvas !== "function")
      throw new ToolError("browser_unsupported", "This browser cannot draw a PNG in the background.", { fix: "Save it as SVG." });
    const [canvas, context] = makeCanvas(pixels, pixels, "The code");
    drawCode(code, context, pixels);
    blob = await encodeImage(canvas, "png", 100);
  } else blob = new Blob([await toSvg(code, pixels, logoFile)], { type: "image/svg+xml" });
  image?.close();
  return {
    kind: "file",
    file: { name: `qr-code.${options.format}`, blob, type: blob.type },
    facts: [check, `Version ${version}, ${inner} × ${inner} squares`],
  };
};

/** What a PDF page holds, with places: runs of text with their style, and pictures. */
import { ToolError, type EngineFile } from "./contract";
import { pdfjs, readPdf } from "./pdfjs";
import { dataUrl } from "./ooxml";
import { encodePng } from "./png";

/** Places are in points from the top left corner of the page as it is shown. */
export interface Run {
  text: string;
  x: number;
  /** The baseline. */
  y: number;
  width: number;
  size: number;
  bold: boolean;
  italic: boolean;
}
export interface Picture {
  x: number;
  y: number;
  width: number;
  height: number;
  /** A PNG data address. */
  src: string;
}
export interface PageContent {
  width: number;
  height: number;
  runs: Run[];
  pictures: Picture[];
}

type Matrix = number[];
interface RawImage {
  width: number;
  height: number;
  kind?: number;
  data?: Uint8Array | Uint8ClampedArray;
}

const MOST_PIXELS = 3_000_000;

/** PNG of a picture as PDF.js hands it over: 1-bit gray (1), RGB (2) or RGBA (3). */
function pngOf({ width, height, kind, data }: RawImage): string | null {
  if (!data || !width || !height) return null;
  const channels = kind === 3 ? 4 : kind === 2 ? 3 : 1;
  // Very large scans are thinned out, so that the result stays a sensible size.
  const step = Math.max(1, Math.ceil(Math.sqrt((width * height) / MOST_PIXELS)));
  const [w, h] = [Math.floor(width / step), Math.floor(height / step)];
  if (!w || !h) return null;
  const out = new Uint8Array(w * h * channels);
  const stride = Math.ceil(width / 8);
  for (let y = 0; y < h; y++)
    for (let x = 0; x < w; x++) {
      const at = (y * w + x) * channels;
      if (kind === 1) out[at] = (data[y * step * stride + ((x * step) >> 3)] >> (7 - ((x * step) & 7))) & 1 ? 255 : 0;
      else {
        const from = (y * step * width + x * step) * channels;
        for (let c = 0; c < channels; c++) out[at + c] = data[from + c];
      }
    }
  return dataUrl(encodePng(out, w, h, channels), "image/png");
}

/**
 * Pages are read one at a time and each is cleaned up once read, and pictures stop at a memory budget below, so
 * the length of a book costs little more than its text. This is only a stop for a file that is not a book.
 */
export const MOST_PAGES = 5000;

export interface ReadOptions {
  password: string;
  fix: string;
  pictures: boolean;
  signal: AbortSignal;
  progress: (fraction: number, label?: string) => void;
  most?: number;
}

export async function readContent(file: EngineFile, { password, fix, pictures, signal, progress, most = MOST_PAGES }: ReadOptions) {
  const { task, pdf } = await readPdf(file, password, fix, { details: true });
  const pages: PageContent[] = [];
  let pictureBytes = 0;
  let skipped = 0;
  try {
    if (pdf.numPages > most) throw new ToolError("too_large", `${file.name} has over ${most} pages.`, { fix: "Split it first with Split PDF, or convert it in parts." });
    for (let number = 1; number <= pdf.numPages; number++) {
      signal.throwIfAborted();
      progress((number - 1) / pdf.numPages, `Page ${number}`);
      const page = await pdf.getPage(number);
      const viewport = page.getViewport({ scale: 1 });
      // The list of drawing commands also loads the fonts, which say what is bold.
      const list = await page.getOperatorList();
      const fonts = new Map<string, string>();
      const nameOf = (id: string) => {
        if (!fonts.has(id)) {
          const font = page.commonObjs.has(id) ? (page.commonObjs.get(id) as { name?: string; bold?: boolean; italic?: boolean }) : {};
          fonts.set(id, `${font.name ?? ""}${font.bold ? " bold" : ""}${font.italic ? " italic" : ""}`);
        }
        return fonts.get(id)!;
      };
      const runs: Run[] = [];
      for (const item of (await page.getTextContent()).items) {
        if (!("str" in item) || !item.str.trim()) continue;
        const [a, b, c, d, x, y] = pdfjs.Util.transform(viewport.transform, item.transform);
        // Text turned on its side, such as a stamp up a margin, has no place in running text.
        if (Math.abs(b) > Math.abs(a)) continue;
        const font = nameOf(item.fontName);
        runs.push({
          text: item.str,
          x,
          y,
          width: item.width,
          size: Math.hypot(c, d),
          bold: /bold|black|heavy|semibd/i.test(font),
          italic: /italic|oblique/i.test(font),
        });
      }

      const found: Picture[] = [];
      if (pictures) {
        const stack: Matrix[] = [];
        let now: Matrix = viewport.transform;
        for (let i = 0; i < list.fnArray.length; i++) {
          const op = list.fnArray[i];
          const args = list.argsArray[i];
          if (op === pdfjs.OPS.save) stack.push(now);
          else if (op === pdfjs.OPS.restore) now = stack.pop() ?? now;
          else if (op === pdfjs.OPS.transform) now = pdfjs.Util.transform(now, args);
          else if (op === pdfjs.OPS.paintFormXObjectBegin) {
            stack.push(now);
            if (args?.[0]) now = pdfjs.Util.transform(now, args[0]);
          } else if (op === pdfjs.OPS.paintFormXObjectEnd) now = stack.pop() ?? now;
          else if (op === pdfjs.OPS.paintImageXObject || op === pdfjs.OPS.paintInlineImageXObject) {
            // A picture fills the unit square under the current matrix.
            const xs = [now[4], now[4] + now[0], now[4] + now[2], now[4] + now[0] + now[2]];
            const ys = [now[5], now[5] + now[1], now[5] + now[3], now[5] + now[1] + now[3]];
            const box = { x: Math.min(...xs), y: Math.min(...ys), width: Math.max(...xs) - Math.min(...xs), height: Math.max(...ys) - Math.min(...ys) };
            // Hairlines and dots are decoration.
            if (box.width < 8 || box.height < 8) continue;
            let image = args[0] as RawImage | string;
            if (typeof image === "string") {
              const id = image;
              const store = id.startsWith("g_") ? page.commonObjs : page.objs;
              image = await new Promise<RawImage>((resolve) => store.get(id, resolve));
            }
            const src = image && pictureBytes < 30 * 1024 ** 2 ? pngOf(image) : null;
            if (!src) {
              skipped++;
              continue;
            }
            pictureBytes += src.length * 0.75;
            found.push({ ...box, src });
          }
        }
      }
      pages.push({ width: viewport.width, height: viewport.height, runs, pictures: found });
      page.cleanup();
    }
  } finally {
    await task.destroy();
  }
  return { pages, skipped };
}

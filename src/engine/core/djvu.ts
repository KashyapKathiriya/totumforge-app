/**
 * DjVu pages, read with djvu-rs (MIT; a Rust decoder built to WebAssembly, so there is no GPL code in it).
 * The file never leaves the device. Pages are drawn one at a time, so a book of hundreds costs one page of memory.
 */
import { ToolError, type EngineFile } from "./contract";
import type { WasmDocument } from "djvu-rs";

/** What this file uses of the decoder. Its `default` starts the engine, after which the classes work. */
type Module = Pick<typeof import("djvu-rs"), "WasmDocument"> & { default: (input?: BufferSource) => Promise<unknown> };

/**
 * The app serves the decoder itself, copied from the package into /vendor/djvu when it is built. It is loaded from
 * there when a book is opened, so that it is neither bundled into the pages nor loaded from another site.
 * Only the build that needs SIMD is served, which every browser of the last few years has; the plain one would
 * add three quarters of a megabyte to every copy of the app for the sake of very old browsers.
 */
let load = async (): Promise<Module> => {
  const address = "/vendor/djvu/simd128/djvu_rs.js";
  const decoder = (await import(/* webpackIgnore: true */ /* turbopackIgnore: true */ /* @vite-ignore */ address)) as Module;
  try {
    await decoder.default();
  } catch (error) {
    throw new ToolError("browser_unsupported", "This browser is too old to read DjVu books.", { fix: "Update the browser, or open the file in one that is up to date.", details: String(error) });
  }
  return decoder;
};
/** For tests outside a browser, which read the engine from disk. */
export const setDjvuEngine = (find: () => Promise<Module>) => {
  load = find;
  ready = undefined;
};

let ready: Promise<Module> | undefined;
function engine(): Promise<Module> {
  ready ??= load().catch((error) => {
    ready = undefined;
    throw error instanceof ToolError ? error : new ToolError("asset_unavailable", "The DjVu reader could not be loaded.", { fix: "Reload the page and try again.", details: String(error) });
  });
  return ready;
}

const MAGIC = [0x41, 0x54, 0x26, 0x54, 0x46, 0x4f, 0x52, 0x4d]; // "AT&TFORM"

export interface DjvuPage {
  index: number;
  /** In pixels at the dpi asked for. */
  width: number;
  height: number;
  /** The resolution the page was scanned at. */
  dpi: number;
}

export interface DjvuBook {
  pages: number;
  /** Size and scan resolution of one page, without drawing it. */
  info(index: number, dpi?: number): DjvuPage;
  /** RGBA pixels of one page. A dpi of 0 draws it as scanned. */
  render(index: number, dpi?: number): { width: number; height: number; pixels: Uint8ClampedArray<ArrayBuffer> };
  /** The text layer of one page, if the file has one. */
  text(index: number): string | undefined;
  close(): void;
}

export async function openDjvu(file: EngineFile): Promise<DjvuBook> {
  const bytes = new Uint8Array(await file.blob.arrayBuffer());
  if (bytes.length < 16 || MAGIC.some((byte, at) => bytes[at] !== byte))
    throw new ToolError("invalid_input", `${file.name} is not a DjVu file.`, { fix: "Add a file saved as DjVu." });
  const { WasmDocument: Decoder } = await engine();
  let doc: WasmDocument;
  try {
    doc = Decoder.from_bytes(bytes);
  } catch (error) {
    throw new ToolError("invalid_input", `${file.name} could not be read as DjVu.`, { fix: "The file may be damaged. Try downloading it again.", details: String(error) });
  }
  const onPage = <T>(index: number, task: (page: ReturnType<typeof doc.page>) => T): T => {
    const page = doc.page(index);
    try {
      return task(page);
    } finally {
      page.free();
    }
  };
  const dpiOf = (page: ReturnType<typeof doc.page>, dpi: number) => dpi || page.dpi();
  return {
    pages: doc.page_count(),
    info: (index, dpi = 0) =>
      onPage(index, (page) => {
        const at = dpiOf(page, dpi);
        return { index, width: page.width_at(at), height: page.height_at(at), dpi: page.dpi() };
      }),
    render: (index, dpi = 0) =>
      onPage(index, (page) => {
        const at = dpiOf(page, dpi);
        const pixels = page.render(at);
        return { width: page.width_at(at), height: page.height_at(at), pixels: pixels as Uint8ClampedArray<ArrayBuffer> };
      }),
    text: (index) => onPage(index, (page) => page.text() ?? undefined),
    close: () => doc.free(),
  };
}

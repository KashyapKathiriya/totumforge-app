/**
 * Carries out a route: read into a hub, cross the bridge if the hubs differ, write.
 * Each hub's code loads only when a route needs it.
 */
import { zipSync } from "fflate";
import { ToolError, type EngineFile, type FileOutput, type OptionValues, type RunContext } from "../core/contract";
import { baseName, formatBytes, safeName, sniffFile } from "../core/files";
import { PAPER } from "../core/pdf-tools";
import { count } from "../core/text";
import { packFiles } from "../core/zip";
import { FORMATS, formatOfName, getFormat, type Format } from "./formats";
import { routeBetween, type Route } from "./graph";
import type { Hubs, Settings, Sheet } from "./hubs";

type Parts = { suffix?: string; body: BlobPart }[];

async function load(file: EngineFile, { from, read }: Route, settings: Settings): Promise<Hubs[keyof Hubs]> {
  if (read === "image") return (await import("./io/image")).read(file, from.id, settings);
  if (read === "document") return (await import("./io/document")).read(file, from.id, settings);
  if (read === "table") return (await import("./io/table")).read(file, from.id);
  if (read === "data") return (await import("./io/data")).read(file, from.id, settings);
  if (read === "cues") return (await import("./io/cues")).read(file, from.id);
  if (read === "geo") return (await import("./io/geo")).read(file, from.id);
  return (await import("./io/archive")).read(file, settings);
}

async function cross(content: Hubs[keyof Hubs], { read, write, from, to }: Route, file: EngineFile, settings: Settings): Promise<Hubs[keyof Hubs]> {
  if (read === write) return content;
  const bridges = await import("./bridges");
  return bridges.cross(content, read, write, { file, from, to, settings });
}

async function save(content: Hubs[keyof Hubs], { write, to }: Route, title: string, settings: Settings): Promise<Parts> {
  if (write === "image") {
    const pictures = content as Hubs["image"];
    const io = await import("./io/image");
    if (to.id === "pdf") return [{ body: await io.writePdf(pictures, settings) }];
    if (to.id === "cbz") {
      const pages: Record<string, Uint8Array> = {};
      for (const [i, picture] of pictures.entries()) {
        settings.signal.throwIfAborted();
        pages[`${String(i + 1).padStart(4, "0")}.jpg`] = new Uint8Array(await new Blob([await io.write(picture, "jpg", settings)]).arrayBuffer());
        picture.canvas.width = picture.canvas.height = 0;
      }
      return [{ body: zipSync(pages, { level: 0 }) as Uint8Array<ArrayBuffer> }];
    }
    const parts: Parts = [];
    for (const picture of pictures) {
      settings.signal.throwIfAborted();
      parts.push({ suffix: pictures.length > 1 ? picture.name : undefined, body: await io.write(picture, to.id, settings) });
      // Each page is let go once saved.
      picture.canvas.width = picture.canvas.height = 0;
    }
    return parts;
  }
  if (write === "document") return [{ body: await (await import("./io/document")).write(content as Hubs["document"], to.id, title, settings) }];
  if (write === "table") return (await import("./io/table")).write(content as Sheet[], to.id, title, settings).map(({ sheet, body }) => ({ suffix: sheet && `${title} ${sheet}`, body }));
  if (write === "data") return [{ body: (await import("./io/data")).write(content as Hubs["data"], to.id, settings) }];
  if (write === "cues") return [{ body: (await import("./io/cues")).write(content as Hubs["cues"], to.id) }];
  if (write === "geo") return [{ body: (await import("./io/geo")).write(content as Hubs["geo"], to.id) }];
  return [{ body: (await import("./io/archive")).write(content as Hubs["archive"], to.id) }];
}

const ARTICLE = (format: Format) => `${/^[AEFHILMNORSX]/.test(format.name) && !/^(Excel|Word)/.test(format.name) ? "an" : "a"} ${format.name}`;

/** Refuses a file that is plainly something other than what the route reads. */
async function check(file: EngineFile, from: Format) {
  if (!file.blob.size) throw new ToolError("invalid_input", `${file.name} is empty.`, { fix: `Add ${ARTICLE(from)} file.` });
  const found = await sniffFile(file.blob);
  const wrong = () => new ToolError("unsupported_format", `${file.name} is not ${ARTICLE(from)} file.`, { fix: `Add a .${from.extensions[0]} file, or use Convert anything.` });
  // Old Office files share the names people use for the new ones.
  if (/\.(doc|xls|ppt)$/i.test(file.name)) throw new ToolError("unsupported_format", `${file.name} is in the old Office format.`, { fix: "Open it and save it as .docx, .xlsx or .pptx." });
  // ICO and TAR are not among the types told from the first bytes, so their readers check them.
  if (from.accept.includes("application/octet-stream")) return;
  // An SVG, or an XML file, is text too.
  const text = found === "text/plain" || found === "image/svg+xml";
  if (from.accept.includes("text/plain") ? !text : !from.accept.includes(found)) throw wrong();
}

export async function convert(file: EngineFile, to: string, options: OptionValues, context: RunContext, fromId?: string): Promise<FileOutput> {
  const from = fromId ? getFormat(fromId) : await formatOfFile(file);
  if (!from) throw new ToolError("unsupported_format", `The kind of file ${file.name} is could not be told.`, { fix: "Give it the usual ending, such as .docx or .png." });
  const route = routeBetween(from.id, to);
  if (!route) throw new ToolError("unsupported_format", `${from.name} cannot be turned into ${getFormat(to)?.name ?? to}.`, { fix: "Choose one of the formats offered for this file." });
  await check(file, from);
  const settings: Settings = {
    quality: Number(options.quality ?? 85),
    background: String(options.background ?? "#ffffff"),
    password: String(options.password ?? ""),
    dpi: Number(options.dpi ?? 150),
    paper: PAPER[String(options.paper ?? "a4")] ?? PAPER.a4,
    header: true,
    signal: context.signal,
    progress: context.progress,
    notes: new Set(),
  };
  const title = safeName(baseName(file.name.replace(/\.tar\.gz$/i, ".tgz")));
  context.progress(0.1, "Reading");
  // A DjVu book is drawn and saved page by page, so it never sits in memory whole.
  if (from.id === "djvu" && route.read === "image") return finish(await (await import("./io/djvu")).convertDjvu(file, to, settings), route, title, settings);
  const content = await load(file, route, settings);
  context.signal.throwIfAborted();
  context.progress(0.6, "Writing");
  const crossed = await cross(content, route, file, settings);
  return finish(await save(crossed, route, title, settings), route, title, settings);
}

async function finish(parts: Parts, route: Route, title: string, settings: Settings) {
  settings.signal.throwIfAborted();
  const extension = route.to.extensions[0];
  const files = parts.map(({ suffix, body }) => {
    const blob = new Blob([body], { type: route.to.mime });
    return { name: `${safeName(suffix ?? title)}.${extension}`, blob, type: route.to.mime };
  });
  const size = files.reduce((sum, one) => sum + one.blob.size, 0);
  return packFiles(files, `${title} ${extension}`, [`${route.from.name} to ${route.to.name}`, ...(files.length > 1 ? [count(files.length, "file")] : []), formatBytes(size), ...settings.notes]);
}

/** By its name first, because many formats are plain text or ZIP inside. */
export async function formatOfFile(file: EngineFile): Promise<Format | undefined> {
  const named = formatOfName(file.name);
  if (named?.read) return named;
  const found = await sniffFile(file.blob);
  return FORMATS.find((one) => one.read && one.accept.length === 1 && one.accept[0] === found && !["text/plain", "application/zip", "application/octet-stream"].includes(found)) ?? (found === "text/plain" ? getFormat("text") : undefined);
}

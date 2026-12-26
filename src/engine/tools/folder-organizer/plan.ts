import { safePath, uniqueNames } from "../../core/safe-path";

const KINDS: Record<string, string> = {
  Pictures: "jpg jpeg png gif webp avif heic bmp tif tiff svg raw cr2 nef arw dng psd",
  Documents: "pdf doc docx odt rtf txt md pages epub",
  Spreadsheets: "xls xlsx ods csv tsv numbers",
  Presentations: "ppt pptx odp key",
  Audio: "mp3 wav flac aac ogg m4a opus wma",
  Video: "mp4 mov mkv avi webm wmv m4v",
  Archives: "zip rar 7z tar gz tgz bz2 xz zst",
  Code: "js ts jsx tsx py rb go rs java c h cpp cs php sh html css json xml yaml yml toml sql",
  Installers: "exe msi dmg pkg deb rpm apk appimage",
  Fonts: "ttf otf woff woff2",
};
const KIND_OF = new Map(Object.entries(KINDS).flatMap(([kind, list]) => list.split(" ").map((ext) => [ext, kind] as const)));

export interface Move {
  from: string;
  to: string;
}

/** Where each file would go. Nothing is changed. */
export function plan(files: { path: string; modified?: number }[], by: string, keep: boolean): Move[] {
  const unique = uniqueNames();
  return files.map(({ path, modified }) => {
    const parts = path.split("/");
    const name = parts.pop()!;
    const extension = /[^.]\.([^.]+)$/.exec(name)?.[1].toLowerCase() ?? "";
    // The month and year are the ones on this device's clock, not in UTC.
    const date = modified ? new Date(modified) : null;
    const year = date && !Number.isNaN(date.getTime()) ? String(date.getFullYear()) : "";
    const month = year ? `${year}-${String(date!.getMonth() + 1).padStart(2, "0")}` : "";
    const kind = KIND_OF.get(extension) ?? "Other";
    const folder =
      by === "extension"
        ? extension || "no extension"
        : by === "month"
          ? month || "no date"
          : by === "year"
            ? year || "no date"
            : by === "type-month"
              ? `${kind}/${month || "no date"}`
              : kind;
    const to = safePath([folder, ...(keep ? parts : []), name].join("/")) || "file";
    return { from: path, to: unique(to) };
  });
}

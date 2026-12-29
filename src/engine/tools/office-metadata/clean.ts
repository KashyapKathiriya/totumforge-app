import type { OfficeFile } from "../../core/office-zip";

/** Removes parts, with the lines that point at them and name their type. */
function drop(office: OfficeFile, pattern: RegExp) {
  const gone = [...office.parts.keys()].filter((path) => pattern.test(path));
  if (!gone.length) return 0;
  for (const path of gone) office.parts.delete(path);
  const names = new Set(gone.map((path) => path.split("/").pop()!));
  for (const path of [...office.parts.keys()]) {
    if (path === "[Content_Types].xml")
      office.write(path, office.read(path).replace(/<Override\b[^>]*PartName="\/([^"]+)"[^>]*\/>/g, (tag, part: string) => (gone.includes(part) ? "" : tag)));
    else if (path.endsWith(".rels"))
      office.write(
        path,
        office.read(path).replace(/<Relationship\b[^>]*\/>/g, (tag) => {
          const target = /Target="([^"]*)"/.exec(tag)?.[1] ?? "";
          return !/TargetMode="External"/.test(tag) && names.has(target.split("/").pop()!) ? "" : tag;
        }),
      );
  }
  return gone.length;
}

const edit = (office: OfficeFile, pattern: RegExp, change: (xml: string) => string) => {
  for (const path of [...office.parts.keys()]) {
    if (!pattern.test(path)) continue;
    const before = office.read(path);
    const after = change(before);
    if (after !== before) office.write(path, after);
  }
};

const EMPTY_CORE =
  '<?xml version="1.0" encoding="UTF-8" standalone="yes"?><cp:coreProperties xmlns:cp="http://schemas.openxmlformats.org/package/2006/metadata/core-properties" xmlns:dc="http://purl.org/dc/elements/1.1/" xmlns:dcterms="http://purl.org/dc/terms/"/>';

/** Returns what was removed, in words. */
export function clean(office: OfficeFile, comments: boolean, changes: boolean): string[] {
  const removed: string[] = [];
  if (office.parts.has("docProps/core.xml")) {
    office.write("docProps/core.xml", EMPTY_CORE);
    removed.push("Properties");
  }
  if (office.kind === "opendocument") {
    if (office.parts.has("meta.xml")) {
      edit(office, /^meta\.xml$/, (xml) => xml.replace(/<office:meta>[\s\S]*<\/office:meta>/, "<office:meta/>"));
      removed.push("Properties");
    }
  } else {
    // Custom properties and the preview picture can name people and projects.
    drop(office, /^docProps\/(custom\.xml|thumbnail\.\w+)$/);
    edit(office, /^docProps\/app\.xml$/, (xml) => xml.replace(/<(Company|Manager|Template|HyperlinkBase)>[\s\S]*?<\/\1>/g, ""));
  }

  if (comments) {
    let found = drop(office, /^(word\/(comments\w*|people)\.xml|xl\/(comments\d*\.xml|threadedComments\/.+|persons\/.+)|ppt\/(comments\/.+|commentAuthors\.xml|authors\.xml))$/);
    edit(office, /^word\/(document|header\d*|footer\d*|footnotes|endnotes)\.xml$/, (xml) =>
      xml
        .replace(/<w:(commentRangeStart|commentRangeEnd|commentReference)\b[^>]*\/>/g, "")
        .replace(/<w:r>(?:<w:rPr>(?:(?!<\/w:rPr>)[\s\S])*<\/w:rPr>)?<\/w:r>/g, ""),
    );
    edit(office, /^(content|styles)\.xml$/, (xml) =>
      xml.replace(/<office:annotation(-end)?\b(?:[^>]*\/>|[^>]*>[\s\S]*?<\/office:annotation>)/g, () => (found++, "")),
    );
    if (found) removed.push("Comments");
  }

  if (office.kind === "word") {
    let tracked = 0;
    edit(office, /^word\/(document|header\d*|footer\d*|footnotes|endnotes|styles|numbering)\.xml$/, (xml) => {
      let out = xml.replace(/\s+w:rsid\w*="[^"]*"/g, "");
      if (!changes) return out.replace(/\s+w:author="[^"]*"/g, ' w:author="Author"').replace(/\s+w:date="[^"]*"/g, "");
      out = out
        // Old formatting that was kept to show what changed.
        .replace(/<w:(\w+Change)\b(?:[^>]*\/>|[^>]*>[\s\S]*?<\/w:\1>)/g, () => (tracked++, ""))
        // A mark on a paragraph or row, then the deleted words themselves.
        .replace(/<w:(del|ins|moveFrom|moveTo)\b[^>]*\/>/g, () => (tracked++, ""))
        .replace(/<w:(del|moveFrom)\b[^>]*>[\s\S]*?<\/w:\1>/g, () => (tracked++, ""))
        .replace(/<\/?w:(ins|moveTo)\b[^>]*>/g, () => (tracked++, ""))
        .replace(/<w:move(From|To)Range(Start|End)\b[^>]*\/>/g, "");
      return out;
    });
    edit(office, /^word\/settings\.xml$/, (xml) => xml.replace(/<w:rsids>[\s\S]*?<\/w:rsids>|<w:(trackRevisions|attachedTemplate)\b[^>]*\/>/g, ""));
    if (tracked) removed.push("Tracked changes");
  }
  return [...new Set(removed)];
}

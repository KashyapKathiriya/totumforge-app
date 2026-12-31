/** Blocks as an OpenDocument text file or an EPUB book. */
import { strToU8, zipSync, type Zippable } from "fflate";
import { ToolError } from "./contract";
import { blocksToHtml, plainText, type Block, type Span } from "./html-blocks";
import { XML_HEAD, xmlText } from "./xml-text";

const NS =
  'xmlns:office="urn:oasis:names:tc:opendocument:xmlns:office:1.0" xmlns:style="urn:oasis:names:tc:opendocument:xmlns:style:1.0" xmlns:text="urn:oasis:names:tc:opendocument:xmlns:text:1.0" xmlns:table="urn:oasis:names:tc:opendocument:xmlns:table:1.0" xmlns:fo="urn:oasis:names:tc:opendocument:xmlns:xsl-fo-compatible:1.0" xmlns:draw="urn:oasis:names:tc:opendocument:xmlns:drawing:1.0" xmlns:svg="urn:oasis:names:tc:opendocument:xmlns:svg-compatible:1.0" xmlns:xlink="http://www.w3.org/1999/xlink" office:version="1.2"';
const ODT = "application/vnd.oasis.opendocument.text";

const dataPicture = (src: string) => {
  const match = /^data:image\/(png|jpe?g|gif);base64,(.*)$/is.exec(src);
  if (!match) return null;
  const extension = match[1].toLowerCase().replace("jpg", "jpeg");
  return { extension, bytes: Uint8Array.from(atob(match[2].replace(/\s/g, "")), (c) => c.charCodeAt(0)) };
};

export function writeOdt(blocks: Block[]): Uint8Array<ArrayBuffer> {
  const media: Zippable = {};
  const manifest: string[] = [];
  let pictures = 0;
  const span = ({ text, b, i, href }: Span) => {
    if (text === "\n") return "<text:line-break/>";
    let out = xmlText(text).replace(/ {2,}/g, (spaces) => ` <text:s text:c="${spaces.length - 1}"/>`);
    if (b || i) out = `<text:span text:style-name="${b && i ? "BI" : b ? "B" : "I"}">${out}</text:span>`;
    if (href && /^(https?:|mailto:)/i.test(href)) out = `<text:a xlink:type="simple" xlink:href="${xmlText(href)}">${out}</text:a>`;
    return out;
  };
  const spans = (list: Span[]) => list.map(span).join("");
  const out: string[] = [];
  let depth = 0;
  const lists = (to: number) => {
    for (; depth > to; depth--) out.push("</text:list-item></text:list>");
  };
  for (const block of blocks) {
    if (block.type === "item") {
      lists(block.depth + 1);
      if (depth === block.depth + 1) out.push("</text:list-item><text:list-item>");
      for (; depth < block.depth + 1; depth++) out.push(`<text:list text:style-name="${/\d/.test(block.marker) ? "N" : "U"}"><text:list-item>`);
      out.push(`<text:p>${spans(block.spans)}</text:p>`);
      continue;
    }
    lists(0);
    if (block.type === "heading") out.push(`<text:h text:style-name="H${Math.min(3, block.level)}" text:outline-level="${block.level}">${spans(block.spans)}</text:h>`);
    else if (block.type === "paragraph") out.push(`<text:p>${spans(block.spans)}</text:p>`);
    else if (block.type === "code") out.push(...block.text.split("\n").map((line) => `<text:p text:style-name="Code">${span({ text: line })}</text:p>`));
    else if (block.type === "page") out.push('<text:p text:style-name="Break"/>');
    else if (block.type === "table") {
      const columns = Math.max(1, ...block.rows.map((row) => row.length));
      out.push(
        `<table:table><table:table-column table:number-columns-repeated="${columns}"/>${block.rows
          .map(
            (row) =>
              `<table:table-row>${[...Array(columns).keys()].map((c) => `<table:table-cell table:style-name="Cell"><text:p>${spans(row[c] ?? [])}</text:p></table:table-cell>`).join("")}</table:table-row>`,
          )
          .join("")}</table:table>`,
      );
    } else if (block.type === "image") {
      const picture = dataPicture(block.src);
      if (!picture) continue;
      const path = `Pictures/${++pictures}.${picture.extension}`;
      media[path] = [picture.bytes, { level: 0 }];
      manifest.push(`<manifest:file-entry manifest:full-path="${path}" manifest:media-type="image/${picture.extension}"/>`);
      const [w, h] = [block.width ?? 320, block.height ?? 240];
      const scale = Math.min(1, 450 / w);
      out.push(
        `<text:p><draw:frame text:anchor-type="as-char" svg:width="${(w * scale).toFixed(1)}pt" svg:height="${(h * scale).toFixed(1)}pt"><draw:image xlink:href="${path}" xlink:type="simple" xlink:show="embed" xlink:actuate="onLoad"/></draw:frame></text:p>`,
      );
    }
  }
  lists(0);
  const text = (name: string, props: string) => `<style:style style:name="${name}" style:family="text"><style:text-properties ${props}/></style:style>`;
  const heading = (n: number, size: number) =>
    `<style:style style:name="H${n}" style:family="paragraph"><style:paragraph-properties fo:margin-top="12pt" fo:margin-bottom="6pt"/><style:text-properties fo:font-size="${size}pt" fo:font-weight="bold"/></style:style>`;
  const list = (name: string, kind: string) =>
    `<text:list-style style:name="${name}">${[1, 2, 3, 4, 5]
      .map(
        (n) =>
          `<text:list-level-style-${kind} text:level="${n}" ${kind === "bullet" ? 'text:bullet-char="•"' : 'style:num-format="1" style:num-suffix="."'}><style:list-level-properties text:space-before="${n * 18}pt" text:min-label-width="14pt"/></text:list-level-style-${kind}>`,
      )
      .join("")}</text:list-style>`;
  const styles = `<office:automatic-styles>${text("B", 'fo:font-weight="bold"')}${text("I", 'fo:font-style="italic"')}${text("BI", 'fo:font-weight="bold" fo:font-style="italic"')}${heading(1, 18)}${heading(2, 14)}${heading(3, 12)}<style:style style:name="Code" style:family="paragraph"><style:text-properties style:font-name="Courier New" fo:font-size="9pt"/></style:style><style:style style:name="Break" style:family="paragraph"><style:paragraph-properties fo:break-before="page"/></style:style><style:style style:name="Cell" style:family="table-cell"><style:table-cell-properties fo:border="0.5pt solid #bfbfbf" fo:padding="3pt"/></style:style>${list("U", "bullet")}${list("N", "number")}</office:automatic-styles>`;
  const files: Record<string, string> = {
    "content.xml": `<office:document-content ${NS}>${styles}<office:body><office:text>${out.join("")}</office:text></office:body></office:document-content>`,
    "styles.xml": `<office:document-styles ${NS}/>`,
    "META-INF/manifest.xml": `<manifest:manifest xmlns:manifest="urn:oasis:names:tc:opendocument:xmlns:manifest:1.0" manifest:version="1.2"><manifest:file-entry manifest:full-path="/" manifest:media-type="${ODT}"/><manifest:file-entry manifest:full-path="content.xml" manifest:media-type="text/xml"/><manifest:file-entry manifest:full-path="styles.xml" manifest:media-type="text/xml"/>${manifest.join("")}</manifest:manifest>`,
  };
  return zipSync({
    // The type comes first and unpacked, which is how readers recognise the file.
    mimetype: [strToU8(ODT), { level: 0 }],
    ...Object.fromEntries(Object.entries(files).map(([path, xml]) => [path, strToU8(XML_HEAD + xml)])),
    ...media,
  }) as Uint8Array<ArrayBuffer>;
}

export function writeEpub(blocks: Block[], title: string): Uint8Array<ArrayBuffer> {
  // Each first level heading or page break starts a chapter.
  const chapters: Block[][] = [[]];
  for (const block of blocks) {
    const starts = block.type === "page" || (block.type === "heading" && block.level === 1);
    if (starts && chapters.at(-1)!.length) chapters.push([]);
    if (block.type !== "page") chapters.at(-1)!.push(block);
  }
  if (chapters.length > 1 && !chapters.at(-1)!.length) chapters.pop();
  const names = chapters.map((chapter, i) => {
    const heading = chapter.find((block) => block.type === "heading");
    return (heading?.type === "heading" && plainText(heading.spans)) || (i ? `Part ${i + 1}` : title);
  });
  const media: Zippable = {};
  const items: string[] = [];
  let pictures = 0;
  const page = (name: string, body: string) =>
    `<?xml version="1.0" encoding="utf-8"?>\n<html xmlns="http://www.w3.org/1999/xhtml" xmlns:epub="http://www.idpf.org/2007/ops"><head><title>${xmlText(name)}</title></head><body>${body}</body></html>`;
  const files: Record<string, string> = {};
  chapters.forEach((chapter, i) => {
    const kept = chapter.map((block): Block => {
      if (block.type !== "image") return block;
      const picture = dataPicture(block.src);
      if (!picture) return block;
      const path = `pictures/${++pictures}.${picture.extension}`;
      media[`book/${path}`] = [picture.bytes, { level: 0 }];
      items.push(`<item id="p${pictures}" href="${path}" media-type="image/${picture.extension}"/>`);
      return { ...block, src: path };
    });
    // Books are XML, where every tag has to be closed, and only XML's own entities exist.
    const body = xmlSafe(blocksToHtml(kept).replace(/<(br|hr|img)\b([^>]*?)\/?>/g, "<$1$2/>"));
    files[`book/c${i + 1}.xhtml`] = page(names[i], body);
    items.push(`<item id="c${i + 1}" href="c${i + 1}.xhtml" media-type="application/xhtml+xml"/>`);
  });
  files["book/nav.xhtml"] = page(
    "Contents",
    `<nav epub:type="toc"><h1>Contents</h1><ol>${names.map((name, i) => `<li><a href="c${i + 1}.xhtml">${xmlText(name)}</a></li>`).join("")}</ol></nav>`,
  );
  files["book/content.opf"] =
    `${XML_HEAD}<package xmlns="http://www.idpf.org/2007/opf" version="3.0" unique-identifier="id"><metadata xmlns:dc="http://purl.org/dc/elements/1.1/"><dc:identifier id="id">urn:uuid:${crypto.randomUUID()}</dc:identifier><dc:title>${xmlText(title)}</dc:title><dc:language>en</dc:language><meta property="dcterms:modified">${new Date().toISOString().slice(0, 19)}Z</meta></metadata><manifest><item id="nav" href="nav.xhtml" properties="nav" media-type="application/xhtml+xml"/>${items.join("")}</manifest><spine>${chapters.map((_, i) => `<itemref idref="c${i + 1}"/>`).join("")}</spine></package>`;
  files["META-INF/container.xml"] =
    `${XML_HEAD}<container version="1.0" xmlns="urn:oasis:names:tc:opendocument:xmlns:container"><rootfiles><rootfile full-path="book/content.opf" media-type="application/oebps-package+xml"/></rootfiles></container>`;
  return zipSync({
    mimetype: [strToU8("application/epub+zip"), { level: 0 }],
    ...Object.fromEntries(Object.entries(files).map(([path, xml]) => [path, strToU8(xml)])),
    ...media,
  }) as Uint8Array<ArrayBuffer>;
}

export function writeFb2(blocks: Block[], title: string): string {
  const binaries: string[] = [];
  const spans = (list: Span[]) =>
    list
      .map(({ text, b, i, strike, code }) => {
        let out = text === "\n" ? " " : xmlText(text);
        if (code) out = `<code>${out}</code>`;
        if (b) out = `<strong>${out}</strong>`;
        if (i) out = `<emphasis>${out}</emphasis>`;
        if (strike) out = `<strikethrough>${out}</strikethrough>`;
        return out;
      })
      .join("");
  const sections: string[][] = [[]];
  for (const block of blocks) {
    const out = sections.at(-1)!;
    if (block.type === "page" || (block.type === "heading" && block.level === 1)) {
      if (out.length) sections.push([]);
      if (block.type === "heading") sections.at(-1)!.push(`<title><p>${spans(block.spans)}</p></title>`);
    } else if (block.type === "heading") out.push(`<subtitle>${spans(block.spans)}</subtitle>`);
    else if (block.type === "paragraph") out.push(block.quote ? `<cite><p>${spans(block.spans)}</p></cite>` : `<p>${spans(block.spans)}</p>`);
    else if (block.type === "item") out.push(`<p>${xmlText(block.marker)} ${spans(block.spans)}</p>`);
    else if (block.type === "code") out.push(...block.text.split("\n").map((line) => `<p><code>${xmlText(line)}</code></p>`));
    else if (block.type === "table") out.push(`<table>${block.rows.map((row) => `<tr>${row.map((cell) => `<td>${spans(cell)}</td>`).join("")}</tr>`).join("")}</table>`);
    else if (block.type === "image") {
      const match = /^data:(image\/(?:png|jpe?g|gif));base64,(.*)$/is.exec(block.src);
      if (!match) continue;
      const id = `picture${binaries.length + 1}`;
      binaries.push(`<binary id="${id}" content-type="${match[1]!.toLowerCase()}">${match[2]!.replace(/\s/g, "")}</binary>`);
      out.push(`<image l:href="#${id}"/>`);
    } else if (block.type === "rule") out.push("<empty-line/>");
  }
  // A section must hold more than its title.
  const body = sections.map((out) => `<section>${out.join("")}${out.length === 1 && out[0]!.startsWith("<title>") ? "<empty-line/>" : ""}</section>`).join("");
  return xmlSafe(
    `${XML_HEAD}<FictionBook xmlns="http://www.gribuser.ru/xml/fictionbook/2.0" xmlns:l="http://www.w3.org/1999/xlink"><description><title-info><genre>unrecognised</genre><author><nickname>Unknown</nickname></author><book-title>${xmlText(title)}</book-title><lang>en</lang></title-info><document-info><author><nickname>TotumForge</nickname></author><date>${new Date().toISOString().slice(0, 10)}</date><id>${crypto.randomUUID()}</id><version>1.0</version></document-info></description><body>${body}</body>${binaries.join("")}</FictionBook>\n`,
  );
}

/** The pictures of a document, numbered in order, as a comic archive. */
export function writeCbz(blocks: Block[]): Uint8Array<ArrayBuffer> {
  const pages: Zippable = {};
  let count = 0;
  for (const block of blocks) {
    const picture = block.type === "image" ? dataPicture(block.src) : null;
    if (picture) pages[`${String(++count).padStart(4, "0")}.${picture.extension.replace("jpeg", "jpg")}`] = [picture.bytes, { level: 0 }];
  }
  if (!count) throw new ToolError("invalid_input", "There are no pictures to make a comic from.", { fix: "A CBZ is made of pictures. Use a book or PDF that has them." });
  return zipSync(pages) as Uint8Array<ArrayBuffer>;
}

/** Drops the characters XML cannot hold from markup that is already escaped. */
const xmlSafe = (markup: string) => markup.replace(/[^\t\n\r\u0020-\ud7ff\ue000-\ufffd\u{10000}-\u{10ffff}]/gu, "");

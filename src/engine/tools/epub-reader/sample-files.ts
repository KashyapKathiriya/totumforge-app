import { strToU8, zipSync } from "fflate";

/** A two chapter book. */
export async function sampleFiles() {
  const page = (title: string, text: string) =>
    `<?xml version="1.0" encoding="utf-8"?><html xmlns="http://www.w3.org/1999/xhtml"><head><title>${title}</title></head><body><h1>${title}</h1><p>${text}</p></body></html>`;
  const files: Record<string, string> = {
    mimetype: "application/epub+zip",
    "META-INF/container.xml":
      '<?xml version="1.0"?><container><rootfiles><rootfile full-path="book/content.opf" media-type="application/oebps-package+xml"/></rootfiles></container>',
    "book/content.opf":
      '<?xml version="1.0"?><package xmlns="http://www.idpf.org/2007/opf" version="3.0"><metadata xmlns:dc="http://purl.org/dc/elements/1.1/"><dc:title>The Small Workshop</dc:title><dc:creator>A. Quill</dc:creator><dc:language>en</dc:language></metadata><manifest><item id="nav" href="nav.xhtml" properties="nav"/><item id="a" href="one.xhtml"/><item id="b" href="two.xhtml"/></manifest><spine><itemref idref="a"/><itemref idref="b"/></spine></package>',
    "book/nav.xhtml":
      '<html><body><nav><ol><li><a href="one.xhtml">The bench</a></li><li><a href="two.xhtml">The tools</a></li></ol></nav></body></html>',
    "book/one.xhtml": page("The bench", "A bench should be <em>heavy</em> and flat. Build it before anything else."),
    "book/two.xhtml": page("The tools", "Buy few tools, and keep them <strong>sharp</strong>."),
  };
  const zip = zipSync(Object.fromEntries(Object.entries(files).map(([path, text]) => [path, strToU8(text)])), {
    level: 0,
    mtime: new Date(2026, 0, 1),
  });
  return [{ name: "small-workshop.epub", blob: new Blob([zip as Uint8Array<ArrayBuffer>]), type: "application/zip" }];
}

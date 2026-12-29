import type { ToolDeclaration } from "@/bridge";

/**
 * Search engines penalise a site for many near-identical pages. Conversion pages are offered to them a few
 * at a time, starting with the ones people ask for. The rest work the same, and ask not to be listed.
 */
const LISTED = new Set(
  "pdf-to-jpg pdf-to-png word-to-html jpg-to-png png-to-jpg webp-to-jpg webp-to-png heic-to-jpg heic-to-png jpg-to-pdf png-to-pdf word-to-markdown markdown-to-html csv-to-json json-to-csv excel-to-json json-to-excel yaml-to-json json-to-yaml xml-to-json srt-to-vtt vtt-to-srt epub-to-pdf csv-to-vcard vcard-to-csv kml-to-gpx gpx-to-kml zip-to-tgz".split(
    " ",
  ),
);

export const isListed = (tool: ToolDeclaration) => !tool.ref.startsWith("CNV-") || LISTED.has(tool.slug);

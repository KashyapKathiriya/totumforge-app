import type { GuideSummary } from "./types";

/** What a link to a guide needs. Pages in the browser import only this, so the articles add nothing to their script. */
export const GUIDE_LIST: GuideSummary[] = [
  { slug: "format-and-check-json", title: "Format and check JSON", tool: "json-formatter", summary: "Make a one-line response readable, find what breaks it, and compare two versions." },
  { slug: "read-a-jwt", title: "Read a JWT without sending it anywhere", tool: "jwt-decoder", summary: "See what a token claims, when it expires and whether its signature holds, on your own device." },
  { slug: "test-a-regular-expression", title: "Test a regular expression", tool: "regex-tester", summary: "Build a pattern on real text, read its groups and try a replacement before it reaches your code." },
  { slug: "shrink-a-pdf-for-email", title: "Shrink a PDF for email", tool: "pdf-compress", summary: "Get a heavy PDF under an attachment or upload limit while keeping the text sharp." },
  { slug: "merge-and-reorder-pages", title: "Merge PDF files", tool: "pdf-merge", summary: "Join several PDFs in your order, take only some pages and keep the result easy to navigate." },
  { slug: "remove-text-from-a-pdf", title: "Remove text from a PDF for good", tool: "pdf-redact", summary: "A black box on top hides nothing. Redact so the words are really gone, then prove it." },
  { slug: "turn-any-file-into-another", title: "Turn one kind of file into another", tool: "convert-anything", summary: "Documents, sheets, data, pictures, subtitles, maps and archives, converted without an upload." },
  { slug: "remove-location-from-photos", title: "Remove location data from photos", tool: "image-metadata-remover", summary: "Photos can record where and when they were taken. Strip that before you share them." },
  { slug: "pick-an-image-format", title: "Pick the right image format", tool: "image-converter", summary: "WebP, JPEG or PNG: which to use, at what quality, and how to convert." },
  { slug: "make-a-social-picture", title: "Make a picture for a social post", tool: "social-image", summary: "A titled card at the right size for each platform, readable even as a thumbnail." },
  { slug: "check-color-contrast", title: "Check that text is readable", tool: "contrast-checker", summary: "Test two colors against WCAG, read the APCA score and get the nearest color that passes." },
  { slug: "tidy-messy-text", title: "Tidy text pasted from anywhere", tool: "text-cleaner", summary: "Fix stray spaces, blank lines, curly quotes and invisible characters in one pass." },
  { slug: "clean-a-csv-file", title: "Clean a CSV before you import it", tool: "csv-cleaner", summary: "Trim cells, drop duplicates and empty rows, and make every date look the same." },
  { slug: "make-a-strong-password", title: "Make a strong password", tool: "password-generator", summary: "Random passwords made on your device, with a length that actually holds up." },
  { slug: "rename-many-files", title: "Rename many files at once", tool: "bulk-rename", summary: "Number, date and rewrite a whole folder's names, with a list to undo it." },
  { slug: "plan-a-meeting-across-time-zones", title: "Plan a meeting across time zones", tool: "time-zones", summary: "Convert a time for everyone and find the hours when all of them are at work." },
  { slug: "compress-a-video", title: "Make a video small enough to send", tool: "video-compressor", summary: "Aim for a file size or a quality, and choose what to give up first." },
  { slug: "make-an-invoice", title: "Make a clean PDF invoice", tool: "invoice-maker", summary: "Type the items one per line and get a numbered invoice with tax and totals." },
  { slug: "read-text-from-an-image", title: "Copy the text out of a picture", tool: "ocr-extract", summary: "Turn a photo, scan or screenshot into text you can edit, with recognition that runs in your browser." },
  { slug: "draw-a-flowchart", title: "Draw a flowchart", tool: "flowchart", summary: "Sketch a process by dragging shapes or typing Mermaid, then save it as a picture or for draw.io." },
];

/** Common jobs, each with the few tools that do it, for someone who knows the job and not the tool. */
export const TASKS = [
  { id: "send-pdf", name: "Get a PDF ready to send", tools: "pdf-merge pdf-organizer pdf-compress pdf-sign pdf-redact pdf-protect pdf-page-numbers" },
  { id: "scans", name: "Work with scans and documents", tools: "pdf-ocr ocr-extract images-to-pdf pdf-to-text pdf-to-word document-converter office-to-pdf word-to-markdown" },
  { id: "web-pictures", name: "Prepare pictures for the web", tools: "image-resizer image-compressor image-converter image-cropper image-metadata-remover favicon-generator social-image" },
  { id: "api", name: "Debug an API", tools: "api-client json-formatter jwt-decoder curl-converter url-parser har-viewer http-reference timestamp-converter" },
  { id: "data", name: "Clean up a table or data", tools: "csv-cleaner csv-editor excel-converter data-converter csv-split-merge pivot-table column-profile" },
  { id: "share-safely", name: "Share something safely", tools: "text-redactor secret-scanner image-blur image-metadata-remover pdf-redact encrypt-file" },
  { id: "writing", name: "Polish a piece of writing", tools: "word-counter case-converter text-cleaner text-diff markdown-editor social-counter" },
  { id: "business", name: "Bill and get organised", tools: "invoice-maker receipt-maker resume-builder email-signature contact-card calendar-file" },
].map((task) => ({ ...task, tools: task.tools.split(" ") }));

// Written by scripts/generate-registry.mjs. Do not edit.
import type { EngineFile, RunTool } from "./core/contract";

export const RUNNERS: Record<string, () => Promise<{ run: RunTool }>> = {
  "base64-converter": () => import("./tools/base64-converter/run"),
  "case-converter": () => import("./tools/case-converter/run"),
  "color-converter": () => import("./tools/color-converter/run"),
  "hash-generator": () => import("./tools/hash-generator/run"),
  "image-converter": () => import("./tools/image-converter/run"),
  "image-metadata-remover": () => import("./tools/image-metadata-remover/run"),
  "image-resizer": () => import("./tools/image-resizer/run"),
  "json-formatter": () => import("./tools/json-formatter/run"),
  "jwt-decoder": () => import("./tools/jwt-decoder/run"),
  "ocr-extract": () => import("./tools/ocr-extract/run"),
  "password-generator": () => import("./tools/password-generator/run"),
  "pdf-merge": () => import("./tools/pdf-merge/run"),
  "pdf-split": () => import("./tools/pdf-split/run"),
  "pdf-to-images": () => import("./tools/pdf-to-images/run"),
  "qr-code-generator": () => import("./tools/qr-code-generator/run"),
  "regex-tester": () => import("./tools/regex-tester/run"),
  "text-cleaner": () => import("./tools/text-cleaner/run"),
  "text-diff": () => import("./tools/text-diff/run"),
  "timestamp-converter": () => import("./tools/timestamp-converter/run"),
  "url-encoder": () => import("./tools/url-encoder/run"),
  "uuid-generator": () => import("./tools/uuid-generator/run"),
  "word-counter": () => import("./tools/word-counter/run"),
};

export const SAMPLE_FILES: Record<string, () => Promise<{ sampleFiles: () => Promise<EngineFile[]> }>> = {
  "image-converter": () => import("./tools/image-converter/sample-files"),
  "image-metadata-remover": () => import("./tools/image-metadata-remover/sample-files"),
  "image-resizer": () => import("./tools/image-resizer/sample-files"),
  "ocr-extract": () => import("./tools/ocr-extract/sample-files"),
  "pdf-merge": () => import("./tools/pdf-merge/sample-files"),
  "pdf-split": () => import("./tools/pdf-split/sample-files"),
  "pdf-to-images": () => import("./tools/pdf-to-images/sample-files"),
};

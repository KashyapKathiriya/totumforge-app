// Written by scripts/generate-registry.mjs. Do not edit.
import type { EngineFile, RunTool } from "./core/contract";

export const RUNNERS: Record<string, () => Promise<{ run: RunTool }>> = {
  "base64-converter": () => import("./tools/base64-converter/run"),
  "image-converter": () => import("./tools/image-converter/run"),
  "json-formatter": () => import("./tools/json-formatter/run"),
  "ocr-extract": () => import("./tools/ocr-extract/run"),
  "password-generator": () => import("./tools/password-generator/run"),
  "pdf-merge": () => import("./tools/pdf-merge/run"),
  "text-cleaner": () => import("./tools/text-cleaner/run"),
  "url-encoder": () => import("./tools/url-encoder/run"),
  "uuid-generator": () => import("./tools/uuid-generator/run"),
  "word-counter": () => import("./tools/word-counter/run"),
};

export const SAMPLE_FILES: Record<string, () => Promise<{ sampleFiles: () => Promise<EngineFile[]> }>> = {
  "image-converter": () => import("./tools/image-converter/sample-files"),
  "ocr-extract": () => import("./tools/ocr-extract/sample-files"),
  "pdf-merge": () => import("./tools/pdf-merge/sample-files"),
};

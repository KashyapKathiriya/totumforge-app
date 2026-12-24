// Written by scripts/generate-registry.mjs. Do not edit.
import type { DetectTool } from "./core/contract";
import { detect as detect0 } from "./tools/base64-converter/detect";
import { detect as detect1 } from "./tools/json-formatter/detect";
import { detect as detect2 } from "./tools/text-cleaner/detect";
import { detect as detect3 } from "./tools/url-encoder/detect";
import { detect as detect4 } from "./tools/word-counter/detect";

export const DETECTORS: Record<string, DetectTool> = {
  "base64-converter": detect0,
  "json-formatter": detect1,
  "text-cleaner": detect2,
  "url-encoder": detect3,
  "word-counter": detect4,
};

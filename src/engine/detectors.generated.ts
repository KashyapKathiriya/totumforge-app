// Written by scripts/generate-registry.mjs. Do not edit.
import type { DetectTool } from "./core/contract";
import { detect as detect0 } from "./tools/base64-converter/detect";
import { detect as detect1 } from "./tools/color-converter/detect";
import { detect as detect2 } from "./tools/json-formatter/detect";
import { detect as detect3 } from "./tools/jwt-decoder/detect";
import { detect as detect4 } from "./tools/qr-code-generator/detect";
import { detect as detect5 } from "./tools/text-cleaner/detect";
import { detect as detect6 } from "./tools/timestamp-converter/detect";
import { detect as detect7 } from "./tools/unit-converter/detect";
import { detect as detect8 } from "./tools/url-encoder/detect";
import { detect as detect9 } from "./tools/word-counter/detect";

export const DETECTORS: Record<string, DetectTool> = {
  "base64-converter": detect0,
  "color-converter": detect1,
  "json-formatter": detect2,
  "jwt-decoder": detect3,
  "qr-code-generator": detect4,
  "text-cleaner": detect5,
  "timestamp-converter": detect6,
  "unit-converter": detect7,
  "url-encoder": detect8,
  "word-counter": detect9,
};

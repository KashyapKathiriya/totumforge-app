import type { CategoryId } from "@/bridge";

/** Icons made of a few solid layers on a 48 by 48 grid. `s` is a line width. Without it, the layer is filled. */
export const HUES = {
  red: ["#ff7a4a", "#f2401f"],
  yellow: ["#ffdc4d", "#f5b400"],
  green: ["#4fdcae", "#04a47e"],
  sky: ["#62cbff", "#0c9be8"],
  blue: ["#4b86ff", "#1650ea"],
  lime: ["#bfec45", "#74bd14"],
};
export interface Layer {
  d: string;
  c: keyof typeof HUES | "#fff";
  s?: number;
}

const box = (x: number, y: number, w: number, h: number, r: number) =>
  `M${x + r} ${y}h${w - 2 * r}a${r} ${r} 0 0 1 ${r} ${r}v${h - 2 * r}a${r} ${r} 0 0 1 ${-r} ${r}h${2 * r - w}a${r} ${r} 0 0 1 ${-r} ${-r}v${2 * r - h}a${r} ${r} 0 0 1 ${r} ${-r}z`;
const dot = (x: number, y: number, r: number) => `M${x - r} ${y}a${r} ${r} 0 1 0 ${2 * r} 0a${r} ${r} 0 1 0 ${-2 * r} 0z`;

/** A tool without its own icon gets the icon of its category. */
const TOOLS: Record<string, Layer[]> = {
  "json-formatter": [
    { d: "M19 7h-3a5 5 0 0 0-5 5v6.5a5.5 5.5 0 0 1-5.5 5.5 5.5 5.5 0 0 1 5.5 5.5V36a5 5 0 0 0 5 5h3", c: "blue", s: 5 },
    { d: "M29 7h3a5 5 0 0 1 5 5v6.5a5.5 5.5 0 0 0 5.5 5.5 5.5 5.5 0 0 0-5.5 5.5V36a5 5 0 0 1-5 5h-3", c: "lime", s: 5 },
    { d: dot(24, 17, 4), c: "yellow" },
    { d: box(20, 27, 8, 8, 2), c: "green" },
  ],
  "base64-converter": [
    { d: box(5, 5, 18, 18, 4), c: "blue" },
    { d: dot(34, 14, 9), c: "red" },
    { d: dot(14, 34, 9), c: "sky" },
    { d: "M25 25h9a9 9 0 0 1 9 9v9h-9a9 9 0 0 1-9-9z", c: "yellow" },
  ],
  "url-encoder": [
    { d: "M21 15l5-5a8.5 8.5 0 0 1 12 12l-7 7a8.5 8.5 0 0 1-12 0", c: "sky", s: 5.5 },
    { d: "M27 33l-5 5a8.5 8.5 0 0 1-12-12l7-7a8.5 8.5 0 0 1 12 0", c: "red", s: 5.5 },
    { d: dot(40, 40, 3.5), c: "lime" },
  ],
  "uuid-generator": [
    { d: "M24 4l17.3 10L24 24 6.7 14z", c: "yellow" },
    { d: "M6.7 14L24 24v20L6.7 34z", c: "lime" },
    { d: "M41.3 14L24 24v20l17.3-10z", c: "blue" },
  ],
  "word-counter": [
    { d: "M6 11h26", c: "red", s: 5.5 },
    { d: "M6 21h36", c: "blue", s: 5.5 },
    { d: "M6 31h20", c: "green", s: 5.5 },
    { d: "M34 31h8", c: "yellow", s: 5.5 },
    { d: "M6 41h30", c: "lime", s: 5.5 },
  ],
  "text-cleaner": [
    { d: "M23 9l16 16-10 10-16-16z", c: "lime" },
    { d: "M13 19l16 16-5 5H14l-8-8a4 4 0 0 1 0-6z", c: "yellow" },
    { d: "M30 42h13", c: "sky", s: 4.5 },
    { d: dot(40, 10, 3), c: "blue" },
  ],
  "pdf-merge": [
    { d: box(5, 5, 23, 28, 4), c: "red" },
    { d: box(20, 15, 23, 28, 4), c: "blue" },
    { d: "M26 27h11M26 34h7", c: "yellow", s: 3.2 },
  ],
  "image-converter": [
    { d: box(4, 7, 40, 34, 6), c: "sky" },
    { d: dot(32, 18, 5), c: "yellow" },
    { d: "M4 33l11-12a3 3 0 0 1 4.4 0L37 41H10a6 6 0 0 1-6-6z", c: "blue" },
    { d: "M24 41l9-11a3 3 0 0 1 4.5 0l6.5 7a6 6 0 0 1-6 4z", c: "lime" },
  ],
  "password-generator": [
    { d: "M14 22v-6a10 10 0 0 1 20 0v6", c: "sky", s: 5 },
    { d: box(7, 20, 34, 23, 6), c: "red" },
    { d: dot(17, 31.5, 3), c: "yellow" },
    { d: dot(24, 31.5, 3), c: "#fff" },
    { d: dot(31, 31.5, 3), c: "yellow" },
  ],
  "ocr-extract": [
    { d: "M6 15V11a5 5 0 0 1 5-5h4M33 6h4a5 5 0 0 1 5 5v4M42 33v4a5 5 0 0 1-5 5h-4M15 42h-4a5 5 0 0 1-5-5v-4", c: "blue", s: 4.5 },
    { d: "M15 16h18M24 16v18", c: "red", s: 5.5 },
    { d: "M4 25h40", c: "green", s: 3 },
  ],
  "text-diff": [
    { d: box(4, 6, 19, 36, 4), c: "red" },
    { d: box(25, 6, 19, 36, 4), c: "green" },
    { d: "M9 24h9", c: "#fff", s: 3.4 },
    { d: "M30 24h9M34.5 19.500v9", c: "#fff", s: 3.4 },
  ],
  "regex-tester": [
    { d: dot(12, 36, 6), c: "red" },
    { d: "M31 6v24M20.6 12l20.8 12M41.4 12L20.6 24", c: "blue", s: 5 },
    { d: "M24 42h18", c: "yellow", s: 4.5 },
  ],
  "jwt-decoder": [
    { d: "M24 4v11", c: "red", s: 6 },
    { d: "M24 33v11", c: "blue", s: 6 },
    { d: "M4 24h11M33 24h11", c: "yellow", s: 6 },
    { d: "M10 10l7.5 7.500M30.5 30.500L38 38", c: "lime", s: 6 },
    { d: "M38 10l-7.5 7.500M17.5 30.500L10 38", c: "sky", s: 6 },
  ],
  "timestamp-converter": [
    { d: dot(24, 25, 19), c: "sky" },
    { d: dot(24, 25, 13), c: "#fff" },
    { d: "M24 17v8l6 4", c: "red", s: 4 },
    { d: "M18 4h12", c: "yellow", s: 5 },
  ],
  "line-tools": [
    { d: "M20 12h23", c: "blue", s: 5 },
    { d: "M20 24h17", c: "green", s: 5 },
    { d: "M20 36h11", c: "yellow", s: 5 },
    { d: "M9 8v31M4 34l5 6 5-6", c: "red", s: 4.5 },
  ],
  "find-replace": [
    { d: dot(20, 20, 14), c: "sky" },
    { d: dot(20, 20, 8), c: "#fff" },
    { d: "M30 30l12 12", c: "blue", s: 6 },
    { d: "M16 20h8M21 16l4 4-4 4", c: "red", s: 3.5 },
  ],
  extractor: [
    { d: box(5, 4, 28, 36, 5), c: "sky" },
    { d: "M11 14h16M11 22h10", c: "#fff", s: 4 },
    { d: "M21 33h20M34 25l8 8-8 8", c: "red", s: 5 },
  ],
  "slug-generator": [
    { d: box(3, 17, 17, 14, 7), c: "blue" },
    { d: box(28, 17, 17, 14, 7), c: "green" },
    { d: "M19 24h10", c: "yellow", s: 5.5 },
  ],
  "list-compare": [
    { d: dot(18, 24, 14), c: "sky" },
    { d: dot(30, 24, 14), c: "red" },
    { d: "M24 11.400a14 14 0 0 1 0 25.200a14 14 0 0 1 0-25.200z", c: "yellow" },
  ],
  "lorem-ipsum": [
    { d: box(5, 6, 38, 36, 7), c: "lime" },
    { d: "M13 16h22M13 24h22M13 32h13", c: "#fff", s: 4.5 },
  ],
  "html-entities": [
    { d: "M15 12L4 24l11 12", c: "blue", s: 5.5 },
    { d: "M33 12l11 12-11 12", c: "red", s: 5.5 },
    { d: dot(24, 18, 4), c: "yellow" },
    { d: dot(24, 31, 4), c: "green" },
  ],
  "url-parser": [
    { d: box(3, 14, 13, 20, 4), c: "blue" },
    { d: box(19, 14, 12, 20, 4), c: "sky" },
    { d: box(34, 14, 11, 20, 4), c: "yellow" },
    { d: "M5 42h38", c: "lime", s: 4 },
  ],
  "number-base": [
    { d: box(4, 8, 18, 32, 6), c: "blue" },
    { d: "M13 16v16", c: "#fff", s: 5 },
    { d: box(26, 8, 18, 32, 6), c: "green" },
    { d: dot(35, 24, 6), c: "#fff" },
  ],
  "unit-converter": [
    { d: "M8 34L34 8l8 8-26 26z", c: "yellow" },
    { d: "M17 29l4 4M23 23l4 4M29 17l4 4", c: "#fff", s: 3 },
    { d: "M6 15a10 10 0 0 1 10-10", c: "blue", s: 4.5 },
    { d: "M42 33a10 10 0 0 1-10 10", c: "red", s: 4.5 },
  ],
  "date-calculator": [
    { d: box(5, 9, 38, 34, 6), c: "sky" },
    { d: box(5, 9, 38, 11, 5), c: "red" },
    { d: "M15 4v9M33 4v9", c: "blue", s: 4.5 },
    { d: `${box(12, 26, 7, 7, 2)}${box(29, 26, 7, 7, 2)}`, c: "#fff" },
    { d: box(20.5, 33, 7, 7, 2), c: "yellow" },
  ],
  "percentage-calculator": [
    { d: dot(13, 13, 8), c: "blue" },
    { d: dot(35, 35, 8), c: "green" },
    { d: "M38 9L10 39", c: "red", s: 6 },
  ],
  "json-diff": [
    { d: box(4, 6, 18, 36, 5), c: "red" },
    { d: box(26, 6, 18, 36, 5), c: "green" },
    { d: "M9 24h8M31 24h8M35 20v8", c: "#fff", s: 4 },
  ],
  "escape-text": [
    { d: box(4, 6, 40, 36, 8), c: "blue" },
    { d: "M15 14l9 20", c: "#fff", s: 5.5 },
    { d: dot(34, 31, 4), c: "yellow" },
  ],
  semver: [
    { d: box(5, 28, 10, 15, 3), c: "sky" },
    { d: box(19, 18, 10, 25, 3), c: "blue" },
    { d: box(33, 6, 10, 37, 3), c: "green" },
  ],
  "unix-permissions": [
    { d: "M16 22v-6a8 8 0 0 1 16 0v6", c: "yellow", s: 5 },
    { d: box(8, 21, 32, 22, 6), c: "blue" },
    { d: `${dot(17, 32, 2.5)}${dot(24, 32, 2.5)}${dot(31, 32, 2.5)}`, c: "#fff" },
  ],
  "json-flattener": [
    { d: "M8 10h14M14 20h14M20 30h14", c: "blue", s: 5 },
    { d: "M8 41h32", c: "lime", s: 6 },
  ],
  "ndjson-tools": [
    { d: box(5, 6, 38, 9, 4), c: "sky" },
    { d: box(5, 20, 38, 9, 4), c: "green" },
    { d: box(5, 34, 38, 9, 4), c: "yellow" },
  ],
  "table-converter": [
    { d: box(4, 7, 40, 34, 6), c: "sky" },
    { d: box(4, 7, 40, 10, 5), c: "blue" },
    { d: "M5 29h38M18 18v22M31 18v22", c: "#fff", s: 3 },
  ],
  "hmac-generator": [
    { d: dot(16, 24, 12), c: "yellow" },
    { d: dot(16, 24, 4.5), c: "#fff" },
    { d: "M27 24h17M37 24v9M44 24v7", c: "red", s: 5 },
  ],
  "random-secret": [
    { d: box(6, 6, 36, 36, 9), c: "red" },
    { d: `${dot(16, 16, 3.5)}${dot(32, 16, 3.5)}${dot(24, 24, 3.5)}${dot(16, 32, 3.5)}${dot(32, 32, 3.5)}`, c: "#fff" },
  ],
  "unicode-inspector": [
    { d: dot(20, 20, 16), c: "lime" },
    { d: "M13 27l7-16 7 16M16 22h8", c: "#fff", s: 3.5 },
    { d: "M32 32l11 11", c: "blue", s: 6 },
  ],
  "data-size": [
    { d: box(5, 8, 38, 13, 5), c: "blue" },
    { d: box(5, 27, 38, 13, 5), c: "sky" },
    { d: `${dot(13, 14.5, 3)}${dot(13, 33.5, 3)}`, c: "#fff" },
    { d: "M23 14.500h13M23 33.500h8", c: "yellow", s: 4 },
  ],
  statistics: [
    { d: "M5 42h38", c: "blue", s: 4 },
    { d: "M7 37c8 0 9-27 17-27s9 27 17 27", c: "green", s: 5 },
    { d: "M24 16v20", c: "red", s: 4 },
  ],
  "base-encoder": [
    { d: box(4, 8, 40, 32, 7), c: "blue" },
    { d: "M13 17v14M21 17h6v14h-6zM35 17v14", c: "#fff", s: 3.5 },
  ],
  "cron-helper": [
    { d: dot(24, 24, 19), c: "green" },
    { d: "M24 13v11h10", c: "#fff", s: 4.5 },
    { d: dot(39, 39, 6), c: "yellow" },
  ],
  "jwt-signer": [
    { d: box(6, 5, 28, 36, 5), c: "sky" },
    { d: "M13 15h14M13 23h9", c: "#fff", s: 4 },
    { d: "M20 41l4-11 17-17 7 7-17 17z", c: "red" },
  ],
  "key-pair-generator": [
    { d: dot(14, 16, 10), c: "yellow" },
    { d: "M21 22l18 18M32 33l5-5", c: "yellow", s: 5 },
    { d: dot(34, 14, 8), c: "blue" },
    { d: `${dot(14, 16, 3.5)}${dot(34, 14, 3)}`, c: "#fff" },
  ],
  "text-wrap": [
    { d: "M6 11h36", c: "blue", s: 5 },
    { d: "M6 24h30a7 7 0 0 1 0 14h-10", c: "green", s: 5 },
    { d: "M30 32l-6 6 6 6", c: "red", s: 4.5 },
    { d: "M6 38h8", c: "yellow", s: 5 },
  ],
  "text-analyzer": [
    { d: box(6, 26, 9, 17, 3), c: "yellow" },
    { d: box(19, 6, 9, 37, 3), c: "blue" },
    { d: box(32, 17, 9, 26, 3), c: "red" },
  ],
  "text-codes": [
    { d: `${dot(10, 16, 5)}${dot(24, 16, 5)}${dot(38, 16, 5)}`, c: "blue" },
    { d: "M9 32h12M31 32h8", c: "red", s: 8 },
  ],
  "roman-numerals": [
    { d: box(4, 6, 40, 36, 7), c: "red" },
    { d: "M13 15v18M20 15l6 18 6-18M37 15v18", c: "#fff", s: 3.5 },
  ],
  "ratio-calculator": [
    { d: box(4, 10, 40, 28, 5), c: "sky" },
    { d: box(4, 22, 22, 16, 5), c: "blue" },
    { d: "M31 17h7v7", c: "#fff", s: 4 },
  ],
  "prime-factors": [
    { d: "M24 11L13 33M24 11l11 22", c: "sky", s: 4 },
    { d: dot(24, 11, 8), c: "blue" },
    { d: dot(12, 36, 8), c: "green" },
    { d: dot(36, 36, 8), c: "yellow" },
  ],
  "duration-calculator": [
    { d: "M12 6h24M12 42h24", c: "blue", s: 5 },
    { d: "M14 8h20L24 24z", c: "yellow" },
    { d: "M24 24l10 16H14z", c: "red" },
  ],
  "random-picker": [
    { d: box(5, 15, 27, 27, 7), c: "blue" },
    { d: box(21, 5, 22, 22, 6), c: "lime" },
    { d: `${dot(13, 23, 3)}${dot(24, 34, 3)}${dot(32, 16, 3)}`, c: "#fff" },
  ],
  "case-converter": [
    { d: "M5 38L15.5 9 26 38M9 28.500h13", c: "blue", s: 5.5 },
    { d: "M42.5 24v14", c: "red", s: 5.5 },
    { d: "M42.5 31a6 6.5 0 1 1-12 0 6 6.5 0 0 1 12 0z", c: "red", s: 5 },
  ],
  "color-converter": [
    { d: dot(24, 24, 19), c: "yellow" },
    { d: "M24 5a19 19 0 0 1 16.45 28.500L24 24z", c: "red" },
    { d: "M40.45 33.500a19 19 0 0 1-32.9 0L24 24z", c: "blue" },
    { d: dot(24, 24, 7), c: "#fff" },
  ],
  "hash-generator": [
    { d: "M18 6l-4 36", c: "blue", s: 5.5 },
    { d: "M34 6l-4 36", c: "sky", s: 5.5 },
    { d: "M7 17h36", c: "yellow", s: 5.5 },
    { d: "M5 31h36", c: "red", s: 5.5 },
  ],
  "qr-code-generator": [
    { d: box(5, 5, 16, 16, 4), c: "blue" },
    { d: box(27, 5, 16, 16, 4), c: "red" },
    { d: box(5, 27, 16, 16, 4), c: "green" },
    { d: `${box(10, 10, 6, 6, 1.5)}${box(32, 10, 6, 6, 1.5)}${box(10, 32, 6, 6, 1.5)}`, c: "#fff" },
    { d: `${box(27, 27, 7, 7, 1.5)}${box(36, 36, 7, 7, 1.5)}`, c: "yellow" },
  ],
  "image-resizer": [
    { d: box(4, 4, 40, 40, 6), c: "sky" },
    { d: box(4, 22, 22, 22, 5), c: "yellow" },
    { d: "M29 19l8-8M29.5 11H37v7.5", c: "#fff", s: 4 },
  ],
  "image-metadata-remover": [
    { d: box(4, 7, 40, 34, 6), c: "lime" },
    { d: "M24 12a9 9 0 0 1 9 9c0 6.5-9 15-9 15s-9-8.5-9-15a9 9 0 0 1 9-9z", c: "red" },
    { d: "M9 40L39 8", c: "blue", s: 5 },
  ],
  "pdf-split": [
    { d: "M9 4h30a4 4 0 0 1 4 4v12H5V8a4 4 0 0 1 4-4z", c: "red" },
    { d: "M5 28h38v12a4 4 0 0 1-4 4H9a4 4 0 0 1-4-4z", c: "blue" },
    { d: "M5 24h38", c: "yellow", s: 3.5 },
  ],
  "pdf-to-images": [
    { d: box(4, 4, 26, 34, 4), c: "red" },
    { d: "M10 12h14M10 19h8", c: "#fff", s: 3.2 },
    { d: box(17, 21, 27, 23, 4), c: "sky" },
    { d: dot(37, 28, 3), c: "yellow" },
    { d: "M17 39l7-8a2.5 2.5 0 0 1 3.8 0L39 44H21a4 4 0 0 1-4-4z", c: "blue" },
  ],
};

const CATEGORIES: Record<CategoryId, Layer[]> = {
  developer: [
    { d: "M16 13L5 24l11 11", c: "blue", s: 5.5 },
    { d: "M32 13l11 11-11 11", c: "lime", s: 5.5 },
    { d: "M27.5 8l-7 32", c: "yellow", s: 5 },
  ],
  text: [
    { d: "M8 10h32", c: "red", s: 6 },
    { d: "M24 12v24", c: "blue", s: 6 },
    { d: "M14 41h20", c: "green", s: 4.5 },
  ],
  data: [
    { d: box(5, 6, 38, 36, 5), c: "sky" },
    { d: box(5, 6, 38, 12, 5), c: "blue" },
    { d: "M22 18v24M5 30h38", c: "lime", s: 3 },
  ],
  pdf: [
    { d: box(9, 4, 30, 40, 5), c: "red" },
    { d: "M17 16h14M17 24h14M17 32h8", c: "yellow", s: 3.4 },
  ],
  images: TOOLS["image-converter"],
  design: [
    { d: dot(17, 18, 12), c: "red" },
    { d: dot(31, 18, 12), c: "sky" },
    { d: dot(24, 31, 12), c: "yellow" },
  ],
  security: [
    { d: "M24 4l16 6v12c0 11-7 18-16 22-9-4-16-11-16-22V10z", c: "blue" },
    { d: "M16.5 24l5.5 5.5 10-11", c: "lime", s: 4.5 },
  ],
  files: [
    { d: "M5 12a4 4 0 0 1 4-4h9l5 5h16a4 4 0 0 1 4 4v19a4 4 0 0 1-4 4H9a4 4 0 0 1-4-4z", c: "yellow" },
    { d: box(5, 20, 38, 21, 4), c: "red" },
  ],
  calculate: [
    { d: box(8, 4, 32, 40, 6), c: "green" },
    { d: box(14, 10, 20, 8, 2), c: "lime" },
    { d: `${dot(17, 27, 3)}${dot(31, 27, 3)}${dot(17, 36, 3)}`, c: "#fff" },
    { d: dot(31, 36, 3), c: "yellow" },
  ],
  media: [
    { d: box(4, 9, 40, 30, 6), c: "blue" },
    { d: "M20 17l12 7-12 7z", c: "yellow" },
  ],
  everyday: [
    { d: "M17 14v-4a3 3 0 0 1 3-3h8a3 3 0 0 1 3 3v4", c: "green", s: 4.5 },
    { d: box(4, 13, 40, 28, 5), c: "red" },
    { d: box(20, 23, 8, 8, 2), c: "yellow" },
  ],
  ai: [
    { d: "M17 5v38M31 5v38M5 17h38M5 31h38", c: "sky", s: 4 },
    { d: box(10, 10, 28, 28, 6), c: "blue" },
    { d: dot(24, 24, 5.5), c: "lime" },
  ],
};

export const layersFor = (category: CategoryId, slug = ""): Layer[] => TOOLS[slug] ?? CATEGORIES[category];

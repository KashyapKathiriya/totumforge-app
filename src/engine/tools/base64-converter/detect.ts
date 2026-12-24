import type { DetectTool } from "../../core/contract";
import { decodeBase64, readUtf8 } from "../../core/base64";

export const detect: DetectTool = (text) => {
  if (/^data:[^,]*;base64,/i.test(text)) return { score: 90, why: "This is a data URL", options: { mode: "decode" } };
  if (!/^[\w+/-]{12,}={0,2}$/.test(text) || /^\d+$/.test(text)) return null;
  try {
    const readable = readUtf8(decodeBase64(text));
    if (!readable || !/^[\t\n\r\x20-\x7e]+$/.test(readable)) return null;
    const start = readable.length > 32 ? `${readable.slice(0, 32)}…` : readable;
    return { score: 85, why: `Base64 that reads “${start}”`, options: { mode: "decode" } };
  } catch {
    return null;
  }
};

import type { DetectTool } from "../../core/contract";

export const detect: DetectTool = (text): ReturnType<DetectTool> => {
  const encoded = /%[\da-f]{2}/i.test(text);
  const isUrl = /^https?:\/\/\S+$/i.test(text);
  if (isUrl && encoded) return { score: 85, why: "A URL with encoded characters", options: { mode: "decode" } };
  if (isUrl) return { score: 85, why: "This is a URL", options: { mode: "encode", scope: "url" } };
  return encoded && !/\s/.test(text) ? { score: 75, why: "Contains encoded characters", options: { mode: "decode" } } : null;
};

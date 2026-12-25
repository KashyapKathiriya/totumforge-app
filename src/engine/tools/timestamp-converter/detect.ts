import type { DetectTool } from "../../core/contract";

export const detect: DetectTool = (text) => {
  if (/^1\d{9}(\d{3}){0,3}$/.test(text)) return { score: 80, why: "Looks like a Unix timestamp" };
  return /^\d{4}-\d\d-\d\d([T ]\d\d:\d\d(:\d\d(\.\d+)?)?\s?(Z|[+-]\d\d:?\d\d)?)?$/.test(text) ? { score: 80, why: "This is a date" } : null;
};

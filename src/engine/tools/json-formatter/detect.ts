import type { DetectTool } from "../../core/contract";
import { count } from "../../core/text";

export const detect: DetectTool = (text) => {
  if (!/^[[{]/.test(text)) return null;
  try {
    const value = JSON.parse(text);
    return {
      score: 90,
      why: Array.isArray(value) ? `Valid JSON, a list of ${value.length}` : `Valid JSON, ${count(Object.keys(value).length, "top-level key")}`,
    };
  } catch {
    return /["'][^"']*["']\s*:|^\[/.test(text) ? { score: 80, why: "Looks like JSON with an error. Open it to find the line" } : null;
  }
};

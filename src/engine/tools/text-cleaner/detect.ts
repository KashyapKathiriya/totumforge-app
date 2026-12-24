import type { DetectTool } from "../../core/contract";

export const detect: DetectTool = (text) => {
  const lines = text.split("\n");
  const filled = lines.filter((line) => line.trim());
  if (new Set(filled).size < filled.length) return { score: 50, why: "Has repeated lines", options: { unique: true } };
  if (/\S {2,}\S|[ \t]\n|\n\s*\n\s*\n|[\u200B\uFEFF]/.test(text)) return { score: 50, why: "Has extra spaces or blank lines" };
  return lines.length > 1 ? { score: 15, why: "Tidy spaces and lines" } : null;
};

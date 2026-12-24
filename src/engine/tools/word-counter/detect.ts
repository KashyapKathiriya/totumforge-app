import type { DetectTool } from "../../core/contract";

export const detect: DetectTool = (text) => (/\s/.test(text) ? { score: 20, why: "Count words and characters" } : null);

import type { DetectTool } from "../../core/contract";
import { BY_NAME } from "./units";

export const detect: DetectTool = (text): ReturnType<DetectTool> => {
  const found = /^\s*-?\d+(?:\.\d+)?\s*(\S+)(?:\s+\d+(?:\.\d+)?\s*\S+)?\s+(?:to|in)\s+(\S+)\s*$/i.exec(text);
  return found && BY_NAME.has(found[1].toLowerCase()) && BY_NAME.has(found[2].toLowerCase()) ? { score: 90, why: "A unit conversion" } : null;
};

import type { DetectTool } from "../../core/contract";

export const detect: DetectTool = (text) =>
  /^(?:Bearer\s+)?eyJ[\w-]+\.[\w-]+\.[\w-]*$/i.test(text) ? { score: 95, why: "This is a JSON Web Token" } : null;

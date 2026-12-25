import type { DetectTool } from "../../core/contract";

export const detect: DetectTool = (text) => (/^https?:\/\/\S{1,1500}$/i.test(text) ? { score: 60, why: "Make a QR code for this link" } : null);

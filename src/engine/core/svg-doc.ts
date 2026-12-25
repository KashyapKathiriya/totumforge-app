/** Small helpers for tools that draw their preview as SVG. */
import type { FileOutput } from "./contract";

export const escapeXml = (text: string) =>
  text.replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]!);

export function svgOutput(name: string, width: number, height: number, body: string, facts: string[]): FileOutput {
  const text = `<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}" viewBox="0 0 ${width} ${height}">${body}</svg>`;
  return { kind: "file", file: { name, blob: new Blob([text], { type: "image/svg+xml" }), type: "image/svg+xml" }, facts };
}

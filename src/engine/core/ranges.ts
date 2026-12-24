import { ToolError } from "./contract";

/** Reads "1-3, 8, 12-" as zero-based page numbers. Empty means every page. "5-2" counts backwards. */
export function parsePages(text: string, total: number, name: string, file?: number): number[] {
  if (!text.trim()) return Array.from({ length: total }, (_, i) => i);
  const fail = (part: string): never => {
    throw new ToolError("invalid_input", `“${part}” is not a page range for ${name}.`, {
      fix: `Write pages like 1-3, 8. This file has ${total} ${total === 1 ? "page" : "pages"}.`,
      file,
    });
  };
  return text
    .split(/[,;]/)
    .map((part) => part.trim())
    .filter(Boolean)
    .flatMap((part) => {
      const match = /^(\d+)?\s*(-|–|to)?\s*(\d+)?$/i.exec(part);
      if (!match || (!match[1] && !match[3])) return fail(part);
      const start = match[1] ? Number(match[1]) : 1;
      const end = match[3] ? Number(match[3]) : match[2] ? total : start;
      if (start < 1 || end < 1 || start > total || end > total) return fail(part);
      const step = start <= end ? 1 : -1;
      return Array.from({ length: Math.abs(end - start) + 1 }, (_, i) => start - 1 + i * step);
    });
}

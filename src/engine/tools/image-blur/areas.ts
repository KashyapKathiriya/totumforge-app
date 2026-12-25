import { ToolError } from "../../core/contract";
import type { Area } from "../../core/pixels";

const MAX_AREAS = 100;

/** Reads areas written as "left, top, width, height", one per line or split by semicolons. */
export function parseAreas(text: string, width: number, height: number): Area[] {
  const lines = text
    .split(/[;\n]+/)
    .map((line) => line.trim())
    .filter(Boolean);
  const wrong = (line: string, why: string) =>
    new ToolError("invalid_input", `"${line}" ${why}`, { fix: "Write four numbers: left, top, width, height. Add % for a share of the picture." });
  if (!lines.length) throw new ToolError("invalid_input", "There is no area to hide.", { fix: "Write one, such as 10%, 10%, 30%, 20%." });
  if (lines.length > MAX_AREAS) throw new ToolError("too_large", `${lines.length} areas are too many.`, { fix: `Use up to ${MAX_AREAS}.` });
  return lines.map((line) => {
    const parts = line.split(/[\s,]+/).filter(Boolean);
    const [x, y, w, h] = parts.map((part, i) => {
      const match = /^(\d+(?:\.\d+)?)(%?)$/.exec(part);
      if (!match) throw wrong(line, "is not an area.");
      return Math.round(match[2] ? (Number(match[1]) / 100) * (i % 2 ? height : width) : Number(match[1]));
    });
    if (parts.length !== 4) throw wrong(line, "does not have four numbers.");
    const area = { x, y, width: Math.min(w, width - x), height: Math.min(h, height - y) };
    if (area.width < 1 || area.height < 1) throw wrong(line, `is empty or outside the ${width} × ${height} picture.`);
    return area;
  });
}

import { PDFDocument, rgb, StandardFonts, LineCapStyle, type PDFFont, type PDFPage } from "@cantoo/pdf-lib";
import { ToolError, type RunTool } from "../../core/contract";
import { hexColor, MM, PAPER, pdfResult } from "../../core/pdf-tools";
import { count } from "../../core/text";
import { monthGrid, MONTHS, whichMonths } from "./month";

interface Area {
  left: number;
  bottom: number;
  width: number;
  height: number;
}

function stroke(page: PDFPage, x1: number, y1: number, x2: number, y2: number, color: ReturnType<typeof rgb>, thickness = 0.5) {
  page.drawLine({ start: { x: x1, y: y1 }, end: { x: x2, y: y2 }, color, thickness });
}

/** Whole squares only, with what is left over shared between both sides. */
function centered(length: number, step: number) {
  const n = Math.floor(length / step + 1e-6);
  return { n, offset: (length - n * step) / 2 };
}

function calendar(page: PDFPage, area: Area, year: number, month: number, monday: boolean, color: ReturnType<typeof rgb>, fonts: [PDFFont, PDFFont]) {
  const [regular, bold] = fonts;
  const { left, bottom, width, height } = area;
  const top = bottom + height;
  const title = `${MONTHS[month - 1]} ${year}`;
  page.drawText(title, { x: left, y: top - 22, size: 24, font: bold, color: rgb(0.1, 0.12, 0.14) });
  const days = monday ? ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"] : ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];
  const weeks = monthGrid(year, month, monday);
  const headTop = top - 40;
  const gridTop = headTop - 16;
  const [w, h] = [width / 7, (gridTop - bottom) / weeks.length];
  days.forEach((day, i) => page.drawText(day, { x: left + i * w + 4, y: headTop - 10, size: 10, font: bold, color: rgb(0.3, 0.33, 0.36) }));
  for (let row = 0; row <= weeks.length; row++) stroke(page, left, gridTop - row * h, left + width, gridTop - row * h, color, 0.8);
  for (let i = 0; i <= 7; i++) stroke(page, left + i * w, gridTop, left + i * w, bottom, color, 0.8);
  weeks.forEach((week, row) =>
    week.forEach((day, i) => {
      if (day) page.drawText(String(day), { x: left + i * w + 4, y: gridTop - row * h - 14, size: 11, font: regular, color: rgb(0.1, 0.12, 0.14) });
    }),
  );
}

export const run: RunTool = async (_inputs, options, { signal }) => {
  const kind = String(options.kind);
  const [short, long] = PAPER[String(options.paper)];
  const [width, height] = options.turn === "landscape" ? [long, short] : [short, long];
  const margin = Number(options.margin) * MM;
  const area = { left: margin, bottom: margin, width: width - 2 * margin, height: height - 2 * margin };
  const step = Number(options.spacing) * MM;
  const color = hexColor(String(options.color));
  if (area.width < step * 2 || area.height < step * 4)
    throw new ToolError("invalid_input", "The margins leave no room.", { fix: "Use smaller margins or larger paper." });
  const months = kind === "calendar" ? whichMonths(String(options.year), String(options.month), Boolean(options.wholeYear)) : [];
  const pages = kind === "calendar" ? months.length : Number(options.pages);

  const pdf = await PDFDocument.create();
  const fonts: [PDFFont, PDFFont] = [await pdf.embedFont(StandardFonts.Helvetica), await pdf.embedFont(StandardFonts.HelveticaBold)];
  for (let number = 0; number < pages; number++) {
    signal.throwIfAborted();
    const page = pdf.addPage([width, height]);
    const { left, bottom } = area;
    const top = bottom + area.height;
    if (kind === "calendar") {
      calendar(page, area, months[number][0], months[number][1], options.weekStart === "monday", color, fonts);
    } else if (kind === "grid") {
      const x = centered(area.width, step);
      const y = centered(area.height, step);
      for (let i = 0; i <= x.n; i++) {
        const at = left + x.offset + i * step;
        stroke(page, at, bottom + y.offset, at, top - y.offset, color);
      }
      for (let i = 0; i <= y.n; i++) {
        const at = bottom + y.offset + i * step;
        stroke(page, left + x.offset, at, left + area.width - x.offset, at, color);
      }
    } else if (kind === "dots") {
      const x = centered(area.width, step);
      const y = centered(area.height, step);
      // A row of dots is one dashed line with round ends, which keeps the file small.
      for (let i = 0; i <= y.n; i++) {
        const at = bottom + y.offset + i * step;
        page.drawLine({
          start: { x: left + x.offset, y: at },
          end: { x: left + x.offset + x.n * step + 0.01, y: at },
          color,
          thickness: 1.4,
          dashArray: [0, step],
          lineCap: LineCapStyle.Round,
        });
      }
    } else if (kind === "lines") {
      for (let at = top - step * 2; at >= bottom - 0.01; at -= step) stroke(page, left, at, left + area.width, at, color);
      if (options.marginLine) stroke(page, left + 25 * MM, bottom, left + 25 * MM, top, rgb(0.85, 0.45, 0.45), 0.8);
    } else {
      // Music: staves of five lines. The spacing is the gap between two lines of a stave.
      const gap = Number(options.staff) * MM;
      const stave = gap * 4;
      const space = gap * 6;
      for (let at = top - gap; at - stave >= bottom; at -= stave + space) {
        for (let i = 0; i < 5; i++) stroke(page, left, at - i * gap, left + area.width, at - i * gap, color, 0.6);
        stroke(page, left, at, left, at - stave, color, 0.8);
        stroke(page, left + area.width, at, left + area.width, at - stave, color, 0.8);
      }
    }
  }
  const name =
    kind === "calendar" ? `calendar-${months[0][0]}${months.length > 1 ? "" : `-${String(months[0][1]).padStart(2, "0")}`}` : `${kind}-paper`;
  return pdfResult(pdf, `${name}.pdf`, [count(pages, "page"), "Print at actual size"]);
};

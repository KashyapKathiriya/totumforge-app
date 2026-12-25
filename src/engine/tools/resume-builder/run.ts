import type { RunTool } from "../../core/contract";
import { safeName } from "../../core/files";
import { line, makeSheet, rule, wrap, write, GREY } from "../../core/pdf-sheet";
import { PAPER, pdfResult } from "../../core/pdf-tools";
import { count } from "../../core/text";
import { readResume, type Resume } from "./model";

async function layout(resume: Resume, theme: string, paper: string, accent: string) {
  const compact = theme === "compact";
  const classic = theme === "classic";
  const size = compact ? 9 : 10.5;
  const sheet = await makeSheet(PAPER[paper], compact ? 36 : 54, accent, classic ? "serif" : "sans");
  const align = classic ? "center" : "left";

  write(sheet, resume.name, { size: compact ? 20 : 26, font: sheet.bold, align, leading: 1.2 });
  if (resume.headline) write(sheet, resume.headline, { size: size + 2, color: sheet.accent, align });
  if (resume.contact.length) write(sheet, resume.contact.join("  ·  "), { size: size - 1, color: GREY, align });
  sheet.y -= 4;
  if (classic) rule(sheet, sheet.y, sheet.accent, 1);
  resume.summary.forEach((text) => {
    sheet.y -= 4;
    write(sheet, text, { size });
  });

  for (const section of resume.sections) {
    sheet.y -= compact ? 8 : 14;
    // A heading never stands alone at the foot of a page.
    sheet.need(size * 6);
    write(sheet, classic ? section.title.toUpperCase() : section.title, { size: size + (classic ? 0.5 : 2), font: sheet.bold, color: sheet.accent });
    if (!classic) rule(sheet, sheet.y + 1, compact ? undefined : sheet.accent, compact ? 0.6 : 1);
    sheet.y -= compact ? 3 : 6;
    section.entries.forEach((entry, i) => {
      if (i) sheet.y -= compact ? 3 : 6;
      if (entry.title || entry.side) {
        sheet.need(size * 4);
        const side = entry.side ? sheet.regular.widthOfTextAtSize(wrap(entry.side, sheet.regular, size, sheet.room * 0.4)[0], size) : 0;
        const top = sheet.y;
        if (entry.side) line(sheet, wrap(entry.side, sheet.regular, size, sheet.room * 0.4)[0], top, { size, color: GREY, align: "right" });
        write(sheet, entry.title || " ", { size, font: sheet.bold, width: sheet.room - side - (side ? 12 : 0) });
      }
      entry.text.forEach((text) => write(sheet, text, { size }));
      for (const bullet of entry.bullets) {
        sheet.need(size * 1.35);
        line(sheet, "•", sheet.y, { size, x: sheet.margin + 2 });
        write(sheet, bullet, { size, x: sheet.margin + 14, width: sheet.room - 14 });
      }
    });
  }
  return sheet;
}

export const run: RunTool = async (inputs, options) => {
  const resume = readResume(String(inputs.resume ?? ""));
  const name = safeName(resume.name).slice(0, 60);
  const sections = count(resume.sections.length, "section");
  if (options.as === "json") {
    const blob = new Blob([`${JSON.stringify(resume, null, 2)}\n`], { type: "application/json" });
    return { kind: "file", file: { name: `${name} resume.json`, blob, type: "application/json" }, facts: [sections] };
  }
  const sheet = await layout(resume, String(options.theme), String(options.paper), String(options.color));
  return pdfResult(sheet.pdf, `${name} resume.pdf`, [count(sheet.pdf.getPageCount(), "page"), sections]);
};

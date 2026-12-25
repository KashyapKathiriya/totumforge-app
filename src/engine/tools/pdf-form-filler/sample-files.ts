import { PDFDocument, StandardFonts } from "@cantoo/pdf-lib";

export async function sampleFiles() {
  const pdf = await PDFDocument.create();
  const font = await pdf.embedFont(StandardFonts.Helvetica);
  const page = pdf.addPage([420, 595]);
  const form = pdf.getForm();
  const label = (text: string, y: number) => page.drawText(text, { x: 40, y, size: 12, font });

  page.drawText("Workshop booking", { x: 40, y: 530, size: 20, font });
  label("Name", 480);
  form.createTextField("name").addToPage(page, { x: 140, y: 472, width: 220, height: 22 });
  label("Newsletter", 440);
  form.createCheckBox("newsletter").addToPage(page, { x: 140, y: 434, width: 18, height: 18 });
  label("Level", 400);
  const level = form.createRadioGroup("level");
  level.addOptionToPage("beginner", page, { x: 140, y: 394, width: 16, height: 16 });
  level.addOptionToPage("advanced", page, { x: 250, y: 394, width: 16, height: 16 });
  page.drawText("beginner", { x: 162, y: 398, size: 10, font });
  page.drawText("advanced", { x: 272, y: 398, size: 10, font });
  label("Course", 360);
  const course = form.createDropdown("course");
  course.addOptions(["Spoon carving", "Joinery", "Turning"]);
  course.addToPage(page, { x: 140, y: 352, width: 220, height: 22 });

  const bytes = await pdf.save();
  return [{ name: "booking-form.pdf", blob: new Blob([bytes as Uint8Array<ArrayBuffer>], { type: "application/pdf" }), type: "application/pdf" }];
}

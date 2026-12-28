import { strToU8, zipSync } from "fflate";

const paragraph = (text: string) => `<w:p><w:r><w:t>${text}</w:t></w:r></w:p>`;
const BODY = [
  "Workshop notes",
  "The bench is made of oak, planed flat and finished with oil.",
  "Glue the top first, then fit the legs once it has dried overnight.",
].map(paragraph);

export const sampleFiles = async () => {
  const bytes = zipSync({ "word/document.xml": strToU8(`<w:document><w:body>${BODY.join("")}</w:body></w:document>`) }) as Uint8Array<ArrayBuffer>;
  return [{ name: "workshop-notes.docx", blob: new Blob([bytes]), type: "application/zip" }];
};

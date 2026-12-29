import { strToU8, zipSync } from "fflate";
import type { Sample } from "../../core/contract";
import { inside } from "../../core/sample-check";
import { sampleFiles } from "./sample-files";

const split = zipSync({
  "word/document.xml": strToU8(
    '<w:document><w:body><w:p><w:r><w:rPr><w:b/></w:rPr><w:t>Dear Sa</w:t></w:r><w:r><w:t>m &amp; co</w:t></w:r></w:p></w:body></w:document>',
  ),
}) as Uint8Array<ArrayBuffer>;

const samples = async (): Promise<Sample[]> => {
  const files = await sampleFiles();
  return [
    {
      name: "replaces in any case",
      inputs: { files },
      options: { find: "oak", replace: "walnut" },
      expect: inside("word/document.xml", ["Two walnut boards and one walnut post."], ["oak"]),
    },
    {
      name: "finds words split between runs and keeps their style",
      inputs: { files: [{ name: "a.docx", blob: new Blob([split]) }] },
      options: { find: "Sam & co", replace: "<Ann>" },
      expect: inside("word/document.xml", ["Dear &lt;Ann&gt;", "<w:b/>"], ["Sa<"]),
    },
    { name: "says when the words are not there", inputs: { files }, options: { find: "pine" }, error: "invalid_input" },
    { name: "needs words to find", inputs: { files }, error: "invalid_input" },
  ];
};
export default samples;

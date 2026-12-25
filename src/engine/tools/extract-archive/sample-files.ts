import { strToU8, zipSync } from "fflate";

export const sampleFiles = async () => {
  const zip = zipSync({
    "shed/readme.txt": strToU8("Plans for a small garden shed.\n"),
    "shed/cut-list.csv": strToU8("part,length\nstud,2100\nrafter,1500\n"),
    "shed/drawings/front.svg": strToU8('<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 10 10"><path d="M1 9V4l4-3 4 3v5z"/></svg>'),
  });
  return [{ name: "shed-plans.zip", blob: new Blob([zip as Uint8Array<ArrayBuffer>], { type: "application/zip" }), type: "application/zip" }];
};

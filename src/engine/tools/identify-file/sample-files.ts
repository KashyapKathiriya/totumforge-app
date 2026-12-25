import { encodePng } from "../../core/png-write";

export const sampleFiles = async () => {
  const pixels = new Uint8Array(16 * 16 * 4).fill(180);
  // A picture with a misleading name, to show the warning.
  return [{ name: "holiday-photo.jpg", blob: encodePng(16, 16, pixels), type: "image/png" }];
};

/** Writes an ICO file whose pictures are stored as PNG, which Windows Vista and every current browser read. */
export function writeIco(images: { width: number; height: number; png: Uint8Array }[]): Uint8Array<ArrayBuffer> {
  const header = 6 + images.length * 16;
  const bytes = new Uint8Array(header + images.reduce((sum, image) => sum + image.png.length, 0));
  const view = new DataView(bytes.buffer);
  view.setUint16(2, 1, true);
  view.setUint16(4, images.length, true);
  let offset = header;
  images.forEach(({ width, height, png }, i) => {
    const at = 6 + i * 16;
    // One byte per side, where 0 stands for 256.
    bytes[at] = width >= 256 ? 0 : width;
    bytes[at + 1] = height >= 256 ? 0 : height;
    view.setUint16(at + 4, 1, true);
    view.setUint16(at + 6, 32, true);
    view.setUint32(at + 8, png.length, true);
    view.setUint32(at + 12, offset, true);
    bytes.set(png, offset);
    offset += png.length;
  });
  return bytes;
}

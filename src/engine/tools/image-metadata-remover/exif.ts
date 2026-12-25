/** Builds an Exif block with a camera, a direction and a location, for the sample and the tests. */
export function makeExif(orientation: number): Uint8Array<ArrayBuffer> {
  const maker = "TotumForge sample camera\0";
  const entries: [tag: number, type: number, count: number, value: number][] = [
    [0x010f, 2, maker.length, 8 + 2 + 3 * 12 + 4],
    [0x0112, 3, 1, orientation << 16],
    [0x8825, 4, 1, 8 + 2 + 3 * 12 + 4 + maker.length + 1],
  ];
  const place = 8 + 2 + 3 * 12 + 4 + maker.length + 1;
  const bytes = new Uint8Array(place + 2 + 12 + 4);
  const view = new DataView(bytes.buffer);
  bytes.set([0x4d, 0x4d, 0, 42, 0, 0, 0, 8]);
  view.setUint16(8, entries.length);
  entries.forEach(([tag, type, count, value], i) => {
    const at = 10 + i * 12;
    view.setUint16(at, tag);
    view.setUint16(at + 2, type);
    view.setUint32(at + 4, count);
    view.setUint32(at + 8, value);
  });
  bytes.set(new TextEncoder().encode(maker), 8 + 2 + 3 * 12 + 4);
  // The location list has one entry, "N" for a northern latitude.
  view.setUint16(place, 1);
  view.setUint16(place + 2, 1);
  view.setUint16(place + 4, 2);
  view.setUint32(place + 6, 2);
  view.setUint32(place + 10, 0x4e000000);
  return bytes;
}
const EXIF = new TextEncoder().encode("Exif\0\0");
/** Puts the block right after the first two bytes of a JPEG. */
export function addExif(jpeg: Uint8Array, exif: Uint8Array): Uint8Array<ArrayBuffer> {
  const length = exif.length + EXIF.length + 2;
  return new Uint8Array([...jpeg.subarray(0, 2), 0xff, 0xe1, length >> 8, length & 0xff, ...EXIF, ...exif, ...jpeg.subarray(2)]);
}

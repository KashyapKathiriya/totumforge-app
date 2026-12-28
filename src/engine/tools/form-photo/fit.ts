/** The part of the picture to keep: the wanted shape, as large as fits, then zoomed and moved. */
export function cropBox(width: number, height: number, ratio: number, zoom: number, across: number, down: number) {
  const wide = width / height > ratio;
  const w = (wide ? height * ratio : width) / zoom;
  const h = (wide ? height : width / ratio) / zoom;
  return { x: (width - w) * (0.5 + across / 100), y: (height - h) * (0.5 + down / 100), w, h };
}

/**
 * Makes a JPEG larger by adding comment blocks, which change nothing you see.
 * Some forms refuse files under a least size.
 */
export function padJpeg(jpeg: Uint8Array, least: number): Uint8Array {
  if (jpeg.length >= least) return jpeg;
  const blocks: Uint8Array[] = [];
  let missing = least - jpeg.length;
  while (missing > 0) {
    // A block is its two-byte marker and up to 65,535 bytes, the first two of which give the length.
    const size = Math.min(65535, Math.max(2, missing - 2));
    const block = new Uint8Array(size + 2).fill(32);
    block.set([0xff, 0xfe, size >> 8, size & 0xff]);
    blocks.push(block);
    missing -= block.length;
  }
  const out = new Uint8Array(jpeg.length + blocks.reduce((sum, b) => sum + b.length, 0));
  out.set(jpeg.subarray(0, 2));
  let at = 2;
  for (const block of blocks) {
    out.set(block, at);
    at += block.length;
  }
  out.set(jpeg.subarray(2), at);
  return out;
}

/** Turns the grey of photographed paper white and keeps the ink dark. */
export function whiten(pixels: Uint8ClampedArray) {
  // The paper is what most of the picture is, so its brightness is near the top of the range found.
  const counts = new Uint32Array(256);
  const light = (i: number) => Math.round(0.299 * pixels[i] + 0.587 * pixels[i + 1] + 0.114 * pixels[i + 2]);
  for (let i = 0; i < pixels.length; i += 4) counts[light(i)]++;
  let paper = 255;
  for (let seen = 0; paper > 0; paper--) if ((seen += counts[paper]) > pixels.length / 4 / 4) break;
  const white = paper * 0.82;
  const black = paper * 0.35;
  for (let i = 0; i < pixels.length; i += 4) {
    const keep = Math.min(1, Math.max(0, (white - light(i)) / (white - black)));
    for (let c = 0; c < 3; c++) pixels[i + c] = 255 - (255 - pixels[i + c]) * keep;
  }
}

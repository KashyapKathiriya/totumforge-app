/** A MOBI file of the plainest kind, for samples and tests: no compression, one text record. */
export function mobi(html: string, encryption = 0): Uint8Array<ArrayBuffer> {
  const text = new TextEncoder().encode(html);
  const title = new TextEncoder().encode("Small Book");
  // The extra header that real books carry, here naming the author.
  const author = new TextEncoder().encode("A. Quill");
  const extra = new Uint8Array(12 + 8 + author.length);
  const e = new DataView(extra.buffer);
  extra.set(new TextEncoder().encode("EXTH"), 0);
  e.setUint32(4, extra.length);
  e.setUint32(8, 1);
  e.setUint32(12, 100);
  e.setUint32(16, 8 + author.length);
  extra.set(author, 20);
  const at = 16 + 232 + extra.length;
  const head = new Uint8Array(at + title.length + 2);
  const h = new DataView(head.buffer);
  h.setUint16(0, 1);
  h.setUint32(4, text.length);
  h.setUint16(8, 1);
  h.setUint16(10, 4096);
  h.setUint16(12, encryption);
  head.set(new TextEncoder().encode("MOBI"), 16);
  h.setUint32(20, 232);
  h.setUint32(24, 2);
  h.setUint32(28, 65001);
  h.setUint32(36, 6);
  h.setUint32(80, 2);
  h.setUint32(84, at);
  h.setUint32(88, title.length);
  h.setUint32(108, 2);
  h.setUint32(128, 0x40);
  head.set(extra, 16 + 232);
  h.setUint32(244, 0xffffffff);
  head.set(title, at);
  const start = 78 + 2 * 8 + 2;
  const out = new Uint8Array(start + head.length + text.length);
  const v = new DataView(out.buffer);
  out.set(new TextEncoder().encode("Small_Book"), 0);
  out.set(new TextEncoder().encode("BOOKMOBI"), 60);
  v.setUint16(76, 2);
  v.setUint32(78, start);
  v.setUint32(86, start + head.length);
  out.set(head, start);
  out.set(text, start + head.length);
  return out;
}


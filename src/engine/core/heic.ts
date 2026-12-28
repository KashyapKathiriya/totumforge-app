/** HEIC photos, as iPhones save them, for browsers that cannot open them. The decoder loads only when one arrives. */
export async function decodeHeic(blob: Blob): Promise<ImageBitmap> {
  const { default: libheif } = await import("libheif-js/wasm-bundle");
  const [image] = new libheif.HeifDecoder().decode(new Uint8Array(await blob.arrayBuffer()));
  if (!image) throw new Error("The file holds no picture");
  const width = image.get_width();
  const height = image.get_height();
  const target = new ImageData(width, height);
  await new Promise<void>((resolve, reject) => image.display(target, (shown) => (shown ? resolve() : reject(new Error("The picture is damaged")))));
  return createImageBitmap(target);
}

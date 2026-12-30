import type { Deck } from "@/bridge/slides";

/** Pictures that came from a file without their size. */
export async function measured(deck: Deck): Promise<Deck> {
  const slides = await Promise.all(
    deck.slides.map(async (slide) => {
      if (!slide.picture) return slide;
      const image = new Image();
      image.src = slide.picture.src;
      try {
        await image.decode();
      } catch {
        return { ...slide, picture: undefined };
      }
      return { ...slide, picture: { src: slide.picture.src, width: image.naturalWidth, height: image.naturalHeight } };
    }),
  );
  return { ...deck, slides };
}

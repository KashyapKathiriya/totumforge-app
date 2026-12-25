/** Stacks of fonts that systems ship with, and the families this app carries. Nothing is downloaded. */
const sans = "system-ui, sans-serif";
export const STACKS: Record<string, { label: string; css: string }> = {
  system: { label: "System", css: sans },
  grotesque: { label: "Neo-grotesque", css: `Inter, Roboto, "Helvetica Neue", "Arial Nova", Arial, sans-serif` },
  humanist: { label: "Humanist", css: `Seravek, "Gill Sans Nova", Ubuntu, Calibri, "DejaVu Sans", source-sans-pro, sans-serif` },
  geometric: { label: "Geometric", css: `Avenir, Montserrat, Corbel, "URW Gothic", source-sans-pro, sans-serif` },
  classical: { label: "Classical sans", css: `Optima, Candara, "Noto Sans", source-sans-pro, sans-serif` },
  rounded: {
    label: "Rounded",
    css: `ui-rounded, "Hiragino Maru Gothic ProN", Quicksand, Comfortaa, Manjari, "Arial Rounded MT Bold", Calibri, sans-serif`,
  },
  transitional: { label: "Transitional serif", css: `Charter, "Bitstream Charter", "Sitka Text", Cambria, serif` },
  oldstyle: { label: "Old style serif", css: `"Iowan Old Style", "Palatino Linotype", "URW Palladio L", P052, serif` },
  slab: { label: "Slab serif", css: `Rockwell, "Rockwell Nova", "Roboto Slab", "DejaVu Serif", "Sitka Small", serif` },
  didone: { label: "High-contrast serif", css: `Didot, "Bodoni MT", "Noto Serif Display", "URW Palladio L", P052, Sylfaen, serif` },
  mono: { label: "Monospace", css: `ui-monospace, "Cascadia Code", "Source Code Pro", Menlo, Consolas, "DejaVu Sans Mono", monospace` },
  hanken: { label: "Hanken Grotesk", css: `"Hanken Grotesk", ${sans}` },
  geist: { label: "Geist", css: `Geist, ${sans}` },
  manrope: { label: "Manrope", css: `Manrope, ${sans}` },
  roboto: { label: "Roboto", css: `Roboto, ${sans}` },
  firacode: { label: "Fira Code", css: `"Fira Code", ui-monospace, monospace` },
};

export const PAIRS: Record<string, { label: string; heading: string; body: string }> = {
  editorial: { label: "Editorial", heading: "didone", body: "transitional" },
  book: { label: "Bookish", heading: "oldstyle", body: "oldstyle" },
  product: { label: "Product", heading: "geometric", body: "system" },
  friendly: { label: "Friendly", heading: "rounded", body: "humanist" },
  technical: { label: "Technical", heading: "mono", body: "grotesque" },
  solid: { label: "Sturdy", heading: "slab", body: "humanist" },
  magazine: { label: "Magazine", heading: "transitional", body: "grotesque" },
};

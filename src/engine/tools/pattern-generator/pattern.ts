export interface Style {
  kind: string;
  size: number;
  weight: number;
  color: string;
  background: string;
  seed: number;
}
type Shape = { rect: [number, number, number, number]; opacity?: number } | { circle: [number, number, number] };

export interface Tile {
  side: number;
  shapes: Shape[];
  /** Degrees. */
  turn: number;
}

/** Mulberry32, so that one seed always gives the same noise. */
function random(seed: number) {
  let state = seed >>> 0;
  return () => {
    state = (state + 0x6d2b79f5) >>> 0;
    let t = Math.imul(state ^ (state >>> 15), state | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export function tile({ kind, size, weight, seed }: Style): Tile {
  const line = Math.min(weight, size);
  if (kind === "dots") return { side: size, turn: 0, shapes: [{ circle: [size / 2, size / 2, Math.min(weight, size / 2)] }] };
  if (kind === "lines") return { side: size, turn: 0, shapes: [{ rect: [0, 0, size, line] }] };
  if (kind === "diagonal") return { side: size, turn: 45, shapes: [{ rect: [0, 0, line, size] }] };
  if (kind === "grid") return { side: size, turn: 0, shapes: [{ rect: [0, 0, size, line] }, { rect: [0, line, line, size - line] }] };
  if (kind === "checker") return { side: size * 2, turn: 0, shapes: [{ rect: [0, 0, size, size] }, { rect: [size, size, size, size] }] };
  const next = random(seed);
  const side = 160;
  const grain = Math.max(1, weight);
  const shapes: Shape[] = [];
  for (let y = 0; y < side; y += grain)
    for (let x = 0; x < side; x += grain) {
      const level = next();
      if (level > 0.5) shapes.push({ rect: [x, y, grain, grain], opacity: Math.round((level - 0.5) * 8) / 8 });
    }
  return { side, turn: 0, shapes };
}

export function tileSvg(style: Style): string {
  return tile(style)
    .shapes.map((shape) =>
      "circle" in shape
        ? `<circle cx="${shape.circle[0]}" cy="${shape.circle[1]}" r="${shape.circle[2]}" fill="${style.color}"/>`
        : `<rect x="${shape.rect[0]}" y="${shape.rect[1]}" width="${shape.rect[2]}" height="${shape.rect[3]}" fill="${style.color}"${shape.opacity === undefined ? "" : ` fill-opacity="${shape.opacity}"`}/>`,
    )
    .join("");
}

export function patternSvg(style: Style, width: number, height: number): string {
  const { side, turn } = tile(style);
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}"><defs><pattern id="p" width="${side}" height="${side}" patternUnits="userSpaceOnUse"${turn ? ` patternTransform="rotate(${turn})"` : ""}>${tileSvg(style)}</pattern></defs><rect width="100%" height="100%" fill="${style.background}"/><rect width="100%" height="100%" fill="url(#p)"/></svg>`;
}

export function patternCss(style: Style): string {
  const { kind, size, color, background } = style;
  const weight = Math.min(style.weight, size);
  const rows = (images: string[], extra: string[] = []) =>
    [`background-color: ${background};`, `background-image: ${images.join(", ")};`, ...extra].join("\n");
  const tiled = (side: number) => [`background-size: ${side}px ${side}px;`];
  if (kind === "dots") {
    const r = Math.min(style.weight, size / 2);
    return rows([`radial-gradient(circle, ${color} ${r}px, transparent ${r}px)`], tiled(size));
  }
  const stripe = (angle: string) => `linear-gradient(${angle}, ${color} ${weight}px, transparent ${weight}px)`;
  if (kind === "lines") return rows([stripe("to bottom")], tiled(size));
  if (kind === "grid") return rows([stripe("to bottom"), stripe("to right")], tiled(size));
  if (kind === "diagonal") return rows([`repeating-linear-gradient(45deg, ${color} 0 ${weight}px, transparent ${weight}px ${size}px)`]);
  if (kind === "checker") return rows([`conic-gradient(${color} 25%, transparent 0 50%, ${color} 0 75%, transparent 0)`], tiled(size * 2));
  const side = tile(style).side;
  const svg = `<svg xmlns='http://www.w3.org/2000/svg' width='${side}' height='${side}'>${tileSvg(style).replace(/"/g, "'")}</svg>`;
  return rows([`url("data:image/svg+xml,${svg.replace(/[%#<>]/g, (c) => encodeURIComponent(c))}")`]);
}

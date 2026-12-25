/** The photo editor's picture: its layers, how they are drawn and how a project file is read. */

export interface Adjust {
  /** All from -100 to 100. */
  brightness: number;
  contrast: number;
  saturation: number;
}
export interface Stroke {
  color: string;
  size: number;
  erase: boolean;
  /** x, y, x, y … */
  points: number[];
}
interface Base {
  id: string;
  name: string;
  visible: boolean;
  /** 0 to 100. */
  opacity: number;
  /** Top left corner before turning. */
  x: number;
  y: number;
  /** Degrees, around the middle. */
  angle: number;
}
export type Layer = Base &
  (
    | { type: "image"; src: string; width: number; height: number; adjust: Adjust }
    | { type: "paint"; strokes: Stroke[] }
    | { type: "text"; text: string; size: number; color: string; font: string }
    | { type: "shape"; shape: "rect" | "ellipse" | "line"; width: number; height: number; color: string; filled: boolean; line: number }
  );
export interface Doc {
  width: number;
  height: number;
  /** See-through when empty. */
  background: string;
  /** The first is at the bottom. */
  layers: Layer[];
}

export const MAX_SIDE = 8000;
export const MAX_AREA = 40_000_000;
export const FONTS = ["sans-serif", "serif", "monospace", "cursive"];

export const newLayerId = () => Math.random().toString(36).slice(2, 10);
export const base = (name: string, x = 0, y = 0): Base => ({ id: newLayerId(), name, visible: true, opacity: 100, x, y, angle: 0 });

export function fitSize(width: number, height: number) {
  const scale = Math.min(1, MAX_SIDE / width, MAX_SIDE / height, Math.sqrt(MAX_AREA / (width * height)));
  return { width: Math.max(1, Math.round(width * scale)), height: Math.max(1, Math.round(height * scale)) };
}

export type Pictures = Map<string, HTMLImageElement>;

export async function loadPicture(pictures: Pictures, src: string) {
  if (pictures.has(src)) return;
  const image = new Image();
  image.src = src;
  await image.decode();
  pictures.set(src, image);
}

const canvasOf = (width: number, height: number) => {
  const canvas = document.createElement("canvas");
  canvas.width = width;
  canvas.height = height;
  return canvas;
};

/** Adjusted pictures are kept, because changing every pixel on each redraw would be slow. */
const adjusted = new Map<string, HTMLCanvasElement>();
function picture(layer: Layer & { type: "image" }, pictures: Pictures): CanvasImageSource | null {
  const image = pictures.get(layer.src);
  if (!image) return null;
  const { brightness, contrast, saturation } = layer.adjust;
  if (!brightness && !contrast && !saturation) return image;
  const key = `${layer.id} ${layer.width} ${layer.height} ${brightness} ${contrast} ${saturation}`;
  let canvas = adjusted.get(key);
  if (canvas) return canvas;
  canvas = canvasOf(layer.width, layer.height);
  const context = canvas.getContext("2d")!;
  context.drawImage(image, 0, 0, layer.width, layer.height);
  const pixels = context.getImageData(0, 0, layer.width, layer.height);
  const data = pixels.data;
  const lift = brightness * 1.275;
  const stretch = 1 + contrast / 100;
  const color = 1 + saturation / 100;
  for (let i = 0; i < data.length; i += 4) {
    const r = (data[i] - 127.5) * stretch + 127.5 + lift;
    const g = (data[i + 1] - 127.5) * stretch + 127.5 + lift;
    const b = (data[i + 2] - 127.5) * stretch + 127.5 + lift;
    const gray = 0.2126 * r + 0.7152 * g + 0.0722 * b;
    data[i] = gray + (r - gray) * color;
    data[i + 1] = gray + (g - gray) * color;
    data[i + 2] = gray + (b - gray) * color;
  }
  context.putImageData(pixels, 0, 0);
  if (adjusted.size >= 6) adjusted.delete(adjusted.keys().next().value!);
  adjusted.set(key, canvas);
  return canvas;
}

let measurer: CanvasRenderingContext2D | null = null;
/** The box around a layer before turning, for choosing and turning it. */
export function bounds(layer: Layer, doc: Doc) {
  if (layer.type === "paint") return { x: layer.x, y: layer.y, width: doc.width, height: doc.height };
  if (layer.type === "text") {
    measurer ??= canvasOf(1, 1).getContext("2d")!;
    measurer.font = `${layer.size}px ${layer.font}`;
    const lines = layer.text.split("\n");
    return {
      x: layer.x,
      y: layer.y,
      width: Math.max(1, ...lines.map((line) => measurer!.measureText(line).width)),
      height: lines.length * layer.size * 1.2,
    };
  }
  return { x: layer.x, y: layer.y, width: layer.width, height: layer.height };
}

function drawLayer(c: CanvasRenderingContext2D, layer: Layer, doc: Doc, pictures: Pictures) {
  c.save();
  c.globalAlpha = layer.opacity / 100;
  const box = bounds(layer, doc);
  if (layer.angle) {
    const [cx, cy] = [box.x + box.width / 2, box.y + box.height / 2];
    c.translate(cx, cy);
    c.rotate((layer.angle * Math.PI) / 180);
    c.translate(-cx, -cy);
  }
  if (layer.type === "image") {
    const source = picture(layer, pictures);
    if (source) c.drawImage(source, layer.x, layer.y, layer.width, layer.height);
  } else if (layer.type === "paint") {
    // Drawn apart first, so the eraser only removes this layer's paint.
    const apart = canvasOf(doc.width, doc.height);
    const a = apart.getContext("2d")!;
    a.lineCap = a.lineJoin = "round";
    // Points are counted from the layer's corner, so a moved layer is not cut off.
    a.translate(layer.x, layer.y);
    for (const stroke of layer.strokes) {
      a.globalCompositeOperation = stroke.erase ? "destination-out" : "source-over";
      a.strokeStyle = stroke.color;
      a.lineWidth = stroke.size;
      a.beginPath();
      a.moveTo(stroke.points[0], stroke.points[1]);
      // A single dot still needs a line of no length.
      for (let i = 0; i < stroke.points.length; i += 2) a.lineTo(stroke.points[i], stroke.points[i + 1]);
      a.stroke();
    }
    c.drawImage(apart, 0, 0);
  } else if (layer.type === "text") {
    c.fillStyle = layer.color;
    c.font = `${layer.size}px ${layer.font}`;
    c.textBaseline = "top";
    layer.text.split("\n").forEach((line, i) => c.fillText(line, layer.x, layer.y + i * layer.size * 1.2 + layer.size * 0.1));
  } else {
    c.fillStyle = c.strokeStyle = layer.color;
    c.lineWidth = layer.line;
    c.lineCap = "round";
    c.beginPath();
    const { x, y, width, height } = layer;
    if (layer.shape === "rect") c.rect(x, y, width, height);
    else if (layer.shape === "ellipse") c.ellipse(x + width / 2, y + height / 2, width / 2, height / 2, 0, 0, Math.PI * 2);
    else {
      c.moveTo(x, y);
      c.lineTo(x + width, y + height);
    }
    if (layer.filled && layer.shape !== "line") c.fill();
    else c.stroke();
  }
  c.restore();
}

export function render(canvas: HTMLCanvasElement, doc: Doc, pictures: Pictures) {
  if (canvas.width !== doc.width) canvas.width = doc.width;
  if (canvas.height !== doc.height) canvas.height = doc.height;
  const c = canvas.getContext("2d")!;
  c.clearRect(0, 0, doc.width, doc.height);
  if (doc.background) {
    c.fillStyle = doc.background;
    c.fillRect(0, 0, doc.width, doc.height);
  }
  for (const layer of doc.layers) if (layer.visible) drawLayer(c, layer, doc, pictures);
}

export const cropped = (doc: Doc, x: number, y: number, width: number, height: number): Doc => ({
  ...doc,
  width,
  height,
  layers: doc.layers.map((layer) => ({ ...layer, x: layer.x - x, y: layer.y - y })),
});

export const writeProject = (doc: Doc) => JSON.stringify({ app: "totumforge-photo", version: 1, doc });

const num = (v: unknown) => typeof v === "number" && Number.isFinite(v);
const str = (v: unknown) => typeof v === "string";
const side = (v: unknown) => num(v) && (v as number) >= 1 && (v as number) <= MAX_SIDE;

/** Reads a project file and refuses anything that could not be drawn. Returns null for other files. */
export function readProject(text: string): Doc | null {
  try {
    const data = JSON.parse(text);
    const doc = data?.doc as Doc;
    if (data?.app !== "totumforge-photo" || !side(doc.width) || !side(doc.height) || doc.width * doc.height > MAX_AREA || !str(doc.background))
      return null;
    const usable = doc.layers.every((l) => {
      if (![l.x, l.y, l.angle, l.opacity].every(num) || !str(l.name) || !str(l.id)) return false;
      // Only pictures stored inside the file are opened, so a project never reaches the network.
      if (l.type === "image") return str(l.src) && l.src.startsWith("data:image/") && side(l.width) && side(l.height) && Boolean(l.adjust);
      if (l.type === "paint") return l.strokes.every((s) => str(s.color) && num(s.size) && s.points.every(num));
      if (l.type === "text") return str(l.text) && num(l.size) && str(l.color) && str(l.font);
      return l.type === "shape" && [l.width, l.height, l.line].every(num) && str(l.color);
    });
    return usable ? doc : null;
  } catch {
    return null;
  }
}

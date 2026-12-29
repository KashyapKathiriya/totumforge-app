/** Reading and writing flowcharts: Mermaid, draw.io and JSON. */
import { inflateSync, strFromU8 } from "fflate";
import { parse, register } from "pele/core";
import flowchart from "pele/diagrams/flowchart";
import { xmlText } from "../core/xml-text";
import { attribute, child, children, decodeEntities, parseXml, textOf, type Node } from "../core/xlsx-xml";
import { cleanFlow, keepPlaces, sizeOf, TINTS, tidy, type Arrow, type Flow, type Shape, type Step, type Tint } from "./flow";
import { roughly, type Measure } from "./layout";

register(flowchart);

export const FLOW_FORMATS = [
  { id: "drawio", name: "draw.io", extension: "drawio", type: "application/vnd.jgraph.mxfile" },
  { id: "mermaid", name: "Mermaid", extension: "mmd", type: "text/plain" },
  { id: "json", name: "JSON", extension: "json", type: "application/json" },
] as const;
export type FlowFormat = (typeof FLOW_FORMATS)[number]["id"];

/** What a reader had to leave behind, in words for the person. */
export interface Read {
  flow: Flow;
  dropped?: string;
}

// Mermaid

const BRACKETS: Record<Exclude<Shape, "document">, [string, string]> = {
  process: ["[", "]"],
  terminal: ["([", "])"],
  decision: ["{", "}"],
  data: ["[/", "/]"],
  database: ["[(", ")]"],
  subprocess: ["[[", "]]"],
  circle: ["((", "))"],
  hexagon: ["{{", "}}"],
};
const FROM_MERMAID: Record<string, Shape> = {
  round: "terminal",
  stadium: "terminal",
  diamond: "decision",
  question: "decision",
  lean_right: "data",
  lean_left: "data",
  "lean-r": "data",
  "lean-l": "data",
  cylinder: "database",
  cyl: "database",
  database: "database",
  db: "database",
  doc: "document",
  document: "document",
  subroutine: "subprocess",
  subproc: "subprocess",
  subprocess: "subprocess",
  circle: "circle",
  doublecircle: "circle",
  hexagon: "hexagon",
  hex: "hexagon",
  diam: "decision",
  decision: "decision",
  terminal: "terminal",
  pill: "terminal",
};

/** Words that mean something in Mermaid and so cannot name a shape. */
const RESERVED = /^(end|graph|flowchart|subgraph|style|class|classDef|click|linkStyle|direction|default)$/i;
const quoted = (text: string) => `"${text.replace(/&/g, "#amp;").replace(/"/g, "#quot;").replace(/</g, "#lt;").replace(/>/g, "#gt;").replace(/\n/g, "<br/>") || " "}"`;
const unquoted = (text: string) =>
  text
    .replace(/<br\s*\/?>|\\n/gi, "\n")
    .replace(/(?:#|ﬂ°)(quot|amp|lt|gt)(?:;|¶ß)/g, (_, name: string) => ({ quot: '"', amp: "&", lt: "<", gt: ">" })[name]!)
    .trim();

export function toMermaid(flow: Flow): string {
  const names = new Map<string, string>();
  const used = new Set(flow.steps.map((step) => step.id));
  let next = 1;
  for (const step of flow.steps) {
    let name = step.id;
    if (!/^[A-Za-z]\w*$/.test(name) || RESERVED.test(name)) {
      while (used.has(`n${next}`)) next++;
      name = `n${next++}`;
    }
    names.set(step.id, name);
  }
  const lines = [`flowchart ${flow.direction === "LR" ? "LR" : "TD"}`];
  for (const step of flow.steps) {
    const name = names.get(step.id)!;
    if (step.shape === "document") lines.push(`  ${name}@{ shape: doc, label: ${quoted(step.text)} }`);
    else lines.push(`  ${name}${BRACKETS[step.shape][0]}${quoted(step.text)}${BRACKETS[step.shape][1]}`);
  }
  for (const arrow of flow.arrows) lines.push(`  ${names.get(arrow.from)} ${arrow.dashed ? "-.->" : "-->"}${arrow.label ? `|${quoted(arrow.label)}|` : ""} ${names.get(arrow.to)}`);
  for (const step of flow.steps) {
    const hex = TINTS.find((one) => one.id === step.tint)?.hex;
    if (hex) lines.push(`  style ${names.get(step.id)} stroke:${hex},stroke-width:2px`);
  }
  return `${lines.join("\n")}\n`;
}

interface MermaidNode {
  id: string;
  text?: string;
  type?: string;
  styles?: string[];
}
interface MermaidEdge {
  start: string;
  end: string;
  text?: string;
  stroke?: string;
}

/** Null when the text is not a Mermaid flowchart. Positions are all zero. */
function fromMermaid(text: string): Read | null {
  let model: { type?: string; direction?: string; nodes?: Map<string, MermaidNode>; edges?: MermaidEdge[]; subgraphs?: unknown[] };
  try {
    model = parse(text) as unknown as typeof model;
  } catch {
    return null;
  }
  if (model.type !== "flowchart" || !model.nodes) return null;
  const steps: Step[] = [...model.nodes.values()].map((node) => {
    const stroke = node.styles?.join(",").match(/stroke:\s*(#[\da-f]{6})/i)?.[1].toLowerCase();
    const tint = TINTS.find((one) => one.hex === stroke)?.id as Tint | undefined;
    return { id: node.id, text: unquoted(node.text ?? node.id), shape: FROM_MERMAID[node.type ?? ""] ?? "process", x: 0, y: 0, ...(tint ? { tint } : {}) };
  });
  const arrows: Arrow[] = (model.edges ?? []).map((edge, i) => ({ id: `a${i + 1}`, from: edge.start, to: edge.end, label: unquoted(edge.text ?? ""), ...(edge.stroke === "dotted" ? { dashed: true } : {}) }));
  const flow = cleanFlow({ direction: model.direction === "LR" || model.direction === "RL" ? "LR" : "TB", steps, arrows });
  return flow && { flow, ...(model.subgraphs?.length ? { dropped: "Groups are not kept yet." } : {}) };
}

// draw.io

const STYLES: Record<Shape, string> = {
  process: "rounded=1;arcSize=12;",
  terminal: "rounded=1;arcSize=50;",
  decision: "rhombus;",
  data: "shape=parallelogram;perimeter=parallelogramPerimeter;fixedSize=1;size=16;",
  database: "shape=cylinder3;boundedLbl=1;size=8;",
  document: "shape=document;boundedLbl=1;",
  subprocess: "shape=process;",
  circle: "ellipse;",
  hexagon: "shape=hexagon;perimeter=hexagonPerimeter2;fixedSize=1;size=16;",
};

export function toDrawio(flow: Flow, measure: Measure = roughly): string {
  const value = (text: string) => xmlText(xmlText(text).replace(/\n/g, "<br>"));
  const ids = new Map(flow.steps.map((step, i) => [step.id, `n${i + 1}`]));
  const cells = [
    ...flow.steps.map((step) => {
      const box = sizeOf(step, measure);
      const hex = TINTS.find((one) => one.id === step.tint)?.hex;
      return `<mxCell id="${ids.get(step.id)}" value="${value(step.text)}" style="${STYLES[step.shape]}whiteSpace=wrap;html=1;${hex ? `strokeColor=${hex};` : ""}" vertex="1" parent="1"><mxGeometry x="${step.x}" y="${step.y}" width="${box.width}" height="${box.height}" as="geometry"/></mxCell>`;
    }),
    ...flow.arrows.map(
      (arrow, i) =>
        `<mxCell id="e${i + 1}" value="${value(arrow.label)}" style="curved=1;html=1;${arrow.dashed ? "dashed=1;" : ""}" edge="1" parent="1" source="${ids.get(arrow.from)}" target="${ids.get(arrow.to)}"><mxGeometry relative="1" as="geometry"/></mxCell>`,
    ),
  ];
  return `<mxfile><diagram name="Flowchart"><mxGraphModel><root><mxCell id="0"/><mxCell id="1" parent="0"/>${cells.join("")}</root></mxGraphModel></diagram></mxfile>\n`;
}

const MOST_UNPACKED = 8 * 1024 * 1024;

/** draw.io can keep a page deflated, in base64, over URI escapes. */
function unpack(text: string): string | null {
  try {
    const bytes = Uint8Array.from(atob(text), (c) => c.charCodeAt(0));
    // A fixed buffer, so that a small file cannot unpack into all of memory.
    return decodeURIComponent(strFromU8(inflateSync(bytes, { out: new Uint8Array(MOST_UNPACKED) })));
  } catch {
    return null;
  }
}

/** A label can be HTML. Only its words are kept. */
const plain = (html: string) =>
  decodeEntities(
    html
      .replace(/<(br|\/div|\/p)\b[^>]*>/gi, "\n")
      .replace(/<[^>]*>/g, "")
      .replace(/&nbsp;/g, " "),
  )
    .replace(/\n{2,}/g, "\n")
    .trim();

function styleOf(text: string): Map<string, string> {
  return new Map(
    text
      .split(";")
      .filter(Boolean)
      .map((part) => {
        const [key, value = ""] = part.split("=");
        return [key, value];
      }),
  );
}

function shapeOf(style: Map<string, string>): Shape {
  const shape = style.get("shape") ?? "";
  if (style.has("rhombus") || shape === "rhombus") return "decision";
  if (style.has("ellipse") || shape === "ellipse" || shape === "mxgraph.flowchart.start_2") return /start_2/.test(shape) ? "terminal" : "circle";
  if (shape === "parallelogram" || shape === "mxgraph.flowchart.data") return "data";
  if (shape.startsWith("cylinder") || shape === "datastore" || shape === "mxgraph.flowchart.database") return "database";
  if (/document/.test(shape)) return "document";
  if (shape === "process" || shape === "mxgraph.flowchart.predefined_process") return "subprocess";
  if (shape === "hexagon") return "hexagon";
  if (/terminator/.test(shape) || Number(style.get("arcSize")) >= 40) return "terminal";
  return "process";
}

/** The first page of a draw.io file. */
function fromDrawio(text: string): Read | null {
  let doc: Node;
  try {
    doc = parseXml(text);
  } catch {
    return null;
  }
  const page = child(child(doc, "mxfile"), "diagram");
  let model = page ? child(page, "mxGraphModel") : child(doc, "mxGraphModel");
  if (page && !model) {
    const xml = unpack(textOf(page).trim());
    model = xml ? child(parseXml(xml), "mxGraphModel") : undefined;
  }
  const root = child(model, "root");
  if (!root) return null;
  // A cell with its own data sits inside a wrapper that holds its id and label.
  const cells = [
    ...children(root, "mxCell").map((cell) => ({ cell, id: attribute(cell, "id"), label: attribute(cell, "value") })),
    ...["object", "UserObject"].flatMap((tag) => children(root, tag).map((wrap) => ({ cell: child(wrap, "mxCell")!, id: attribute(wrap, "id"), label: attribute(wrap, "label") }))),
  ].filter((one) => one.cell && one.id !== undefined);
  const byId = new Map(cells.map((one) => [one.id!, one]));
  const vertices = cells.filter((one) => attribute(one.cell, "vertex") === "1");
  const parents = new Set(vertices.map((one) => attribute(one.cell, "parent")));
  const geometry = (one: (typeof cells)[number]) => {
    const g = child(one.cell, "mxGeometry");
    const read = (name: string) => Number(attribute(g, name)) || 0;
    return { x: read("x"), y: read("y"), width: read("width"), height: read("height") };
  };
  const labels = new Map<string, string>();
  const steps: Step[] = [];
  let groups = 0;
  for (const one of vertices) {
    const parent = byId.get(attribute(one.cell, "parent") ?? "");
    if (parent && attribute(parent.cell, "edge") === "1") {
      labels.set(parent.id!, plain(one.label ?? ""));
      continue;
    }
    if (parents.has(one.id)) {
      groups++;
      continue;
    }
    let { x, y } = geometry(one);
    const { width, height } = geometry(one);
    // A child's place is measured from its group's.
    for (let up = parent, depth = 0; up && attribute(up.cell, "vertex") === "1" && depth < 20; up = byId.get(attribute(up.cell, "parent") ?? ""), depth++) {
      x += geometry(up).x;
      y += geometry(up).y;
    }
    const style = styleOf(attribute(one.cell, "style") ?? "");
    const tint = TINTS.find((t) => t.hex === style.get("strokeColor")?.toLowerCase())?.id as Tint | undefined;
    const step: Step = { id: one.id!, text: plain(one.label ?? ""), shape: shapeOf(style), x: 0, y: 0, ...(tint ? { tint } : {}) };
    // Sizes here come from the words, so shapes keep their centres rather than their corners.
    const size = sizeOf(step);
    steps.push({ ...step, x: Math.round(x + (width - size.width) / 2), y: Math.round(y + (height - size.height) / 2) });
  }
  const known = new Set(steps.map((step) => step.id));
  const edges = cells.filter((one) => attribute(one.cell, "edge") === "1");
  const arrows: Arrow[] = [];
  for (const one of edges) {
    const from = attribute(one.cell, "source") ?? "";
    const to = attribute(one.cell, "target") ?? "";
    if (!known.has(from) || !known.has(to)) continue;
    const style = styleOf(attribute(one.cell, "style") ?? "");
    arrows.push({ id: one.id!, from, to, label: plain(one.label ?? "") || (labels.get(one.id!) ?? ""), ...(style.get("dashed") === "1" ? { dashed: true } : {}) });
  }
  const loose = edges.length - arrows.length;
  // A chart that runs mostly sideways keeps its arrows sideways.
  const at = new Map(steps.map((step) => [step.id, step]));
  const sideways = arrows.filter((a) => Math.abs(at.get(a.to)!.x - at.get(a.from)!.x) > Math.abs(at.get(a.to)!.y - at.get(a.from)!.y)).length;
  const flow = cleanFlow({ direction: sideways > arrows.length / 2 ? "LR" : "TB", steps, arrows });
  if (!flow || !flow.steps.length) return null;
  const left = [groups ? "groups" : "", loose ? "lines with a loose end" : ""].filter(Boolean).join(" and ");
  return { flow, ...(left ? { dropped: `Not kept: ${left}.` } : {}) };
}

/** Reads any of the formats above, told apart by what is inside. Text without positions is placed beside `before`. */
export function readFlow(text: string, before?: Flow, measure: Measure = roughly): Read | null {
  const body = text.replace(/^\uFEFF/, "").trim();
  if (!body) return null;
  if (body.startsWith("{")) {
    try {
      const flow = cleanFlow(JSON.parse(body));
      return flow && { flow };
    } catch {
      return null;
    }
  }
  if (body.startsWith("<")) return fromDrawio(body);
  const read = fromMermaid(body);
  return read && { ...read, flow: before ? keepPlaces(read.flow, before, measure) : tidy(read.flow, measure) };
}

export function writeFlow(flow: Flow, format: FlowFormat, measure: Measure = roughly): string {
  if (format === "mermaid") return toMermaid(flow);
  if (format === "drawio") return toDrawio(flow, measure);
  return `${JSON.stringify(flow, null, 2)}\n`;
}

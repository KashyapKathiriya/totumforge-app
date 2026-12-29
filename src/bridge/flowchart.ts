/** The flowchart engine, for its editor. Plain functions on data, so they run on the page as the user types. */
export { cleanFlow, FONT, flowSvg, LINE_HEIGHT, MOST_ARROWS, MOST_LABEL, MOST_STEPS, newId, route, shapePath, SHAPES, sizeOf, tidy, TINTS, type Arrow, type Flow, type Shape, type Sized, type Step, type Tint } from "@/engine/diagram/flow";
export { FLOW_FORMATS, readFlow, toMermaid, writeFlow, type FlowFormat } from "@/engine/diagram/flow-io";
export type { Measure } from "@/engine/diagram/layout";

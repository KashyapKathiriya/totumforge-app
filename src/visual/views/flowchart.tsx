"use client";
import { fileStore } from "@/visual/workspace/files";
import {
  Background,
  BaseEdge,
  ConnectionMode,
  EdgeLabelRenderer,
  Handle,
  Position,
  ReactFlow,
  ReactFlowProvider,
  useReactFlow,
  type Edge,
  type EdgeProps,
  type Node,
  type NodeProps,
} from "@xyflow/react";
import "@xyflow/react/dist/style.css";
import { ArrowDownUp, Code, Copy, Download, FilePlus, LayoutGrid, Maximize, Redo2, Trash2, Undo2, Upload, ZoomIn, ZoomOut } from "lucide-react";
import { createContext, useContext, useId, useMemo, useRef, useState, useSyncExternalStore, type ComponentProps, type CSSProperties, type KeyboardEvent as ReactKey } from "react";
import {
  cleanFlow,
  FLOW_FORMATS,
  flowSvg,
  LINE_HEIGHT,
  MOST_LABEL,
  MOST_STEPS,
  newId,
  readFlow,
  route,
  shapePath,
  SHAPES,
  sizeOf,
  tidy,
  TINTS,
  toMermaid,
  writeFlow,
  type Flow,
  type FlowFormat,
  type Measure,
  type Shape,
  type Sized,
  type Step,
  type Tint,
} from "@/bridge/flowchart";
import { Button, IconButton } from "@/visual/components/controls";
import { Select } from "@/visual/components/Select";
import { downloadFile } from "@/visual/lib/output";
import { toast } from "@/visual/lib/ui";
import type { ViewProps } from ".";
import { toPng } from "./picture";
import "./flowchart.css";

const sample = (): Flow =>
  readFlow(
    'flowchart TD\n a(["Order arrives"]) --> b{"In stock?"}\n b -->|"yes"| c["Pack it"]\n b -->|"no"| d["Order more"]\n d -.-> b\n c --> e(["Send it"])',
  )!.flow;

const saved = fileStore<Flow>("flowchart", (value) => cleanFlow(value) ?? sample(), () => ({ ...sample(), steps: [], arrows: [] }));

function useMeasure(): Measure | undefined {
  return useMemo(() => {
    const context = document.createElement("canvas").getContext("2d");
    if (!context) return undefined;
    const family = getComputedStyle(document.body).fontFamily;
    return (text, size) => {
      context.font = `${size}px ${family}`;
      return context.measureText(text).width;
    };
  }, []);
}

const shapeName = (shape: Shape) => SHAPES.find((one) => one.id === shape)!.name;
const hexOf = (tint?: Tint) => TINTS.find((one) => one.id === tint)?.hex;

interface Editing {
  id: string;
  text: string;
}
/** The words being typed, shared with the shape or arrow that holds the box. */
const Edit = createContext<{ editing: Editing | null; type: (text: string) => void; finish: (keep: boolean) => void }>({ editing: null, type: () => {}, finish: () => {} });

function Words({ label }: { label: string }) {
  const { editing, type, finish } = useContext(Edit);
  return (
    <textarea
      className="fc-edit nodrag nopan nowheel"
      aria-label={label}
      autoFocus
      rows={Math.min(6, editing!.text.split("\n").length)}
      maxLength={MOST_LABEL}
      value={editing!.text}
      onFocus={(event) => event.target.select()}
      onChange={(event) => type(event.target.value)}
      onBlur={() => finish(true)}
      onKeyDown={(event) => {
        event.stopPropagation();
        if (event.nativeEvent.isComposing) return;
        if ((event.key === "Enter" && !event.shiftKey) || event.key === "Escape" || event.key === "Tab") {
          event.preventDefault();
          finish(event.key !== "Escape");
        }
      }}
    />
  );
}

const SIDES = [
  ["t", Position.Top],
  ["r", Position.Right],
  ["b", Position.Bottom],
  ["l", Position.Left],
] as const;

type StepNode = Node<{ step: Sized }, "step">;
function StepShape({ data: { step } }: NodeProps<StepNode>) {
  const { editing } = useContext(Edit);
  const { outline, inner } = shapePath(step.shape, step.width, step.height);
  return (
    <div className="fc-step" style={{ width: step.width, height: step.height, "--tint": hexOf(step.tint) ?? "var(--muted)" } as CSSProperties} data-tint={step.tint}>
      <svg width={step.width} height={step.height} aria-hidden="true">
        <path className="fc-outline" d={outline} />
        {step.tint && <path className="fc-wash" d={outline} />}
        {inner && <path className="fc-inner" d={inner} />}
      </svg>
      {editing?.id === step.id ? (
        <Words label="Step text" />
      ) : (
        <span className="fc-words" style={{ lineHeight: `${LINE_HEIGHT}px`, paddingTop: step.shape === "database" ? 10 : 0 }}>
          {step.lines.map((line, i) => (
            <span key={i}>{line || " "}</span>
          ))}
        </span>
      )}
      {SIDES.map(([id, side]) => (
        <Handle key={id} id={id} type="source" position={side} />
      ))}
    </div>
  );
}

type FlowEdge = Edge<{ path: string; x: number; y: number; label: string; dashed: boolean; tip: string }, "arrow">;
function ArrowLine({ id, data, selected }: EdgeProps<FlowEdge>) {
  const { editing } = useContext(Edit);
  const open = editing?.id === id;
  return (
    <>
      <BaseEdge id={id} path={data!.path} markerEnd={`url(#${data!.tip})`} interactionWidth={24} style={data!.dashed ? { strokeDasharray: "6 5" } : undefined} />
      {(open || data!.label) && (
        <EdgeLabelRenderer>
          <div className={selected ? "fc-label nodrag nopan selected" : "fc-label nodrag nopan"} style={{ transform: `translate(-50%, -50%) translate(${data!.x}px, ${data!.y}px)` }}>
            {open ? <Words label="Arrow label" /> : data!.label}
          </div>
        </EdgeLabelRenderer>
      )}
    </>
  );
}

const nodeTypes = { step: StepShape };
const edgeTypes = { arrow: ArrowLine };

export default function Flowchart(props: ViewProps) {
  return (
    <ReactFlowProvider>
      <Editor {...props} />
    </ReactFlowProvider>
  );
}

type Changes = Parameters<NonNullable<ComponentProps<typeof ReactFlow>["onNodesChange"]>>[0];
type EdgeChanges = Parameters<NonNullable<ComponentProps<typeof ReactFlow>["onEdgesChange"]>>[0];

function Editor({ onBench }: ViewProps) {
  const flow = useSyncExternalStore(saved.subscribe, saved.get, saved.get);
  const [past, setPast] = useState<Flow[]>([]);
  const [future, setFuture] = useState<Flow[]>([]);
  const [selected, setSelected] = useState<ReadonlySet<string>>(new Set());
  const [editing, setEditing] = useState<Editing | null>(null);
  const [text, setText] = useState<string | null>(null);
  const [broken, setBroken] = useState(false);
  const [format, setFormat] = useState<string>("png");
  const area = useRef<HTMLDivElement>(null);
  const dragging = useRef(false);
  const id = useId().replace(/\W/g, "");
  const tip = `fc-tip-${id}`;
  const measure = useMeasure();
  const view = useReactFlow();

  const sized = useMemo(() => new Map(flow.steps.map((step) => [step.id, sizeOf(step, measure)])), [flow.steps, measure]);
  const nodes = useMemo<StepNode[]>(
    () =>
      flow.steps.map((step) => {
        const box = sized.get(step.id)!;
        const size = { width: box.width, height: box.height };
        return { id: step.id, type: "step", position: { x: step.x, y: step.y }, data: { step: box }, ...size, measured: size, selected: selected.has(step.id), ariaLabel: `${shapeName(step.shape)}: ${step.text || "empty"}` };
      }),
    [flow.steps, sized, selected],
  );
  const edges = useMemo<FlowEdge[]>(
    () =>
      flow.arrows.map((arrow) => {
        const from = sized.get(arrow.from)!;
        const to = sized.get(arrow.to)!;
        return {
          id: arrow.id,
          type: "arrow",
          source: arrow.from,
          target: arrow.to,
          selected: selected.has(arrow.id),
          data: { ...route(from, to, flow.direction), label: arrow.label, dashed: !!arrow.dashed, tip },
          ariaLabel: `Arrow from ${from.text || "empty"} to ${to.text || "empty"}${arrow.label ? `, ${arrow.label}` : ""}`,
        };
      }),
    [flow.arrows, flow.direction, sized, selected, tip],
  );

  const chosen = flow.steps.filter((step) => selected.has(step.id));
  const chosenArrows = flow.arrows.filter((arrow) => selected.has(arrow.id));
  const any = chosen.length + chosenArrows.length > 0;

  const focus = () => area.current?.focus({ preventScroll: true });
  const sync = (next: Flow) => {
    setBroken(false);
    setText((now) => (now === null ? null : toMermaid(next)));
  };
  const record = (before: Flow) => {
    setPast((list) => [...list.slice(-99), before]);
    setFuture([]);
  };
  const change = (next: Flow, typed = false) => {
    record(saved.get());
    saved.set(next);
    if (!typed) sync(next);
  };
  const undo = () => {
    const before = past.at(-1);
    if (!before) return;
    setPast(past.slice(0, -1));
    setFuture([flow, ...future]);
    saved.set(before);
    sync(before);
  };
  const redo = () => {
    const [after, ...rest] = future;
    if (!after) return;
    setFuture(rest);
    setPast([...past, flow]);
    saved.set(after);
    sync(after);
  };

  const full = (more = 1) => {
    if (saved.get().steps.length + more <= MOST_STEPS) return false;
    toast("This chart is as large as it can be.");
    return true;
  };

  /** A new shape: joined after the chosen one, or where it was asked for, or in the middle of the view. */
  const add = (shape: Shape, at?: { x: number; y: number }, from = !at && chosen.length === 1 ? chosen[0].id : undefined) => {
    if (full()) return;
    const now = saved.get();
    const step: Step = { id: newId(), text: "", shape, x: 0, y: 0 };
    const size = sizeOf({ ...step, text: "Step" }, measure);
    const source = from ? sizeOf(now.steps.find((one) => one.id === from)!, measure) : null;
    const bounds = area.current!.getBoundingClientRect();
    let spot: { x: number; y: number };
    if (at) spot = { x: at.x - size.width / 2, y: at.y - size.height / 2 };
    else if (source) spot = now.direction === "TB" ? { x: source.x + (source.width - size.width) / 2, y: source.y + source.height + 64 } : { x: source.x + source.width + 72, y: source.y + (source.height - size.height) / 2 };
    else {
      const middle = view.screenToFlowPosition({ x: bounds.left + bounds.width / 2, y: bounds.top + bounds.height / 2 });
      spot = { x: middle.x - size.width / 2, y: middle.y - size.height / 2 };
    }
    // Never right on top of another.
    while (now.steps.some((other) => Math.abs(other.x - spot.x) < 40 && Math.abs(other.y - spot.y) < 40)) {
      if (source && now.direction === "TB") spot.x += size.width + 48;
      else spot.y += size.height + 32;
    }
    Object.assign(step, { x: Math.round(spot.x), y: Math.round(spot.y) });
    change({ ...now, steps: [...now.steps, step], arrows: from ? [...now.arrows, { id: newId("a"), from, to: step.id, label: "" }] : now.arrows });
    setSelected(new Set([step.id]));
    setEditing({ id: step.id, text: "" });
    if (!at) requestAnimationFrame(() => void view.setCenter(step.x + size.width / 2, step.y + size.height / 2, { zoom: view.getZoom(), duration: 200 }));
  };

  const finish = (keep: boolean) => {
    if (!editing) return;
    setEditing(null);
    const now = saved.get();
    const words = editing.text.trim();
    const step = now.steps.find((one) => one.id === editing.id);
    const arrow = now.arrows.find((one) => one.id === editing.id);
    if (keep && step && step.text !== words) change({ ...now, steps: now.steps.map((one) => (one === step ? { ...one, text: words } : one)) });
    if (keep && arrow && arrow.label !== words) change({ ...now, arrows: now.arrows.map((one) => (one === arrow ? { ...one, label: words } : one)) });
    // Back to the chart, unless the person has already clicked elsewhere.
    requestAnimationFrame(() => (document.activeElement === document.body || !document.activeElement) && focus());
  };
  const startEditing = (target: string) => {
    const words = flow.steps.find((one) => one.id === target)?.text ?? flow.arrows.find((one) => one.id === target)?.label;
    if (words === undefined) return;
    setSelected(new Set([target]));
    setEditing({ id: target, text: words });
  };

  const drop = () => {
    if (!any) return;
    const gone = new Set(chosen.map((step) => step.id));
    change({ ...flow, steps: flow.steps.filter((step) => !gone.has(step.id)), arrows: flow.arrows.filter((arrow) => !selected.has(arrow.id) && !gone.has(arrow.from) && !gone.has(arrow.to)) });
    setSelected(new Set());
    focus();
  };
  const duplicate = () => {
    if (!chosen.length || full(chosen.length)) return;
    const ids = new Map(chosen.map((step) => [step.id, newId()]));
    change({
      ...flow,
      steps: [...flow.steps, ...chosen.map((step) => ({ ...step, id: ids.get(step.id)!, x: step.x + 32, y: step.y + 32 }))],
      arrows: [...flow.arrows, ...flow.arrows.filter((a) => ids.has(a.from) && ids.has(a.to)).map((a) => ({ ...a, id: newId("a"), from: ids.get(a.from)!, to: ids.get(a.to)! }))],
    });
    setSelected(new Set(ids.values()));
  };
  const restyle = (part: Partial<Step>) => change({ ...flow, steps: flow.steps.map((step) => (selected.has(step.id) ? { ...step, ...part } : step)) });
  const dash = () => {
    const dashed = !chosenArrows.every((arrow) => arrow.dashed);
    change({ ...flow, arrows: flow.arrows.map((arrow) => (selected.has(arrow.id) ? { ...arrow, dashed } : arrow)) });
  };
  const arrange = (direction = flow.direction) => {
    change(tidy({ ...flow, direction }, measure));
    requestAnimationFrame(() => void view.fitView({ maxZoom: 1, padding: 0.12, duration: 200 }));
  };
  const show = (next: Flow) => {
    change(next);
    setSelected(new Set());
    setEditing(null);
    requestAnimationFrame(() => void view.fitView({ maxZoom: 1, minZoom: 0.7, padding: 0.12 }));
  };

  const connect = (from: string, to: string) => {
    const now = saved.get();
    if (from === to || now.arrows.some((arrow) => arrow.from === from && arrow.to === to)) return;
    change({ ...now, arrows: [...now.arrows, { id: newId("a"), from, to, label: "" }] });
  };

  const pick = (changes: { id: string; selected: boolean }[]) =>
    changes.length &&
    setSelected((now) => {
      const next = new Set(now);
      for (const one of changes) {
        if (one.selected) next.add(one.id);
        else next.delete(one.id);
      }
      return next;
    });
  const onNodesChange = (changes: Changes) => {
    const list = changes.toArray();
    pick(list.filter((one) => one.type === "select"));
    const moved = new Map(list.flatMap((one) => (one.type === "position" && one.position ? [[one.id, one.position] as const] : [])));
    if (!moved.size) return;
    const now = saved.get();
    const places = now.steps.map((step) => {
      const to = moved.get(step.id);
      return to && (Math.round(to.x) !== step.x || Math.round(to.y) !== step.y) ? { ...step, x: Math.round(to.x), y: Math.round(to.y) } : step;
    });
    if (places.every((step, i) => step === now.steps[i])) return;
    // A drag is one thing to undo, recorded when it starts. Each arrow key press is its own.
    if (!dragging.current) record(now);
    saved.set({ ...now, steps: places });
  };
  const onEdgesChange = (changes: EdgeChanges) => pick(changes.toArray().filter((one) => one.type === "select"));

  const onKey = (event: ReactKey) => {
    if (editing || (event.target as Element).closest("textarea, input, button")) return;
    const command = event.ctrlKey || event.metaKey;
    const key = event.key.toLowerCase();
    if (command && key === "z") (event.shiftKey ? redo : undo)();
    else if (command && key === "y") redo();
    else if (command && key === "d") duplicate();
    else if (command && key === "a") setSelected(new Set([...flow.steps, ...flow.arrows].map((one) => one.id)));
    else if (command || event.altKey) return;
    else if ((key === "enter" || key === "f2") && chosen.length + chosenArrows.length === 1) startEditing([...selected][0]);
    else if (key === "delete" || key === "backspace") drop();
    else return;
    event.preventDefault();
    // The page's own shortcuts must not also act on these keys.
    event.stopPropagation();
  };

  const open = async (files: FileList | null) => {
    const file = files?.[0];
    if (!file) return;
    const read = file.size <= 2 * 1024 * 1024 ? readFlow(await file.text(), undefined, measure) : null;
    if (!read) return toast("That file holds no flowchart this can read. Try draw.io, Mermaid or JSON.");
    show(read.flow);
    if (read.dropped) toast(read.dropped);
  };
  const save = async () => {
    const make = (blob: Blob, extension: string) => downloadFile({ name: `flowchart.${extension}`, blob });
    if (format === "svg") return make(new Blob([flowSvg(flow, measure)], { type: "image/svg+xml" }), "svg");
    if (format === "png") {
      try {
        return make(await toPng(flowSvg(flow, measure)), "png");
      } catch {
        return toast("This chart is too large for a PNG. Save it as SVG.");
      }
    }
    const as = FLOW_FORMATS.find((one) => one.id === format)!;
    make(new Blob([writeFlow(flow, format as FlowFormat, measure)], { type: as.type }), as.extension);
  };

  return (
    <div className={onBench ? "view fc on-bench" : "view fc"}>
      <div className="fc-bar" role="toolbar" aria-label="Flowchart">
        <IconButton label="Undo" icon={Undo2} disabled={!past.length} onClick={undo} />
        <IconButton label="Redo" icon={Redo2} disabled={!future.length} onClick={redo} />
        <Button icon={LayoutGrid} variant="ghost" onClick={() => arrange()}>
          <span className="fc-word">Tidy up</span>
        </Button>
        <Button icon={ArrowDownUp} variant="ghost" title="Change direction" onClick={() => arrange(flow.direction === "TB" ? "LR" : "TB")}>
          <span className="fc-word">{flow.direction === "TB" ? "Top to bottom" : "Left to right"}</span>
        </Button>
        <span className="grow" />
        <Button
          icon={Code}
          aria-pressed={text !== null}
          variant={text === null ? "ghost" : "default"}
          onClick={() => {
            setBroken(false);
            setText(text === null ? toMermaid(flow) : null);
            // The drawing changes size, so the chart is put back in the middle of it.
            setTimeout(() => void view.fitView({ maxZoom: 1, minZoom: 0.7, padding: 0.12 }), 80);
          }}
        >
          <span className="fc-word">Text</span>
        </Button>
        <Button
          icon={Upload}
          variant="ghost"
          onClick={() => {
            const input = document.createElement("input");
            input.type = "file";
            input.accept = ".drawio,.xml,.mmd,.md,.json,.txt";
            input.onchange = () => void open(input.files);
            input.click();
          }}
        >
          <span className="fc-word">Open</span>
        </Button>
        <Button
          icon={FilePlus}
          variant="ghost"
          onClick={() => {
            const before = flow;
            show({ direction: flow.direction, steps: [], arrows: [] });
            toast("New chart", () => show(before));
          }}
        >
          <span className="fc-word">New</span>
        </Button>
        <div className="fc-save">
          <Select aria-label="Save as" value={format} onChange={(event) => setFormat(event.target.value)}>
            <option value="png">PNG picture</option>
            <option value="svg">SVG drawing</option>
            {FLOW_FORMATS.map((one) => (
              <option key={one.id} value={one.id}>
                {one.name}
              </option>
            ))}
          </Select>
          <Button variant="default" icon={Download} disabled={!flow.steps.length} onClick={save}>
            Save
          </Button>
        </div>
      </div>
      <div className="fc-body">
        {text !== null && (
          <div className="fc-text">
            <textarea
              aria-label="Mermaid text"
              spellCheck={false}
              value={text}
              onChange={(event) => {
                setText(event.target.value);
                const read = readFlow(event.target.value, saved.get(), measure);
                setBroken(!read);
                if (read && JSON.stringify(read.flow) !== JSON.stringify(saved.get())) change(read.flow, true);
              }}
            />
            <p role="status">{broken ? "Not a flowchart yet. The drawing keeps the last one that was." : "Mermaid. Changes here show on the drawing."}</p>
          </div>
        )}
        <div className="fc-stage">
          <div className="fc-shapes" role="toolbar" aria-label="Add a shape">
            {SHAPES.map((shape) => {
              const { outline, inner } = shapePath(shape.id, 56, 34);
              return (
                <button key={shape.id} type="button" aria-label={`Add ${shape.name.toLowerCase()}`} title={shape.name} onClick={() => add(shape.id)}>
                  <svg viewBox="-2 -2 60 38" width="30" height="19" aria-hidden="true">
                    <path d={shape.id === "circle" ? shapePath("circle", 34, 34).outline : outline} transform={shape.id === "circle" ? "translate(11 0)" : undefined} />
                    {inner && <path d={inner} />}
                  </svg>
                </button>
              );
            })}
          </div>
          <div
            ref={area}
            className="fc-canvas"
            tabIndex={-1}
            onKeyDown={onKey}
            onDoubleClick={(event) => {
              if ((event.target as Element).classList.contains("react-flow__pane")) add("process", view.screenToFlowPosition({ x: event.clientX, y: event.clientY }));
            }}
          >
            <svg className="fc-defs" aria-hidden="true">
              <marker id={tip} viewBox="0 0 10 10" refX="9" refY="5" markerWidth="9" markerHeight="9" markerUnits="userSpaceOnUse" orient="auto-start-reverse">
                <path d="M0 0L10 5L0 10Z" />
              </marker>
            </svg>
            <Edit value={{ editing, type: (words) => setEditing((now) => now && { ...now, text: words }), finish }}>
              <ReactFlow
                id={id}
                aria-label="Flowchart drawing"
                nodes={nodes}
                edges={edges}
                nodeTypes={nodeTypes}
                edgeTypes={edgeTypes}
                onNodesChange={onNodesChange}
                onEdgesChange={onEdgesChange}
                onNodeDragStart={() => {
                  dragging.current = true;
                  record(saved.get());
                }}
                onNodeDragStop={() => {
                  dragging.current = false;
                  sync(saved.get());
                }}
                onSelectionDragStart={() => {
                  dragging.current = true;
                  record(saved.get());
                }}
                onSelectionDragStop={() => (dragging.current = false)}
                onNodeDoubleClick={(_, node) => startEditing(node.id)}
                onEdgeDoubleClick={(_, edge) => startEditing(edge.id)}
                onConnect={(link) => connect(link.source, link.target)}
                onConnectEnd={(event, state) => {
                  // An arrow let go over empty space gets a new step at its end.
                  if (state.toNode || !state.fromNode || !(event.target as Element).classList.contains("react-flow__pane")) return;
                  const point = "changedTouches" in event ? event.changedTouches[0] : event;
                  add("process", view.screenToFlowPosition({ x: point.clientX, y: point.clientY }), state.fromNode.id);
                }}
                connectionMode={ConnectionMode.Loose}
                connectionRadius={28}
                snapToGrid
                snapGrid={[8, 8]}
                minZoom={0.2}
                maxZoom={2.5}
                fitView
                fitViewOptions={{ maxZoom: 1, minZoom: 0.7, padding: 0.12 }}
                zoomOnDoubleClick={false}
                deleteKeyCode={null}
                panOnScroll
              >
                <Background gap={24} size={1} />
              </ReactFlow>
            </Edit>
            {!flow.steps.length && <p className="fc-empty">Pick a shape above, or double-click here.</p>}
            {any && !editing && (
              <div className="fc-chosen" role="toolbar" aria-label="Chosen">
                {chosen.length > 0 && (
                  <>
                    <Select aria-label="Shape" value={chosen.every((s) => s.shape === chosen[0].shape) ? chosen[0].shape : ""} onChange={(event) => restyle({ shape: event.target.value as Shape })}>
                      {SHAPES.map((one) => (
                        <option key={one.id} value={one.id}>
                          {one.name}
                        </option>
                      ))}
                    </Select>
                    {[{ id: undefined, name: "No", hex: "transparent" }, ...TINTS].map((tint) => (
                      <button key={tint.name} type="button" className="fc-tint" aria-label={`${tint.name} colour`} aria-pressed={chosen.every((s) => s.tint === tint.id)} style={{ "--tint": tint.hex } as CSSProperties} onClick={() => restyle({ tint: tint.id })} />
                    ))}
                    <IconButton label="Duplicate" icon={Copy} onClick={duplicate} />
                  </>
                )}
                {chosenArrows.length > 0 && !chosen.length && (
                  <>
                    {chosenArrows.length === 1 && (
                      <Button variant="ghost" onClick={() => startEditing(chosenArrows[0].id)}>
                        Label
                      </Button>
                    )}
                    <Button variant="ghost" aria-pressed={chosenArrows.every((a) => a.dashed)} onClick={dash}>
                      Dashed
                    </Button>
                  </>
                )}
                {chosen.length === 1 && (
                  <Button variant="ghost" onClick={() => startEditing(chosen[0].id)}>
                    Rename
                  </Button>
                )}
                <IconButton label="Delete" icon={Trash2} onClick={drop} />
              </div>
            )}
            <div className="fc-zoom">
              <IconButton label="Zoom out" icon={ZoomOut} onClick={() => void view.zoomOut()} />
              <IconButton label="Fit the chart" icon={Maximize} onClick={() => void view.fitView({ maxZoom: 1, padding: 0.12 })} />
              <IconButton label="Zoom in" icon={ZoomIn} onClick={() => void view.zoomIn()} />
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

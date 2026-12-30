"use client";
import { fileStore } from "@/visual/workspace/files";
import { ChevronDown, ChevronUp, Download, FilePlus, Plus, Redo2, Route, Trash2, Undo2, Upload } from "lucide-react";
import { useMemo, useRef, useState, type KeyboardEvent as ReactKey, type PointerEvent as ReactPointer } from "react";
import { BAR, chart, cleanSchedule, critical, DAY_WIDTH, HEAD, isDate, MOST_TASKS, newTask, readSchedule, ROW, scheduleCsv, scheduleMermaid, scheduleSvg, toDate, today, toDay, wouldLoop, type Bar, type Scale, type Schedule, type Task } from "@/bridge/plan";
import { Button, IconButton } from "@/visual/components/controls";
import { Select } from "@/visual/components/Select";
import { Input } from "@/visual/components/ui/input";
import { downloadFile } from "@/visual/lib/output";
import { toast } from "@/visual/lib/ui";
import { useHistory } from "./history";
import { toPng } from "./picture";
import "./plan-view.css";

type Mode = "rows" | "lanes";

function sample(mode: Mode): Schedule {
  const start = toDay(today());
  const task = (id: string, title: string, lane: string, at: number, days: number, more: Partial<Task> = {}) => newTask({ id, title, lane, start: toDate(start + at), days, ...more });
  return mode === "rows"
    ? {
        name: "Workshop plan",
        tasks: [
          task("a", "Clear the space", "Prepare", 0, 4, { done: 75 }),
          task("b", "Fit new lights", "Prepare", 0, 3, { after: "a" }),
          task("c", "Sharpen tools", "Tools", 3, 5, { done: 20 }),
          task("d", "Build a stool", "Build", 5, 8, { after: "b" }),
          task("e", "Open day", "Build", 14, 0, { after: "d" }),
        ],
      }
    : {
        name: "Product roadmap",
        tasks: [
          task("a", "New editor", "Product", 0, 45, { done: 60 }),
          task("b", "Sharing", "Product", 50, 40),
          task("c", "Offline mode", "Platform", 10, 60),
          task("d", "Faster search", "Platform", 75, 30),
          task("e", "Launch", "Marketing", 92, 0),
          task("f", "Guides", "Marketing", 30, 45),
        ],
      };
}

const stores = {
  rows: fileStore<Schedule>("gantt", (value) => cleanSchedule(value) ?? sample("rows"), () => ({ ...sample("rows"), tasks: [] })),
  lanes: fileStore<Schedule>("roadmap", (value) => cleanSchedule(value) ?? sample("lanes"), () => ({ ...sample("lanes"), tasks: [] })),
};

export default function ScheduleView({ mode, onBench }: { mode: Mode; onBench?: boolean }) {
  const history = useHistory(stores[mode]);
  const schedule = history.value;
  const [scale, setScale] = useState<Scale>(mode === "rows" ? "day" : "month");
  const [selected, setSelected] = useState<string | null>(null);
  const [drag, setDrag] = useState<{ id: string; kind: "move" | "size"; x: number; days: number } | null>(null);
  const [format, setFormat] = useState("png");
  const [path, setPath] = useState(false);
  const svg = useRef<SVGSVGElement>(null);

  const shown = useMemo(() => {
    if (!drag) return schedule.tasks;
    const now = chart(schedule.tasks, scale, mode).bars.find((bar) => bar.task.id === drag.id)?.task;
    if (!now) return schedule.tasks;
    return schedule.tasks.map((task) => (task.id !== drag.id ? task : drag.kind === "move" ? { ...task, start: toDate(now.from + drag.days) } : { ...task, days: Math.max(1, task.days + drag.days) }));
  }, [schedule.tasks, drag, scale, mode]);
  const c = chart(shown, scale, mode, today(), 900);
  const task = schedule.tasks.find((one) => one.id === selected);
  const urgent = path ? critical(shown) : null;

  const set = (tasks: Task[], group = "") => history.change({ ...schedule, tasks }, group);
  const patch = (id: string, part: Partial<Task>, group = "") => set(schedule.tasks.map((one) => (one.id === id ? { ...one, ...part } : one)), group);
  const add = () => {
    if (schedule.tasks.length >= MOST_TASKS) return toast("This plan is as long as it can be.");
    const near = task ?? schedule.tasks.at(-1);
    const next = newTask({ title: "New task", lane: near?.lane ?? "", start: near?.start ?? today() });
    const at = near ? schedule.tasks.indexOf(near) + 1 : 0;
    set([...schedule.tasks.slice(0, at), next, ...schedule.tasks.slice(at)]);
    setSelected(next.id);
  };
  const remove = (id: string) => {
    set(schedule.tasks.filter((one) => one.id !== id).map((one) => (one.after === id ? { ...one, after: undefined } : one)));
    setSelected(null);
  };
  const shift = (id: string, by: number) => {
    const tasks = [...schedule.tasks];
    const at = tasks.findIndex((one) => one.id === id);
    if (at + by < 0 || at + by >= tasks.length) return;
    tasks.splice(at + by, 0, ...tasks.splice(at, 1));
    set(tasks);
  };

  const size = DAY_WIDTH[scale];
  const step = scale === "day" || scale === "week" ? 1 : 7;

  const grab = (bar: Bar, kind: "move" | "size") => (event: ReactPointer) => {
    event.stopPropagation();
    setSelected(bar.task.id);
    setDrag({ id: bar.task.id, kind, x: event.clientX, days: 0 });
    svg.current!.setPointerCapture(event.pointerId);
  };
  const moveDrag = (event: ReactPointer) => {
    if (!drag) return;
    const days = Math.round((event.clientX - drag.x) / size);
    if (days !== drag.days) setDrag({ ...drag, days });
  };
  const drop = () => {
    if (drag?.days) set(shown);
    setDrag(null);
  };
  const barKey = (bar: Bar) => (event: ReactKey) => {
    const way = event.key === "ArrowLeft" ? -1 : event.key === "ArrowRight" ? 1 : 0;
    if (way && event.shiftKey) patch(bar.task.id, { days: Math.max(0, bar.task.days + way * step) }, `size ${bar.task.id}`);
    else if (way) patch(bar.task.id, { start: toDate(bar.task.from + way * step) }, `move ${bar.task.id}`);
    else if (event.key === "Delete") remove(bar.task.id);
    else if (event.key === "Enter" || event.key === " ") setSelected(bar.task.id);
    else return;
    event.preventDefault();
    event.stopPropagation();
  };

  const open = () => {
    const input = document.createElement("input");
    input.type = "file";
    input.accept = ".csv,.json,.txt";
    input.onchange = async () => {
      const file = input.files?.[0];
      if (!file) return;
      const read = file.size <= 2 * 1024 * 1024 ? readSchedule(await file.text(), file.name) : null;
      if (!read) return toast("That file holds no plan this can read. Try a CSV with a Task column, or JSON saved here.");
      history.change(read);
      setSelected(null);
    };
    input.click();
  };
  const save = async () => {
    const name = schedule.name.replace(/[\\/:*?"<>|\n]+/g, " ").trim().slice(0, 60) || "plan";
    const make = (part: BlobPart, type: string, extension: string) => downloadFile({ name: `${name}.${extension}`, blob: new Blob([part], { type }) });
    if (format === "svg") return make(scheduleSvg(schedule, scale, mode), "image/svg+xml", "svg");
    if (format === "csv") return make(`\uFEFF${scheduleCsv(schedule)}`, "text/csv", "csv");
    if (format === "mermaid") return make(scheduleMermaid(schedule), "text/plain", "mmd");
    if (format === "json") return make(JSON.stringify(schedule, null, 2), "application/json", "json");
    try {
      downloadFile({ name: `${name}.png`, blob: await toPng(scheduleSvg(schedule, scale, mode)) });
    } catch {
      toast("This plan is too long for a PNG. Save it as SVG, or pick a longer scale.");
    }
  };

  return (
    <div
      className={onBench ? "view sch on-bench" : "view sch"}
      onKeyDown={(event) => {
        if ((event.target as Element).closest("input, textarea")) return;
        const command = event.ctrlKey || event.metaKey;
        const key = event.key.toLowerCase();
        if (command && key === "z") (event.shiftKey ? history.redo : history.undo)();
        else if (command && key === "y") history.redo();
        else return;
        event.preventDefault();
        event.stopPropagation();
      }}
    >
      <div className="sch-bar" role="toolbar" aria-label="Plan">
        <Input className="sch-name" aria-label="Plan name" maxLength={200} value={schedule.name} onChange={(event) => history.change({ ...schedule, name: event.target.value }, "name")} />
        <Button icon={Plus} onClick={add}>
          Add task
        </Button>
        <IconButton label="Undo" icon={Undo2} disabled={!history.canUndo} onClick={history.undo} />
        <IconButton label="Redo" icon={Redo2} disabled={!history.canRedo} onClick={history.redo} />
        {mode === "rows" && (
          <Button icon={Route} variant={path ? "default" : "ghost"} aria-pressed={path} onClick={() => setPath(!path)}>
            Critical path
          </Button>
        )}
        <span className="grow" />
        <Select aria-label="Scale" value={scale} onChange={(event) => setScale(event.target.value as Scale)}>
          <option value="day">Days</option>
          <option value="week">Weeks</option>
          <option value="month">Months</option>
          <option value="quarter">Quarters</option>
        </Select>
        <Button icon={Upload} variant="ghost" onClick={open}>
          Open
        </Button>
        <Button
          icon={FilePlus}
          variant="ghost"
          onClick={() => {
            const before = schedule;
            history.change({ name: "Untitled plan", tasks: [] });
            setSelected(null);
            toast("New plan", () => history.change(before));
          }}
        >
          New
        </Button>
        <div className="sch-save">
          <Select aria-label="Save as" value={format} onChange={(event) => setFormat(event.target.value)}>
            <option value="png">PNG picture</option>
            <option value="svg">SVG drawing</option>
            <option value="csv">CSV table</option>
            <option value="mermaid">Mermaid</option>
            <option value="json">JSON</option>
          </Select>
          <Button variant="default" icon={Download} onClick={save}>
            Save
          </Button>
        </div>
      </div>

      <div className="sch-chart">
        {mode === "rows" ? (
          <ol className="sch-names" aria-label="Tasks" style={{ paddingTop: HEAD }}>
            {schedule.tasks.map((one) => (
              <li key={one.id} style={{ height: ROW }} data-selected={one.id === selected || undefined}>
                <Input aria-label="Task name" maxLength={200} value={one.title} onFocus={() => setSelected(one.id)} onChange={(event) => patch(one.id, { title: event.target.value }, `title ${one.id}`)} />
              </li>
            ))}
          </ol>
        ) : (
          <div className="sch-names lanes" style={{ height: c.height }}>
            {c.lanes.map((lane) => (
              <div key={lane.name} style={{ top: lane.y, height: lane.height }}>
                {lane.name || "No lane"}
              </div>
            ))}
          </div>
        )}
        <div className="sch-scroll" tabIndex={0} role="group" aria-label="Timeline">
          <svg ref={svg} width={c.width} height={c.height} onPointerMove={moveDrag} onPointerUp={drop} onPointerCancel={() => setDrag(null)}>
            {c.ticks.map((tick) => (
              <g key={tick.x} aria-hidden="true">
                <path className="sch-grid" d={`M${tick.x} ${HEAD - 8}V${c.height}`} />
                <text className="sch-tick" x={tick.x + 4} y={20}>
                  {tick.label}
                </text>
              </g>
            ))}
            {c.lanes.map((lane) => (
              <path key={lane.name} className="sch-grid" d={`M0 ${lane.y + lane.height}H${c.width}`} />
            ))}
            {c.today !== null && <path className="sch-today" d={`M${c.today} ${HEAD - 8}V${c.height}`} />}
            {c.links.map((path) => (
              <path key={path} className="sch-link" d={path} />
            ))}
            {c.bars.map((bar) => {
              const { task: one } = bar;
              const label = `${one.title || "Task with no name"}, ${toDate(one.from)}, ${one.days ? `${one.days} days` : "milestone"}${urgent?.has(one.id) ? ", on the critical path" : ""}. Arrows move it, Shift and arrows change how long it takes.`;
              return (
                <g
                  key={one.id}
                  className={!urgent ? "sch-item" : urgent.has(one.id) ? "sch-item critical" : "sch-item slack"}
                  role="button"
                  tabIndex={0}
                  aria-label={label}
                  aria-pressed={one.id === selected}
                  onFocus={() => setSelected(one.id)}
                  onKeyDown={barKey(bar)}
                  onPointerDown={grab(bar, "move")}
                >
                  {one.days ? (
                    <>
                      <rect className="sch-rest" x={bar.x} y={bar.y} width={bar.width} height={BAR} rx={4} style={{ fill: bar.color }} />
                      <rect x={bar.x} y={bar.y} width={(bar.width * one.done) / 100} height={BAR} rx={4} style={{ fill: bar.color }} />
                      {mode === "lanes" && bar.width > 30 && (
                        <text className="sch-inside" x={bar.x + 8} y={bar.y + 15}>
                          {one.title.slice(0, Math.floor((bar.width - 12) / 7.2))}
                        </text>
                      )}
                      <rect className="sch-edge" x={bar.x + bar.width - 8} y={bar.y} width={12} height={BAR} onPointerDown={grab(bar, "size")} />
                    </>
                  ) : (
                    <>
                      <path d={`M${bar.x} ${bar.y}l11 11-11 11-11-11z`} style={{ fill: bar.color }} />
                      {mode === "lanes" && (
                        <text className="sch-beside" x={bar.x + 16} y={bar.y + 15}>
                          {one.title}
                        </text>
                      )}
                    </>
                  )}
                </g>
              );
            })}
          </svg>
        </div>
      </div>

      {task ? (
        <div className="sch-edit" role="group" aria-label="Chosen task">
          <label className="wide">
            Name
            <Input maxLength={200} value={task.title} onChange={(event) => patch(task.id, { title: event.target.value }, `title ${task.id}`)} />
          </label>
          <label>
            Lane
            <Input maxLength={200} value={task.lane} onChange={(event) => patch(task.id, { lane: event.target.value }, `lane ${task.id}`)} />
          </label>
          <label>
            Start
            <Input type="date" value={task.start} onChange={(event) => isDate(event.target.value) && patch(task.id, { start: event.target.value }, `start ${task.id}`)} />
          </label>
          <label>
            Days
            <Input type="number" min={0} max={3660} value={task.days} onChange={(event) => patch(task.id, { days: Math.max(0, Math.min(3660, Math.round(Number(event.target.value) || 0))) }, `days ${task.id}`)} />
          </label>
          <label>
            Done %
            <Input type="number" min={0} max={100} step={5} value={task.done} onChange={(event) => patch(task.id, { done: Math.max(0, Math.min(100, Math.round(Number(event.target.value) || 0))) }, `done ${task.id}`)} />
          </label>
          <div className="sch-field">
            <span aria-hidden="true">Starts after</span>
            <Select aria-label="Starts after" value={task.after ?? ""} onChange={(event) => patch(task.id, { after: event.target.value || undefined })}>
              <option value="">Nothing</option>
              {schedule.tasks
                .filter((one) => !wouldLoop(schedule.tasks, task.id, one.id))
                .map((one) => (
                  <option key={one.id} value={one.id}>
                    {one.title || "Task with no name"}
                  </option>
                ))}
            </Select>
          </div>
          <div className="sch-acts">
            <IconButton label="Move task up" icon={ChevronUp} disabled={schedule.tasks[0] === task} onClick={() => shift(task.id, -1)} />
            <IconButton label="Move task down" icon={ChevronDown} disabled={schedule.tasks.at(-1) === task} onClick={() => shift(task.id, 1)} />
            <IconButton label="Delete task" icon={Trash2} onClick={() => remove(task.id)} />
          </div>
        </div>
      ) : (
        <p className="sch-hint">{schedule.tasks.length ? "Choose a task to change its dates, lane or what it waits for. Drag a bar to move it, or its right end to stretch it." : "Add a task to start the plan, or open a CSV with a Task column."}</p>
      )}
    </div>
  );
}

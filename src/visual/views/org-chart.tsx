"use client";
import { fileStore } from "@/visual/workspace/files";
import { Download, FilePlus, Maximize, Redo2, Trash2, Undo2, Upload, UserPlus, Users, ZoomIn, ZoomOut } from "lucide-react";
import { useEffect, useMemo, useRef, useState, type KeyboardEvent as ReactKey } from "react";
import { CARD_H, CARD_W, cardText, cleanOrg, layoutOrg, MOST_PEOPLE, newPerson, orgCsv, orgSvg, readOrg, reportsLoop, type Org, type Person } from "@/bridge/org";
import { Button, IconButton } from "@/visual/components/controls";
import { Select } from "@/visual/components/Select";
import { Input } from "@/visual/components/ui/input";
import { downloadFile } from "@/visual/lib/output";
import { toast } from "@/visual/lib/ui";
import type { ViewProps } from ".";
import { useHistory } from "./history";
import { toPng } from "./picture";
import "./org-chart.css";

const sample = (): Org => {
  const p = (id: string, name: string, title: string, boss?: string) => ({ id, name, title, boss });
  return cleanOrg({
    name: "Workshop team",
    people: [p("a", "Asha Rao", "Workshop lead"), p("b", "Ben Ortiz", "Joinery", "a"), p("c", "Chen Wei", "Finishing", "a"), p("d", "Dana Fox", "Office", "a"), p("e", "Eli Novak", "Carpenter", "b"), p("f", "Femi Ade", "Apprentice", "b"), p("g", "Gita Shah", "Painter", "c"), p("h", "", "Polisher", "c")],
  })!;
};

const saved = fileStore<Org>("orgchart", (value) => cleanOrg(value) ?? sample(), () => ({ name: "Organisation", people: [] }));

export default function OrgChart({ onBench }: ViewProps) {
  const history = useHistory(saved);
  const org = history.value;
  const [selected, setSelected] = useState<string | null>(null);
  const [zoom, setZoom] = useState(1);
  const [format, setFormat] = useState("png");
  const scroller = useRef<HTMLDivElement>(null);
  const layout = useMemo(() => layoutOrg(org.people), [org.people]);
  const person = org.people.find((one) => one.id === selected);

  const fit = () => {
    const area = scroller.current;
    if (!area) return;
    // Never so small that the names cannot be read, above all on a phone. The top person is in the middle.
    const next = Math.max(area.clientWidth < 600 ? 0.8 : 0.5, Math.min(1, (area.clientWidth - 48) / layout.width, (area.clientHeight - 48) / layout.height));
    setZoom(next);
    const top = layout.boxes[0];
    if (top) requestAnimationFrame(() => (area.scrollLeft = (top.x + CARD_W / 2 + 24) * next - area.clientWidth / 2));
  };
  // Once, when the screen opens.
  // eslint-disable-next-line react-hooks/exhaustive-deps
  useEffect(fit, []);

  const show = (id: string) => {
    setSelected(id);
    requestAnimationFrame(() => {
      const box = scroller.current?.querySelector<SVGGElement>(`[data-person="${CSS.escape(id)}"]`);
      box?.focus({ preventScroll: true });
      box?.scrollIntoView({ block: "nearest", inline: "nearest" });
    });
  };
  const set = (people: Person[], group = "") => history.change({ ...org, people }, group);
  const patch = (part: Partial<Person>, group = "") => set(org.people.map((one) => (one.id === selected ? { ...one, ...part } : one)), group);
  const add = (boss: string | undefined) => {
    if (org.people.length >= MOST_PEOPLE) return toast("This chart is as large as it can be.");
    const next = newPerson({ boss });
    set([...org.people, next]);
    show(next.id);
  };
  const remove = () => {
    if (!person) return;
    // Their reports move up to whoever they reported to.
    set(org.people.filter((one) => one !== person).map((one) => (one.boss === person.id ? { ...one, boss: person.boss } : one)));
    setSelected(null);
    toast("Removed", () => history.change(org));
  };

  const travel = (from: Person) => (event: ReactKey) => {
    const team = org.people.filter((one) => one.boss === from.boss);
    const at = team.indexOf(from);
    const to =
      event.key === "ArrowUp"
        ? org.people.find((one) => one.id === from.boss)
        : event.key === "ArrowDown"
          ? org.people.find((one) => one.boss === from.id)
          : event.key === "ArrowLeft"
            ? team[at - 1]
            : event.key === "ArrowRight"
              ? team[at + 1]
              : undefined;
    if (to) show(to.id);
    else if (event.key === "Delete") remove();
    else if (event.key === "Enter" || event.key === " ") setSelected(from.id);
    else if (!event.key.startsWith("Arrow")) return;
    event.preventDefault();
    event.stopPropagation();
  };

  const open = () => {
    const input = document.createElement("input");
    input.type = "file";
    input.accept = ".csv,.xlsx,.json,.txt";
    input.onchange = async () => {
      const file = input.files?.[0];
      if (!file) return;
      const read = file.size <= 5 * 1024 * 1024 ? readOrg(new Uint8Array(await file.arrayBuffer()), file.name) : null;
      if (!read) return toast("That file holds no chart this can read. Try a CSV or Excel table with Name, Title and Manager columns.");
      history.change(read);
      setSelected(null);
      requestAnimationFrame(() => scroller.current?.scrollTo({ left: 0, top: 0 }));
    };
    input.click();
  };
  const save = async () => {
    const name = org.name.replace(/[\\/:*?"<>|\n]+/g, " ").trim().slice(0, 60) || "org-chart";
    const make = (part: BlobPart, type: string, extension: string) => downloadFile({ name: `${name}.${extension}`, blob: new Blob([part], { type }) });
    if (format === "svg") return make(orgSvg(org), "image/svg+xml", "svg");
    if (format === "csv") return make(`\uFEFF${orgCsv(org)}`, "text/csv", "csv");
    if (format === "json") return make(JSON.stringify(org, null, 2), "application/json", "json");
    try {
      downloadFile({ name: `${name}.png`, blob: await toPng(orgSvg(org)) });
    } catch {
      toast("This chart is too large for a PNG. Save it as SVG.");
    }
  };

  return (
    <div
      className={onBench ? "view oc on-bench" : "view oc"}
      onKeyDown={(event) => {
        if ((event.target as Element).closest("input")) return;
        const command = event.ctrlKey || event.metaKey;
        const key = event.key.toLowerCase();
        if (command && key === "z") (event.shiftKey ? history.redo : history.undo)();
        else if (command && key === "y") history.redo();
        else return;
        event.preventDefault();
        event.stopPropagation();
      }}
    >
      <div className="oc-bar" role="toolbar" aria-label="Org chart">
        <Input className="oc-name" aria-label="Chart name" maxLength={120} value={org.name} onChange={(event) => history.change({ ...org, name: event.target.value }, "name")} />
        <Button icon={UserPlus} onClick={() => add(person?.id ?? org.people.find((one) => !one.boss)?.id)}>
          Add report
        </Button>
        <Button icon={Users} disabled={!person?.boss} onClick={() => add(person!.boss)}>
          Add colleague
        </Button>
        <IconButton label="Undo" icon={Undo2} disabled={!history.canUndo} onClick={history.undo} />
        <IconButton label="Redo" icon={Redo2} disabled={!history.canRedo} onClick={history.redo} />
        <span className="grow" />
        <Button icon={Upload} variant="ghost" onClick={open}>
          Open
        </Button>
        <Button
          icon={FilePlus}
          variant="ghost"
          onClick={() => {
            const before = org;
            history.change({ name: "Untitled", people: [] });
            setSelected(null);
            toast("New chart", () => history.change(before));
          }}
        >
          New
        </Button>
        <div className="oc-save">
          <Select aria-label="Save as" value={format} onChange={(event) => setFormat(event.target.value)}>
            <option value="png">PNG picture</option>
            <option value="svg">SVG drawing</option>
            <option value="csv">CSV table</option>
            <option value="json">JSON</option>
          </Select>
          <Button variant="default" icon={Download} onClick={save}>
            Save
          </Button>
        </div>
      </div>
      <div className="oc-stage">
        <div ref={scroller} className="oc-scroll" tabIndex={0} role="group" aria-label="Chart. Arrows move between people.">
          <svg width={(layout.width + 48) * zoom} height={(layout.height + 48) * zoom} viewBox={`-24 -24 ${layout.width + 48} ${layout.height + 48}`}>
            {layout.links.map((path) => (
              <path key={path} className="oc-link" d={path} />
            ))}
            {layout.boxes.map((box) => {
              const words = cardText(box.person);
              return (
                <g
                  key={box.person.id}
                  data-person={box.person.id}
                  className={box.person.name ? "oc-card" : "oc-card open"}
                  transform={`translate(${box.x} ${box.y})`}
                  role="button"
                  tabIndex={0}
                  aria-pressed={box.person.id === selected}
                  onClick={() => setSelected(box.person.id)}
                  onKeyDown={travel(box.person)}
                >
                  <rect width={CARD_W} height={CARD_H} rx={6} />
                  <text className="oc-who" x={CARD_W / 2} y={24}>
                    {words.name}
                  </text>{" "}
                  <text className="oc-title" x={CARD_W / 2} y={42}>
                    {words.title}
                  </text>
                </g>
              );
            })}
          </svg>
          {!org.people.length && <p className="oc-empty">Add the first person, or open a CSV or Excel table with Name, Title and Manager columns.</p>}
        </div>
        <div className="oc-zoom">
          <IconButton label="Zoom out" icon={ZoomOut} onClick={() => setZoom((z) => Math.max(0.3, z / 1.25))} />
          <IconButton label="Fit the chart" icon={Maximize} onClick={fit} />
          <IconButton label="Zoom in" icon={ZoomIn} onClick={() => setZoom((z) => Math.min(2, z * 1.25))} />
        </div>
      </div>
      {person ? (
        <div className="oc-edit" role="group" aria-label="Chosen person">
          <label>
            Name
            <Input maxLength={120} placeholder="Open role" value={person.name} onChange={(event) => patch({ name: event.target.value }, `name ${person.id}`)} />
          </label>
          <label>
            Title
            <Input maxLength={120} value={person.title} onChange={(event) => patch({ title: event.target.value }, `title ${person.id}`)} />
          </label>
          <div className="oc-field">
            <span aria-hidden="true">Reports to</span>
            <Select aria-label="Reports to" value={person.boss ?? ""} onChange={(event) => patch({ boss: event.target.value || undefined })}>
              <option value="">Nobody</option>
              {org.people
                .filter((one) => !reportsLoop(org.people, person.id, one.id))
                .map((one) => (
                  <option key={one.id} value={one.id}>
                    {one.name || `Open role: ${one.title}`}
                  </option>
                ))}
            </Select>
          </div>
          <IconButton label="Remove person" icon={Trash2} onClick={remove} />
        </div>
      ) : (
        <p className="oc-hint">Choose a person to change their name, title or manager. A person with no name shows as an open role.</p>
      )}
    </div>
  );
}

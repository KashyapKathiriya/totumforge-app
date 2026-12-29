"use client";
import { Input } from "@/visual/components/ui/input";
import { Textarea } from "@/visual/components/ui/textarea";
import { Download, Trash2, Undo2 } from "lucide-react";
import { useState } from "react";
import { Button } from "@/visual/components/controls";
import { downloadFile } from "@/visual/lib/output";
import type { ViewProps } from ".";
import { FileBar, Picker, read, Status, useDrops, useJob, type Picked } from "./p4files/kit";
import { Pager, PdfPage, placeOf } from "./p4files/page";
import { Select } from "@/visual/components/Select";

const KINDS = [
  ["highlight", "Highlight"],
  ["rect", "Rectangle"],
  ["ellipse", "Ellipse"],
  ["line", "Line"],
  ["arrow", "Arrow"],
  ["ink", "Freehand"],
  ["text", "Text"],
  ["note", "Note"],
] as const;
type Kind = (typeof KINDS)[number][0];
interface Mark {
  page: number;
  type: Kind;
  x: number;
  y: number;
  w: number;
  h: number;
  points?: [number, number][];
  text?: string;
  color: string;
}

function Shape({ mark, width, height }: { mark: Mark; width: number; height: number }) {
  const [x, y, w, h] = [mark.x * width, mark.y * height, mark.w * width, mark.h * height];
  const stroke = { stroke: mark.color, strokeWidth: 4, fill: "none" };
  const box = { x: Math.min(x, x + w), y: Math.min(y, y + h), width: Math.abs(w), height: Math.abs(h) };
  if (mark.type === "highlight") return <rect {...box} fill={mark.color} style={{ mixBlendMode: "multiply" }} />;
  if (mark.type === "rect") return <rect {...box} {...stroke} />;
  if (mark.type === "ellipse") return <ellipse cx={x + w / 2} cy={y + h / 2} rx={box.width / 2} ry={box.height / 2} {...stroke} />;
  if (mark.type === "line" || mark.type === "arrow") {
    const angle = Math.atan2(h, w);
    const head = [-1, 1].map((s) => `${x + w - 20 * Math.cos(angle + s * 0.45)} ${y + h - 20 * Math.sin(angle + s * 0.45)}`);
    return <path d={`M${x} ${y}l${w} ${h}${mark.type === "arrow" ? `M${head[0]}L${x + w} ${y + h}L${head[1]}` : ""}`} {...stroke} />;
  }
  if (mark.type === "ink") return <polyline points={mark.points!.map(([a, b]) => `${a * width},${b * height}`).join(" ")} {...stroke} />;
  if (mark.type === "text")
    return (
      // 14 points at 150 pixels to the inch.
      <text x={x} y={y} fill={mark.color} fontSize={29} fontFamily="Helvetica, Arial, sans-serif">
        {mark.text?.split("\n").map((line, i) => (
          <tspan key={i} x={x} dy={36}>
            {line}
          </tspan>
        ))}
      </text>
    );
  return <rect x={x} y={y} width={40} height={40} fill={mark.color} stroke="#222" />;
}

export default function PdfAnnotate({ onBench }: ViewProps) {
  const job = useJob("pdf-annotate");
  const [file, setFile] = useState<Picked | null>(null);
  const [password, setPassword] = useState("");
  const [pages, setPages] = useState(0);
  const [page, setPage] = useState(1);
  const [marks, setMarks] = useState<Mark[]>([]);
  const [kind, setKind] = useState<Kind>("highlight");
  const [color, setColor] = useState("#fde047");
  const [words, setWords] = useState("");
  const [draft, setDraft] = useState<Mark | null>(null);

  const load = async (target: Picked, pass: string) => {
    const info = read<{ pages: number }>(await job.go([target], { action: "info", password: pass }));
    if (info) setPages(info.pages);
  };
  const open = ([next]: Picked[]) => {
    setFile(next);
    setPages(0);
    setPage(1);
    setMarks([]);
    void load(next, password);
  };
  useDrops("pdf-annotate", onBench, open);
  const save = async () => {
    const output = await job.go([file!], { marks: JSON.stringify(marks), password });
    if (output?.kind === "file") downloadFile(output.file);
  };
  const needsWords = kind === "text" || kind === "note";

  return (
    <div className="view">
      {!file ? (
        <Picker
          slug="pdf-annotate"
          title="Open a PDF"
          hint="Marks are saved as ordinary PDF comments that other readers can open."
          onFiles={open}
          accept=".pdf"
        />
      ) : (
        <>
          <FileBar file={file} onClose={() => (job.stop(), setFile(null))} />
          {!pages && (
            <form
              className="pf-controls"
              onSubmit={(e) => {
                e.preventDefault();
                void load(file, password);
              }}
            >
              <label>
                Password, if the file is locked
                <Input type="password" autoComplete="off" value={password} onChange={(e) => setPassword(e.target.value)} />
              </label>
              <Button type="submit">Open</Button>
            </form>
          )}
          <Status job={job} />
          {pages > 0 && (
            <>
              <div className="pf-controls">
                <label>
                  Tool
                  <Select
                    className="input"
                    value={kind}
                    onChange={(e) => {
                      const next = e.target.value as Kind;
                      setKind(next);
                      setColor(next === "highlight" || next === "note" ? "#fde047" : "#e11d48");
                    }}
                  >
                    {KINDS.map(([value, label]) => (
                      <option key={value} value={value}>
                        {label}
                      </option>
                    ))}
                  </Select>
                </label>
                <label>
                  Color
                  <input type="color" value={color} onChange={(e) => setColor(e.target.value)} />
                </label>
                {needsWords && (
                  <label className="grow">
                    Words, then click the page
                    <Textarea className="input" rows={2} value={words} onChange={(e) => setWords(e.target.value)} />
                  </label>
                )}
              </div>
              <Pager page={page} pages={pages} onPage={setPage} />
              <PdfPage file={file} password={password} page={page} onFail={job.fail}>
                {(width, height) => (
                  <svg
                    viewBox={`0 0 ${width} ${height}`}
                    role="img"
                    aria-label={`Marks on page ${page}`}
                    onPointerDown={(e) => {
                      const [x, y] = placeOf(e);
                      const mark: Mark = { page, type: kind, x, y, w: 0, h: 0, color };
                      if (needsWords) {
                        if (words.trim()) setMarks([...marks, { ...mark, text: words }]);
                        return;
                      }
                      e.currentTarget.setPointerCapture(e.pointerId);
                      setDraft(kind === "ink" ? { ...mark, points: [[x, y]] } : mark);
                    }}
                    onPointerMove={(e) => {
                      if (!draft) return;
                      const [x, y] = placeOf(e);
                      if (draft.type === "ink") {
                        if (draft.points!.length < 4000) setDraft({ ...draft, points: [...draft.points!, [x, y]] });
                      } else setDraft({ ...draft, w: x - draft.x, h: y - draft.y });
                    }}
                    onPointerUp={() => {
                      if (draft && (draft.type === "ink" ? draft.points!.length > 1 : Math.abs(draft.w) + Math.abs(draft.h) > 0.01))
                        setMarks([...marks, draft]);
                      setDraft(null);
                    }}
                  >
                    {[...marks, ...(draft ? [draft] : [])]
                      .filter((m) => m.page === page)
                      .map((mark, i) => (
                        <Shape key={i} mark={mark} width={width} height={height} />
                      ))}
                  </svg>
                )}
              </PdfPage>
              <div className="row">
                <span className="grow caption num" role="status">
                  {marks.length} marks
                </span>
                <Button icon={Undo2} disabled={!marks.length} onClick={() => setMarks(marks.slice(0, -1))}>
                  Undo
                </Button>
                <Button icon={Trash2} disabled={!marks.length} onClick={() => setMarks([])}>
                  Clear
                </Button>
                <Button variant="default" icon={Download} disabled={!marks.length} onClick={save}>
                  Save and download
                </Button>
              </div>
            </>
          )}
        </>
      )}
    </div>
  );
}

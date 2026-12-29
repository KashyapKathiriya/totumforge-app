"use client";
import { Input } from "@/visual/components/ui/input";
import { Textarea } from "@/visual/components/ui/textarea";
import { Download, Eraser, Search, Undo2 } from "lucide-react";
import { useState } from "react";
import { Button } from "@/visual/components/controls";
import { downloadFile } from "@/visual/lib/output";
import type { ViewProps } from ".";
import { FileBar, Picker, read, Status, useDrops, useJob, type Picked } from "./p4files/kit";
import { Pager, PdfPage, placeOf } from "./p4files/page";

interface Area {
  page: number;
  x: number;
  y: number;
  w: number;
  h: number;
}
const rect = (a: [number, number], b: [number, number], page: number): Area => ({
  page,
  x: Math.min(a[0], b[0]),
  y: Math.min(a[1], b[1]),
  w: Math.abs(a[0] - b[0]),
  h: Math.abs(a[1] - b[1]),
});

export default function PdfRedact({ onBench }: ViewProps) {
  const job = useJob("pdf-redact");
  const [file, setFile] = useState<Picked | null>(null);
  const [password, setPassword] = useState("");
  const [pages, setPages] = useState(0);
  const [page, setPage] = useState(1);
  const [areas, setAreas] = useState<Area[]>([]);
  const [terms, setTerms] = useState("");
  const [matches, setMatches] = useState<Area[]>([]);
  const [drag, setDrag] = useState<{ from: [number, number]; to: [number, number] } | null>(null);
  const [facts, setFacts] = useState<string[]>([]);
  const [typed, setTyped] = useState({ page: 1, x: 10, y: 10, w: 30, h: 5 });

  const load = async (target: Picked, pass: string) => {
    const info = read<{ pages: number }>(await job.go([target], { action: "info", password: pass }));
    if (info) setPages(info.pages);
  };
  const open = ([next]: Picked[]) => {
    setFile(next);
    setPages(0);
    setPage(1);
    setAreas([]);
    setMatches([]);
    setFacts([]);
    void load(next, password);
  };
  useDrops("pdf-redact", onBench, open);
  const find = async () => {
    setMatches([]);
    const found = read<Area[]>(await job.go([file!], { action: "find", terms, password }));
    if (found) {
      setMatches(found);
      if (found.length) setPage(found[0].page);
    }
  };
  const redact = async () => {
    setFacts([]);
    const output = await job.go([file!], { action: "redact", terms, areas: JSON.stringify(areas), password });
    if (output?.kind !== "file") return;
    setFacts(output.facts);
    downloadFile(output.file);
  };

  return (
    <div className="view">
      {!file ? (
        <Picker
          slug="pdf-redact"
          title="Open a PDF"
          hint="Removed content is painted out of the page itself, not just covered."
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
              <form
                className="pf-controls"
                onSubmit={(e) => {
                  e.preventDefault();
                  void find();
                }}
              >
                <label className="grow">
                  Words to remove everywhere, one on each line
                  <Textarea className="input" rows={2} value={terms} onChange={(e) => (setTerms(e.target.value), setMatches([]))} />
                </label>
                <Button type="submit" icon={Search} disabled={!terms.trim()}>
                  Show matches
                </Button>
              </form>
              <p className="caption">Drag over the page to mark an area. A found word blacks out the whole run of text that holds it.</p>
              <Pager page={page} pages={pages} onPage={setPage} />
              <PdfPage file={file} password={password} page={page} onFail={job.fail}>
                {(width, height) => (
                  <svg
                    viewBox={`0 0 ${width} ${height}`}
                    aria-label={`Marked areas on page ${page}`}
                    role="img"
                    onPointerDown={(e) => {
                      e.currentTarget.setPointerCapture(e.pointerId);
                      const at = placeOf(e);
                      setDrag({ from: at, to: at });
                    }}
                    onPointerMove={(e) => drag && setDrag({ ...drag, to: placeOf(e) })}
                    onPointerUp={() => {
                      if (drag) {
                        const area = rect(drag.from, drag.to, page);
                        if (area.w > 0.005 && area.h > 0.003) setAreas([...areas, area]);
                      }
                      setDrag(null);
                    }}
                  >
                    {[...areas, ...matches, ...(drag ? [rect(drag.from, drag.to, page)] : [])]
                      .filter((a) => a.page === page)
                      .map((a, i) => (
                        <rect
                          key={i}
                          x={a.x * width}
                          y={a.y * height}
                          width={a.w * width}
                          height={a.h * height}
                          fill="#000"
                          fillOpacity={0.7}
                          stroke="#e11d48"
                          strokeWidth={2}
                        />
                      ))}
                  </svg>
                )}
              </PdfPage>
              <details>
                <summary>Add an area by numbers (percent of the page)</summary>
                <form
                  className="pf-controls"
                  onSubmit={(e) => {
                    e.preventDefault();
                    if (typed.w > 0 && typed.h > 0)
                      setAreas([...areas, { page: typed.page, x: typed.x / 100, y: typed.y / 100, w: typed.w / 100, h: typed.h / 100 }]);
                  }}
                >
                  {(["page", "x", "y", "w", "h"] as const).map((key) => (
                    <label key={key}>
                      {{ page: "Page", x: "From left", y: "From top", w: "Width", h: "Height" }[key]}
                      <Input
                        type="number"
                        min={key === "page" ? 1 : 0}
                        max={key === "page" ? pages : 100}
                        value={typed[key]}
                        onChange={(e) => setTyped({ ...typed, [key]: Number(e.target.value) })}
                      />
                    </label>
                  ))}
                  <Button type="submit">Add area</Button>
                </form>
              </details>
              <div className="row">
                <span className="grow caption num" role="status">
                  {areas.length} drawn areas{matches.length ? ` · ${matches.length} found places` : ""}
                </span>
                <Button icon={Undo2} disabled={!areas.length} onClick={() => setAreas(areas.slice(0, -1))}>
                  Undo
                </Button>
                <Button icon={Eraser} disabled={!areas.length} onClick={() => setAreas([])}>
                  Clear areas
                </Button>
                <Button variant="default" icon={Download} disabled={!areas.length && !terms.trim()} onClick={redact}>
                  Redact and download
                </Button>
              </div>
              {facts.length > 0 && <p role="status">{facts.join(" · ")}</p>}
              <p className="caption">
                Every page of the result is a picture, so its text can no longer be selected. Look through the result before you share it.
              </p>
            </>
          )}
        </>
      )}
    </div>
  );
}

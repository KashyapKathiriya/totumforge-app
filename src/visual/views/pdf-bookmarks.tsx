"use client";
import { ChevronDown, ChevronUp, Download, IndentDecrease, IndentIncrease, Plus, Trash2, WandSparkles } from "lucide-react";
import { useState } from "react";
import { Button, IconButton } from "@/visual/components/controls";
import { downloadFile } from "@/visual/lib/output";
import type { ViewProps } from ".";
import { FileBar, Picker, read, Status, useDrops, useJob, type Picked } from "./p4files/kit";

interface Mark {
  id: number;
  title: string;
  page: number;
  depth: number;
}
interface Read {
  pages: number;
  list: Omit<Mark, "id">[];
  lost: number;
}
let count = 0;
const withIds = (list: Omit<Mark, "id">[]) => list.map((mark) => ({ ...mark, id: ++count }));

export default function PdfBookmarks({ onBench }: ViewProps) {
  const job = useJob("pdf-bookmarks");
  const [file, setFile] = useState<Picked | null>(null);
  const [password, setPassword] = useState("");
  const [pages, setPages] = useState(0);
  const [marks, setMarks] = useState<Mark[]>([]);
  const [note, setNote] = useState("");

  const load = async (target: Picked, action: "read" | "headings") => {
    setNote("");
    const found = read<Read>(await job.go([target], { action, password }));
    if (!found) return;
    setPages(found.pages);
    setMarks(withIds(found.list));
    setNote(found.lost ? `${found.lost} bookmarks that lead nowhere in this file were left out.` : "");
  };
  const open = ([next]: Picked[]) => {
    setFile(next);
    setPages(0);
    setMarks([]);
    void load(next, "read");
  };
  useDrops("pdf-bookmarks", onBench, open);
  const save = async () => {
    const output = await job.go([file!], { bookmarks: JSON.stringify(marks), password });
    if (output?.kind === "file") downloadFile(output.file);
  };
  const change = (id: number, part: Partial<Mark>) => setMarks(marks.map((m) => (m.id === id ? { ...m, ...part } : m)));
  const move = (from: number, to: number) => {
    const next = [...marks];
    next.splice(to, 0, ...next.splice(from, 1));
    setMarks(next);
  };

  return (
    <div className="view">
      {!file ? (
        <Picker slug="pdf-bookmarks" title="Open a PDF" hint="Edit its bookmarks, or make them from headings." onFiles={open} accept=".pdf" />
      ) : (
        <>
          <FileBar file={file} onClose={() => (job.stop(), setFile(null))} />
          {!pages && (
            <form
              className="pf-controls"
              onSubmit={(e) => {
                e.preventDefault();
                void load(file, "read");
              }}
            >
              <label>
                Password, if the file is locked
                <input className="input" type="password" autoComplete="off" value={password} onChange={(e) => setPassword(e.target.value)} />
              </label>
              <Button type="submit">Open</Button>
            </form>
          )}
          <Status job={job} />
          {pages > 0 && (
            <>
              {note && <p className="caption">{note}</p>}
              <div className="row wrap">
                <Button icon={Plus} onClick={() => setMarks([...marks, ...withIds([{ title: "New bookmark", page: 1, depth: 0 }])])}>
                  Add
                </Button>
                <Button icon={WandSparkles} onClick={() => load(file, "headings")}>
                  Make from headings
                </Button>
                <span className="grow caption num" role="status">
                  {marks.length} bookmarks · {pages} pages
                </span>
                <Button variant="primary" icon={Download} onClick={save}>
                  Save and download
                </Button>
              </div>
              <ol className="pf-marks" aria-label="Bookmarks">
                {marks.map((mark, i) => (
                  <li key={mark.id} style={{ paddingInlineStart: mark.depth * 20 }}>
                    <input
                      className="input"
                      aria-label={`Title of bookmark ${i + 1}`}
                      value={mark.title}
                      onChange={(e) => change(mark.id, { title: e.target.value })}
                    />
                    <input
                      className="input num"
                      type="number"
                      min={1}
                      max={pages}
                      aria-label={`Page of bookmark ${i + 1}`}
                      value={mark.page}
                      onChange={(e) => change(mark.id, { page: Number(e.target.value) })}
                    />
                    <span className="row">
                      <IconButton
                        icon={IndentDecrease}
                        label="Move out a level"
                        disabled={!mark.depth}
                        onClick={() => change(mark.id, { depth: mark.depth - 1 })}
                      />
                      <IconButton
                        icon={IndentIncrease}
                        label="Nest under the one above"
                        disabled={!i || mark.depth > marks[i - 1].depth}
                        onClick={() => change(mark.id, { depth: mark.depth + 1 })}
                      />
                      <IconButton icon={ChevronUp} label="Move up" disabled={!i} onClick={() => move(i, i - 1)} />
                      <IconButton icon={ChevronDown} label="Move down" disabled={i === marks.length - 1} onClick={() => move(i, i + 1)} />
                      <IconButton icon={Trash2} label="Delete" onClick={() => setMarks(marks.filter((m) => m.id !== mark.id))} />
                    </span>
                  </li>
                ))}
              </ol>
            </>
          )}
        </>
      )}
    </div>
  );
}

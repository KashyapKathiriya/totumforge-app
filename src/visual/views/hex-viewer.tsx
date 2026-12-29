"use client";
import { Checkbox } from "@/visual/components/ui/checkbox";
import { Input } from "@/visual/components/ui/input";
import { ChevronLeft, ChevronRight } from "lucide-react";
import { useEffect, useState } from "react";
import { Button } from "@/visual/components/controls";
import type { ViewProps } from ".";
import { FileBar, Picker, read, Status, useDrops, useJob, type Picked } from "./p4files/kit";
import { Select } from "@/visual/components/Select";

const ROW = 16;
const PAGE = ROW * 32;
const hex = (value: number, width = 2) => value.toString(16).toUpperCase().padStart(width, "0");

/** The bytes at the chosen place, read as the usual number types. */
function inspect(bytes: Uint8Array, little: boolean): [string, string][] {
  const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  const has = (n: number) => bytes.length >= n;
  const rows: [string, string][] = [];
  const add = (label: string, size: number, value: () => unknown) => has(size) && rows.push([label, String(value())]);
  add("Unsigned 8", 1, () => view.getUint8(0));
  add("Signed 8", 1, () => view.getInt8(0));
  add("Binary", 1, () => view.getUint8(0).toString(2).padStart(8, "0"));
  add("Unsigned 16", 2, () => view.getUint16(0, little));
  add("Signed 16", 2, () => view.getInt16(0, little));
  add("Unsigned 32", 4, () => view.getUint32(0, little));
  add("Signed 32", 4, () => view.getInt32(0, little));
  add("Unsigned 64", 8, () => view.getBigUint64(0, little));
  add("Signed 64", 8, () => view.getBigInt64(0, little));
  add("Float 32", 4, () => view.getFloat32(0, little));
  add("Float 64", 8, () => view.getFloat64(0, little));
  add("Unix time", 4, () => new Date(view.getUint32(0, little) * 1000).toISOString());
  add("UTF-8 text", 1, () => new TextDecoder().decode(bytes));
  return rows;
}

export default function HexViewer({ onBench }: ViewProps) {
  const job = useJob("hex-viewer");
  const [file, setFile] = useState<Picked | null>(null);
  const [offset, setOffset] = useState(0);
  const [loaded, setLoaded] = useState<{ blob: Blob; offset: number; bytes: Uint8Array } | null>(null);
  const [at, setAt] = useState(0);
  const [little, setLittle] = useState(true);
  const [query, setQuery] = useState({ search: "", as: "text", nocase: false });
  const [found, setFound] = useState<{ hits: number[]; length: number } | null>(null);
  const [hit, setHit] = useState(0);
  const [jump, setJump] = useState("");

  const page = offset - (offset % PAGE);
  useEffect(() => {
    if (!file) return;
    let current = true;
    // Only the shown part is read, so size does not matter. A few extra bytes feed the inspector.
    void file.blob
      .slice(page, page + PAGE + ROW)
      .arrayBuffer()
      .then((buffer) => current && setLoaded({ blob: file.blob, offset: page, bytes: new Uint8Array(buffer) }));
    return () => {
      current = false;
    };
  }, [file, page]);
  const bytes = loaded && loaded.blob === file?.blob && loaded.offset === page ? loaded.bytes : new Uint8Array();

  const open = ([next]: Picked[]) => {
    job.stop();
    setFile(next);
    setOffset(0);
    setAt(0);
    setFound(null);
  };
  useDrops("hex-viewer", onBench, open);
  const go = (to: number) => {
    const safe = Math.max(0, Math.min((file?.blob.size ?? 1) - 1, to));
    setOffset(safe);
    setAt(safe);
  };
  const search = async () => {
    setFound(null);
    const result = read<{ hits: number[]; length: number }>(await job.go([file!], query));
    if (!result) return;
    setFound(result);
    setHit(0);
    if (result.hits.length) go(result.hits[0]);
  };
  const step = (by: number) => {
    const next = (hit + by + found!.hits.length) % found!.hits.length;
    setHit(next);
    go(found!.hits[next]);
  };
  const marked = (position: number) => !!found?.hits.some((start) => position >= start && position < start + found.length);
  const rows = Array.from({ length: Math.ceil(Math.min(PAGE, bytes.length) / ROW) }, (_, i) => i * ROW);

  return (
    <div className="view">
      {!file ? (
        <Picker slug="hex-viewer" title="Open any file" hint="Only the part on screen is read, so large files open at once." onFiles={open} />
      ) : (
        <>
          <FileBar file={file} onClose={() => (job.stop(), setFile(null))} />
          <form
            className="pf-controls"
            onSubmit={(event) => {
              event.preventDefault();
              void search();
            }}
          >
            <label>
              Search
              <Input className="mono" value={query.search} onChange={(e) => setQuery({ ...query, search: e.target.value })} />
            </label>
            <label>
              As
              <Select className="input" value={query.as} onChange={(e) => setQuery({ ...query, as: e.target.value })}>
                <option value="text">Text</option>
                <option value="hex">Hex bytes</option>
              </Select>
            </label>
            <label className="check">
              <Checkbox checked={query.nocase} disabled={query.as === "hex"} onCheckedChange={(checked) => setQuery({ ...query, nocase: checked })} />{" "}
              Ignore case
            </label>
            <Button type="submit" variant="default">
              Find
            </Button>
          </form>
          <form
            className="pf-controls"
            onSubmit={(event) => {
              event.preventDefault();
              const to = Number(jump.trim());
              if (Number.isInteger(to)) go(to);
            }}
          >
            <label>
              Go to offset
              <Input className="mono" placeholder="256 or 0x100" value={jump} onChange={(e) => setJump(e.target.value)} />
            </label>
            <Button type="submit">Go</Button>
          </form>
          <Status job={job} />
          {found && (
            <p className="row" role="status">
              {found.hits.length ? `Match ${hit + 1} of ${found.hits.length}${found.hits.length === 1000 ? " or more" : ""}` : "No matches"}
              {found.hits.length > 1 && (
                <>
                  <Button onClick={() => step(-1)}>Previous match</Button>
                  <Button onClick={() => step(1)}>Next match</Button>
                </>
              )}
            </p>
          )}
          <div className="pf-hex" role="group" aria-label="Bytes">
            {rows.map((row) => (
              <div key={row}>
                <span className="muted">{hex(page + row, 8)} </span>
                {Array.from(bytes.subarray(row, row + ROW), (byte, i) => {
                  const position = page + row + i;
                  return (
                    <button
                      key={i}
                      type="button"
                      className={position === at ? "on" : marked(position) ? "hit" : undefined}
                      aria-label={`Byte ${hex(byte)} at ${position}`}
                      aria-pressed={position === at}
                      tabIndex={position === at ? 0 : -1}
                      onClick={() => setAt(position)}
                      onKeyDown={(event) => {
                        const by = { ArrowLeft: -1, ArrowRight: 1, ArrowUp: -ROW, ArrowDown: ROW }[event.key];
                        if (!by) return;
                        event.preventDefault();
                        const next = position + by;
                        if (next < page || next >= page + Math.min(PAGE, bytes.length)) return;
                        setAt(next);
                        const buttons = event.currentTarget.closest(".pf-hex")!.querySelectorAll("button");
                        buttons[next - page].focus();
                      }}
                    >
                      {hex(byte)}
                    </button>
                  );
                })}
                {"    ".repeat(ROW - Math.min(ROW, bytes.length - row))}{" "}
                {Array.from(bytes.subarray(row, row + ROW), (byte, i) => (
                  <span key={i} className={marked(page + row + i) ? "hit" : undefined}>
                    {byte >= 32 && byte < 127 ? String.fromCharCode(byte) : "."}
                  </span>
                ))}
              </div>
            ))}
          </div>
          <div className="row">
            <Button icon={ChevronLeft} disabled={!page} onClick={() => go(page - PAGE)}>
              Back
            </Button>
            <span className="caption num">
              Offset {at.toLocaleString("en")} (0x{hex(at)}) of {file.blob.size.toLocaleString("en")} bytes
            </span>
            <Button icon={ChevronRight} disabled={page + PAGE >= file.blob.size} onClick={() => go(page + PAGE)}>
              Forward
            </Button>
          </div>
          <label className="row">
            <Checkbox checked={little} onCheckedChange={(checked) => setLittle(checked)} /> Little endian
          </label>
          <dl className="view-facts">
            {inspect(bytes.subarray(at - page, at - page + 8), little).map(([label, value]) => (
              <div key={label}>
                <dt>{label}</dt>
                <dd className="mono">{value}</dd>
              </div>
            ))}
          </dl>
        </>
      )}
    </div>
  );
}

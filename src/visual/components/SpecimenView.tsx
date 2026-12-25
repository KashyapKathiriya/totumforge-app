"use client";
import { ArrowRight } from "lucide-react";
import { formatBytes, type EngineFile, type ToolDeclaration } from "@/bridge";
import { cn } from "@/visual/lib/cn";
import type { Specimen } from "@/visual/lib/useSpecimen";
import { useFileUrl } from "./FilePicture";
import { DiffView } from "./DiffView";
import { Swatch, TextView } from "./OutputView";
import { ViewStill } from "@/visual/views/stills";

const LINES = 12;
const FACTS = 3;
const PAPERS = 3;
/** Longer values than this do not fit in large letters. */
const SHORT = 10;
const start = (text: string) => text.trim().split("\n").slice(0, LINES).join("\n");

function Photo({ file, output }: { file: EngineFile; output?: EngineFile }) {
  const url = useFileUrl(output?.blob ?? file.blob);
  return (
    <div className="window photo">
      {/* eslint-disable-next-line @next/next/no-img-element -- A file in memory, which the image service cannot reach. */}
      {url && <img src={url} alt="" data-drawing={!output && file.type === "image/svg+xml" ? "" : undefined} />}
      {output && (
        <p className="num">
          {formatBytes(file.blob.size)} <ArrowRight aria-hidden /> <b>{formatBytes(output.blob.size)}</b>
        </p>
      )}
    </div>
  );
}

/** Shows what a tool does, with its own sample and its own result. */
export function SpecimenView({ tool, specimen }: { tool: ToolDeclaration; specimen: Specimen | null }) {
  if (tool.layout === "view") return <ViewStill slug={tool.slug} />;
  if (!specimen) return null;
  const { output, sources } = specimen;
  const [input] = tool.inputs;
  const sample = input?.kind === "text" ? start(input.sample) : "";
  const picture = sources[0]?.type?.startsWith("image/") ? sources[0] : undefined;
  if (picture) return <Photo file={picture} output={output?.kind === "file" ? output.file : undefined} />;
  if (output?.kind === "file" && output.file.type?.startsWith("image/")) return <Photo file={output.file} />;
  if (output?.kind === "diff")
    return (
      <div className="window">
        <DiffView {...output} view="unified" />
      </div>
    );
  if (output?.kind === "text" && output.marks)
    return (
      <div className="window">
        <TextView value={start(output.value)} marks={output.marks} />
      </div>
    );
  if (output?.kind === "text" && sample && !output.value.trim().includes("\n"))
    return (
      <div className="window">
        <small>Before</small>
        <pre>{sample}</pre>
        <hr />
        <small>After</small>
        <pre>{start(output.value)}</pre>
      </div>
    );
  if (output?.kind === "text")
    return (
      <>
        <div className="window result">
          <TextView value={start(output.value)} json={output.format === "json"} />
        </div>
        {sample && (
          <div className="window sample">
            <pre>{sample}</pre>
          </div>
        )}
      </>
    );
  if (output?.kind === "record")
    return (
      <div className={cn("window record", output.rows.slice(0, FACTS).some((row) => row.value.length > SHORT) && "long")}>
        {output.swatch ? <Swatch color={output.swatch} /> : <p className="clamp">{sample}</p>}
        <dl>
          {output.rows.slice(0, FACTS).map(({ label, value }) => (
            <div key={label}>
              <dt>{label}</dt>
              <dd className="num">{value}</dd>
            </div>
          ))}
        </dl>
      </div>
    );
  return (
    <div className="papers">
      {sources.slice(0, PAPERS).map((file, i) => (
        <div key={file.name} style={{ "--i": i - (Math.min(PAPERS, sources.length) - 1) / 2 } as React.CSSProperties}>
          <b className="clip">{file.name.replace(/\.\w+$/, "").replaceAll("-", " ")}</b>
          <i />
        </div>
      ))}
    </div>
  );
}

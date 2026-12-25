"use client";
import { Download } from "lucide-react";
import { useState } from "react";
import { sampleFiles, type DiffOutput, type EngineFile } from "@/bridge";
import { Button } from "@/visual/components/controls";
import { DiffView } from "@/visual/components/DiffView";
import { useFileUrl } from "@/visual/components/FilePicture";
import { downloadFile, downloadText } from "@/visual/lib/output";
import type { ViewProps } from ".";
import { Picker, Status, useJob, type Picked } from "./p4files/kit";
import { Select } from "@/visual/components/Select";

function Picture({ file }: { file: EngineFile }) {
  const url = useFileUrl(file.blob);
  // eslint-disable-next-line @next/next/no-img-element -- A picture in memory.
  return url ? <img src={url} alt={file.name} /> : null;
}

export default function PdfCompare({ onBench }: ViewProps) {
  const job = useJob("pdf-compare");
  // On the home page there is less room, so only the first pictures are shown.
  const most = onBench ? 3 : 30;
  const [first, setFirst] = useState<Picked | null>(null);
  const [second, setSecond] = useState<Picked | null>(null);
  const [mode, setMode] = useState("text");
  const [diff, setDiff] = useState<DiffOutput | null>(null);
  const [pictures, setPictures] = useState<{ files: EngineFile[]; all: EngineFile; facts: string[] } | null>(null);

  const compare = async (a: Picked | null, b: Picked | null, how: string) => {
    setFirst(a);
    setSecond(b);
    setMode(how);
    setDiff(null);
    setPictures(null);
    if (!a || !b) return;
    const output = await job.go([a, b], { mode: how });
    if (output?.kind === "diff") setDiff(output);
    if (output?.kind === "file") setPictures({ files: output.parts ?? [output.file], all: output.file, facts: output.facts });
  };
  const sample = async () => {
    try {
      const [a, b] = await sampleFiles("pdf-compare");
      await compare(a, b, mode);
    } catch (error) {
      job.fail(error);
    }
  };

  return (
    <div className="view">
      <Picker
        slug="pdf-compare"
        title="First PDF (the older one)"
        hint={first?.name ?? "Both files stay on this device."}
        onFiles={([f]) => compare(f, second, mode)}
        accept=".pdf"
        sample={false}
      />
      <Picker
        slug="pdf-compare"
        title="Second PDF (the newer one)"
        hint={second?.name ?? "Text or the look of the pages can be compared."}
        onFiles={([f]) => compare(first, f, mode)}
        accept=".pdf"
        sample={false}
      />
      <div className="pf-controls">
        <label>
          Compare
          <Select className="input" value={mode} onChange={(e) => compare(first, second, e.target.value)}>
            <option value="text">Text</option>
            <option value="pictures">Look of the pages</option>
          </Select>
        </label>
        <Button onClick={sample}>Try a sample</Button>
      </div>
      <Status job={job} />
      {diff && (
        <>
          <p role="status">{diff.facts.join(" · ")}</p>
          {diff.patch.includes("@@") && (
            <div className="row">
              <Button icon={Download} onClick={() => downloadText(diff.patch, "changes.patch")}>
                Download patch
              </Button>
            </div>
          )}
          <DiffView {...diff} />
        </>
      )}
      {pictures && (
        <>
          <p role="status">{pictures.facts.join(" · ")}</p>
          <div className="row">
            <Button icon={Download} onClick={() => downloadFile(pictures.all)}>
              Download
            </Button>
          </div>
          <div className="pf-pictures">
            {pictures.files.slice(0, most).map((file) => (
              <Picture key={file.name} file={file} />
            ))}
          </div>
        </>
      )}
    </div>
  );
}

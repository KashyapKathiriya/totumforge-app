"use client";
import { LoaderCircle } from "lucide-react";
import { useState } from "react";
import type { EngineFile, FilesInput } from "@/bridge";
import { Button } from "@/visual/components/controls";
import { chooseFiles } from "@/visual/lib/output";

interface Props {
  input: FilesInput;
  limits?: string;
  onFiles: (files: EngineFile[]) => void;
  onSample: () => Promise<void>;
}
export function DropArea({ input, limits, onFiles, onSample }: Props) {
  const [waiting, setWaiting] = useState(false);
  return (
    <div className="empty-state">
      <div className="drop-area">
        <h2>Drop {input.label === "PDF files" ? input.label : input.label.toLowerCase()} here</h2>
        <p>{input.hint}. You can also paste.</p>
        {limits && <p className="caption">{limits}.</p>}
        <div className="row">
          <Button variant="primary" onClick={() => chooseFiles({ multiple: true, accept: input.accept.join() }, onFiles)}>
            Choose files
          </Button>
          <Button
            disabled={waiting}
            onClick={async () => {
              setWaiting(true);
              await onSample().finally(() => setWaiting(false));
            }}
          >
            {waiting && <LoaderCircle className="spin" aria-hidden />}
            {waiting ? "Making a sample" : "Try a sample"}
          </Button>
        </div>
      </div>
    </div>
  );
}

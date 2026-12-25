"use client";
import { Download } from "lucide-react";
import { useState } from "react";
import { sampleFiles } from "@/bridge";
import { Button } from "@/visual/components/controls";
import { downloadText } from "@/visual/lib/output";
import type { ViewProps } from ".";
import { Picker, read, Status, useJob, type Picked } from "./p4files/kit";

interface Compared {
  added: string[];
  removed: string[];
  changed: string[];
  moved: [string, string][];
  same: number;
}

export default function CompareFolders({ onBench }: ViewProps) {
  const job = useJob("compare-folders");
  const most = onBench ? 100 : 1000;
  const [first, setFirst] = useState<Picked[]>([]);
  const [second, setSecond] = useState<Picked[]>([]);
  const [result, setResult] = useState<Compared | null>(null);
  const [facts, setFacts] = useState<string[]>([]);

  const compare = async (a: Picked[], b: Picked[]) => {
    setFirst(a);
    setSecond(b);
    setResult(null);
    if (!a.length || !b.length) return;
    const output = await job.go([...a, ...b], { split: a.length });
    setResult(read<Compared>(output));
    setFacts(output?.facts ?? []);
  };
  const sample = async () => {
    try {
      const files = await sampleFiles("compare-folders");
      await compare(files.slice(0, 4), files.slice(4));
    } catch (error) {
      job.fail(error);
    }
  };
  const groups: [string, string[]][] = result
    ? [
        ["Added", result.added],
        ["Removed", result.removed],
        ["Changed", result.changed],
        ["Moved", result.moved.map(([from, to]) => `${from} → ${to}`)],
      ]
    : [];

  return (
    <div className="view">
      <Picker
        slug="compare-folders"
        title="First folder (the older one)"
        hint={first.length ? `${first.length} files chosen` : "Files are only read."}
        onFiles={(f) => compare(f, second)}
        folder
        multiple
        sample={false}
      />
      <Picker
        slug="compare-folders"
        title="Second folder (the newer one)"
        hint={second.length ? `${second.length} files chosen` : "Paths inside the folders are compared."}
        onFiles={(f) => compare(first, f)}
        folder
        multiple
        sample={false}
      />
      <div className="row center">
        <Button onClick={sample}>Try a sample</Button>
      </div>
      <Status job={job} />
      {result && (
        <>
          <p role="status">{facts.join(" · ")}</p>
          <div className="row">
            <Button
              icon={Download}
              onClick={() =>
                downloadText(groups.flatMap(([name, list]) => list.map((path) => `${name}\t${path}`)).join("\n") + "\n", "folder-changes.txt")
              }
            >
              Download the list
            </Button>
          </div>
          {groups
            .filter(([, list]) => list.length)
            .map(([name, list]) => (
              <section key={name}>
                <h2>
                  {name} <span className="num">{list.length}</span>
                </h2>
                <ul className="pf-path pf-scroll" tabIndex={0} aria-label={name}>
                  {list.slice(0, most).map((path, i) => (
                    <li key={i}>{path}</li>
                  ))}
                </ul>
              </section>
            ))}
        </>
      )}
    </div>
  );
}

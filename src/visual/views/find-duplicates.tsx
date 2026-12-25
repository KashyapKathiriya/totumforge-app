"use client";
import { Download } from "lucide-react";
import { useState } from "react";
import { formatBytes } from "@/bridge";
import { Button } from "@/visual/components/controls";
import { downloadText } from "@/visual/lib/output";
import type { ViewProps } from ".";
import { Picker, read, Status, useDrops, useJob, type Picked } from "./p4files/kit";

interface Group {
  size: number;
  hash: string;
  paths: string[];
}
const cell = (text: string) => `"${(/^[=+\-@\t\r]/.test(text) ? `'${text}` : text).replace(/"/g, '""')}"`;

export default function FindDuplicates({ onBench }: ViewProps) {
  const job = useJob("find-duplicates");
  const [groups, setGroups] = useState<Group[] | null>(null);
  const [facts, setFacts] = useState<string[]>([]);

  const open = async (files: Picked[]) => {
    setGroups(null);
    const output = await job.go(files);
    setGroups(read<Group[]>(output));
    setFacts(output?.facts ?? []);
  };
  useDrops("find-duplicates", onBench, (files) => void open(files));
  const save = () =>
    downloadText(
      `group,bytes,sha256,path\n${groups!.flatMap((g, i) => g.paths.map((p) => `${i + 1},${g.size},${g.hash},${cell(p)}`)).join("\n")}\n`,
      "duplicates.csv",
    );

  return (
    <div className="view">
      <Picker
        slug="find-duplicates"
        title="Choose a folder or files"
        hint="Files are only read. Nothing is ever deleted or changed."
        onFiles={open}
        folder
        multiple
      />
      <Status job={job} />
      {groups && (
        <>
          <p role="status">{facts.join(" · ")}</p>
          {groups.length > 0 && (
            <div className="row">
              <Button icon={Download} onClick={save}>
                Download CSV
              </Button>
            </div>
          )}
          <div className="pf-scroll" tabIndex={0} role="region" aria-label="Groups of files with the same content">
            <table>
              <thead>
                <tr>
                  <th>Size of each</th>
                  <th>Files with the same content</th>
                </tr>
              </thead>
              <tbody>
                {groups.slice(0, 500).map((group) => (
                  <tr key={group.hash}>
                    <td className="num">{formatBytes(group.size)}</td>
                    <td className="pf-path">
                      {group.paths.map((path, i) => (
                        <div key={i}>{path}</div>
                      ))}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </>
      )}
    </div>
  );
}

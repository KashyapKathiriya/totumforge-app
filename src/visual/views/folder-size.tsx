"use client";
import { ArrowUp, Download } from "lucide-react";
import { useState } from "react";
import { formatBytes } from "@/bridge";
import { Button } from "@/visual/components/controls";
import { downloadText } from "@/visual/lib/output";
import type { ViewProps } from ".";
import { Picker, read, Status, useDrops, useJob, type Picked } from "./p4files/kit";

interface FolderMap {
  files: { path: string; size: number }[];
  folders: Record<string, { name: string; size: number; x: number; y: number; w: number; h: number; folder: boolean }[]>;
  total: number;
  csv: string;
}

export default function FolderSize({ onBench }: ViewProps) {
  const job = useJob("folder-size");
  const [map, setMap] = useState<FolderMap | null>(null);
  const [at, setAt] = useState("");

  const open = async (files: Picked[]) => {
    setMap(null);
    setAt("");
    setMap(read<FolderMap>(await job.go(files)));
  };
  useDrops("folder-size", onBench, (files) => void open(files));
  const boxes = map?.folders[at] ?? [];

  return (
    <div className="view">
      <Picker slug="folder-size" title="Choose a folder" hint="Only names and sizes are read, on this device." onFiles={open} folder multiple />
      <Status job={job} />
      {map && (
        <>
          <div className="row">
            <Button icon={ArrowUp} disabled={!at} onClick={() => setAt(at.split("/").slice(0, -1).join("/"))}>
              Up
            </Button>
            <span className="pf-path grow" role="status">
              {at || "All files"} · {formatBytes(boxes.reduce((sum, b) => sum + b.size, 0))}
            </span>
            <Button icon={Download} onClick={() => downloadText(map.csv, "folder-sizes.csv")}>
              CSV
            </Button>
          </div>
          <svg className="pf-svg pf-tree" viewBox="0 0 1000 600" role="group" aria-label="Tree map. Larger boxes take more space.">
            {boxes.map((box) => {
              const enter = () => setAt(at ? `${at}/${box.name}` : box.name);
              const room = Math.floor((box.w - 10) / 9);
              return (
                <g
                  key={box.name}
                  {...(box.folder && {
                    role: "button",
                    tabIndex: 0,
                    "aria-label": `${box.name} ${formatBytes(box.size)}, open folder`,
                    onClick: enter,
                    onKeyDown: (e: React.KeyboardEvent) => (e.key === "Enter" || e.key === " ") && (e.preventDefault(), enter()),
                  })}
                >
                  <title>
                    {box.name}: {formatBytes(box.size)}
                  </title>
                  <rect x={box.x} y={box.y} width={box.w} height={box.h} />
                  {room > 2 && box.h > 22 && (
                    <text x={box.x + 6} y={box.y + 18}>
                      {box.name.length > room ? `${box.name.slice(0, room - 1)}…` : box.name}
                    </text>
                  )}
                  {room > 6 && box.h > 42 && (
                    <text x={box.x + 6} y={box.y + 36}>
                      {formatBytes(box.size)}
                    </text>
                  )}
                </g>
              );
            })}
          </svg>
          <h2>Largest files</h2>
          <div className="pf-scroll" tabIndex={0} role="region" aria-label="Largest files">
            <table>
              <tbody>
                {map.files.map((file) => (
                  <tr key={file.path}>
                    <td className="num">{formatBytes(file.size)}</td>
                    <td className="pf-path">{file.path}</td>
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

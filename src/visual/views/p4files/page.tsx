"use client";
import { ChevronLeft, ChevronRight } from "lucide-react";
import { useEffect, useState, type ReactNode } from "react";
import { run } from "@/bridge";
import { Button } from "@/visual/components/controls";
import { useFileUrl } from "@/visual/components/FilePicture";
import { toErrorInfo } from "@/visual/lib/useRun";
import type { Picked } from "./kit";

/** One page of a PDF as a picture, with room for a drawing layer of the same shape over it. */
export function PdfPage({
  file,
  password,
  page,
  onFail,
  children,
}: {
  file: Picked;
  password: string;
  page: number;
  onFail: (error: unknown) => void;
  /** Gets the size of the picture in its own pixels. */
  children: (width: number, height: number) => ReactNode;
}) {
  const [picture, setPicture] = useState<{ key: string; blob: Blob } | null>(null);
  const [size, setSize] = useState<[number, number] | null>(null);
  const key = `${file.name}:${file.blob.size}:${page}`;
  useEffect(() => {
    const stop = new AbortController();
    void run("pdf-to-images", { files: [file] }, { pages: String(page), dpi: "150", format: "png", password }, { signal: stop.signal })
      .then(({ output }) => {
        if (!stop.signal.aborted && output.kind === "file") setPicture({ key, blob: output.file.blob });
      })
      .catch((error) => {
        if (!stop.signal.aborted && toErrorInfo(error).code !== "cancelled") onFail(error);
      });
    return () => stop.abort();
    // The key stands for the file and page. A new onFail alone must not draw again.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key, password]);
  const url = useFileUrl(picture?.key === key ? picture.blob : undefined);
  if (!url)
    return (
      <p className="caption" role="status">
        Drawing page {page}
      </p>
    );
  return (
    <div className="pf-stage">
      {/* eslint-disable-next-line @next/next/no-img-element -- A picture in memory. */}
      <img src={url} alt={`Page ${page}`} onLoad={(e) => setSize([e.currentTarget.naturalWidth, e.currentTarget.naturalHeight])} />
      {size && children(size[0], size[1])}
    </div>
  );
}

export const Pager = ({ page, pages, onPage }: { page: number; pages: number; onPage: (page: number) => void }) => (
  <div className="row center">
    <Button icon={ChevronLeft} disabled={page <= 1} onClick={() => onPage(page - 1)}>
      Previous
    </Button>
    <span className="caption num">
      Page {page} of {pages}
    </span>
    <Button icon={ChevronRight} disabled={page >= pages} onClick={() => onPage(page + 1)}>
      Next
    </Button>
  </div>
);

/** Where the pointer is, as fractions of the drawing layer. */
export function placeOf(event: React.PointerEvent<SVGSVGElement>): [number, number] {
  const box = event.currentTarget.getBoundingClientRect();
  const clamp = (v: number) => Math.round(Math.min(1, Math.max(0, v)) * 10000) / 10000;
  return [clamp((event.clientX - box.left) / box.width), clamp((event.clientY - box.top) / box.height)];
}

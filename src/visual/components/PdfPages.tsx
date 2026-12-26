"use client";
import { FileText, Lock } from "lucide-react";
import { useEffect, useState, type ReactNode } from "react";
import { run, type EngineFile } from "@/bridge";
import { Button } from "@/visual/components/controls";
import { useFileUrl } from "@/visual/components/FilePicture";
import { cn } from "@/visual/lib/cn";
import { plural } from "@/visual/lib/plural";
import { toErrorInfo } from "@/visual/lib/useRun";

/** More pictures than this at once would make a long document slow to open. */
const STEP = 12;

// Drawn pages are kept as long as their file is, so that moving rows about does not draw them again.
const drawn = new WeakMap<Blob, Map<number, Blob>>();
const counted = new WeakMap<Blob, number>();

/** How many pages the file has, or why it cannot be shown. */
function usePageCount(file: EngineFile, password: string) {
  const [state, setState] = useState<{ blob: Blob; password: string; pages?: number; problem?: string; locked?: boolean } | null>(null);
  useEffect(() => {
    const known = counted.get(file.blob);
    const stop = new AbortController();
    void (
      known
        ? Promise.resolve(known)
        : run("pdf-redact", { files: [file] }, { action: "info", password }, { signal: stop.signal }).then(({ output }) =>
            output.kind === "text" ? (JSON.parse(output.value) as { pages: number }).pages : 0,
          )
    ).then(
      (pages) => {
        counted.set(file.blob, pages);
        if (!stop.signal.aborted) setState({ blob: file.blob, password, pages });
      },
      (error) => {
        const { code } = toErrorInfo(error);
        const locked = code.startsWith("password");
        const problem = locked ? "Type the password to see the pages." : "These pages cannot be shown.";
        if (!stop.signal.aborted) setState({ blob: file.blob, password, problem, locked });
      },
    );
    return () => stop.abort();
  }, [file, password]);
  return state?.blob === file.blob && state.password === password ? state : null;
}

/** Pictures of the wanted pages, drawn as they are first asked for. */
function usePictures(file: EngineFile, password: string, wanted: number[]) {
  const [, redraw] = useState(0);
  const key = wanted.join();
  useEffect(() => {
    const cache = drawn.get(file.blob) ?? new Map<number, Blob>();
    drawn.set(file.blob, cache);
    const missing = [...new Set(wanted)].filter((page) => !cache.has(page)).sort((a, b) => a - b);
    if (!missing.length) return;
    const stop = new AbortController();
    void run("pdf-to-images", { files: [file] }, { pages: missing.join(), dpi: "72", format: "jpeg", quality: 70, password }, { signal: stop.signal })
      .then(({ output }) => {
        if (output.kind !== "file") return;
        (output.parts ?? [output.file]).forEach((part, i) => cache.set(missing[i], part.blob));
        if (!stop.signal.aborted) redraw((n) => n + 1);
      })
      // A page that cannot be drawn stays an empty sheet. The tool itself says what is wrong when it runs.
      .catch(() => {});
    return () => stop.abort();
    // The key stands for the wanted pages.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [file, password, key]);
  return drawn.get(file.blob);
}

function Sheet({ blob, alt, turn = 0 }: { blob?: Blob; alt: string; turn?: number }) {
  const url = useFileUrl(blob);
  if (!url) return <span className="page-blank" role="img" aria-label={`${alt}, drawing`} />;
  // eslint-disable-next-line @next/next/no-img-element -- A picture in memory.
  return <img src={url} alt={alt} style={turn ? { transform: `rotate(${turn}deg)` } : undefined} />;
}

/** The first page as a small picture, for a row in a list of files. */
export function FirstPage({ file, password = "", onLocked }: { file: EngineFile; password?: string; onLocked?: () => void }) {
  const count = usePageCount(file, password);
  const pictures = usePictures(file, password, count?.pages ? [1] : []);
  const locked = !!count?.locked;
  useEffect(() => {
    if (locked) onLocked?.();
  }, [locked, onLocked]);
  if (count?.problem) {
    const Icon = locked ? Lock : FileText;
    return (
      <span className="first-page" role="img" aria-label={locked ? `${file.name} is locked` : `${file.name} cannot be shown`}>
        <Icon aria-hidden />
      </span>
    );
  }
  return (
    <span className="first-page">
      <Sheet blob={pictures?.get(1)} alt={`First page of ${file.name}`} />
    </span>
  );
}

export interface PageLook {
  selected?: boolean;
  removed?: boolean;
  /** Degrees to show the page turned by. */
  turn?: number;
  actions?: ReactNode;
}

export function PdfPages({
  file,
  password = "",
  label,
  order,
  look = () => ({}),
  onToggle,
}: {
  file: EngineFile;
  password?: string;
  /** Says which pages these are, such as "Pages of report.pdf". */
  label: string;
  /** Page numbers in the order to show them. All pages as they are when left out. */
  order?: (pages: number) => number[];
  look?: (page: number, index: number, pages: number) => PageLook;
  /** Makes each page a button that is on or off. */
  onToggle?: (page: number, pages: number) => void;
}) {
  const [shown, setShown] = useState(STEP);
  const count = usePageCount(file, password);
  const pages = count?.pages ?? 0;
  const all = order ? order(pages) : Array.from({ length: pages }, (_, i) => i + 1);
  const visible = all.slice(0, shown);
  const pictures = usePictures(file, password, visible);
  if (!count || count.problem)
    return (
      <p className="caption pages-note" role="status">
        {count?.problem ?? "Opening the pages"}
      </p>
    );
  return (
    <div className="pages-box">
      <ul className="pages" aria-label={label}>
        {visible.map((page, index) => {
          const { selected, removed, turn, actions } = look(page, index, pages);
          const sheet = <Sheet blob={pictures?.get(page)} alt={`Page ${page}`} turn={turn} />;
          return (
            <li key={`${page}-${visible.slice(0, index).filter((other) => other === page).length}`} className={cn(selected && "selected", removed && "removed")}>
              {onToggle ? (
                <button type="button" className="page-face" aria-pressed={selected} aria-label={`Page ${page}`} onClick={() => onToggle(page, pages)}>
                  {sheet}
                </button>
              ) : (
                <span className="page-face">{sheet}</span>
              )}
              <span className="caption num">{page}</span>
              {actions}
            </li>
          );
        })}
      </ul>
      {all.length > shown && (
        <Button variant="ghost" onClick={() => setShown(shown + STEP)}>
          Show more pages ({plural(all.length - shown, "page")} left)
        </Button>
      )}
    </div>
  );
}

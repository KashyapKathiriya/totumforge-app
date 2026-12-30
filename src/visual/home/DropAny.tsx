"use client";
import type { LucideIcon } from "lucide-react";
import Link from "next/link";
import { useRef, useState } from "react";
import { identify, toolsForFiles, type ToolDeclaration } from "@/bridge";
import { Glyph } from "@/visual/components/Glyph";
import { rank } from "@/visual/lib/categories";

/** Takes one or more files and lists what can be done with them. */
export function DropAny({ icon: Upload }: { icon: LucideIcon }) {
  const [state, setState] = useState<{ names: string; found: ToolDeclaration[] } | null>(null);
  const [over, setOver] = useState(false);
  const input = useRef<HTMLInputElement>(null);
  const take = async (list: FileList | null) => {
    if (!list?.length) return;
    const files = await identify([...list].map((file) => ({ name: file.name, blob: file })));
    const names = files.length === 1 ? files[0]!.name : `${files.length} files`;
    // Tools made for this kind of file come before those that take any file, and popular ones first.
    const made = (tool: ToolDeclaration) => (tool.inputs.some((input) => input.kind === "files") ? 0 : 1);
    const found = toolsForFiles(files).sort((a, b) => made(a) - made(b) || rank(a) - rank(b) || a.name.localeCompare(b.name));
    setState({ names, found: found.slice(0, 18) });
  };
  return (
    <>
      <label
        className="drop-any"
        data-over={over || undefined}
        onDragOver={(event) => {
          event.preventDefault();
          event.stopPropagation();
          setOver(true);
        }}
        onDragLeave={() => setOver(false)}
        onDrop={(event) => {
          event.preventDefault();
          event.stopPropagation();
          setOver(false);
          void take(event.dataTransfer.files);
        }}
      >
        <span className="drop-any-icon">
          <Upload aria-hidden />
        </span>
        <span className="drop-any-text">
          <b>Drop any file to see what you can do with it</b>
          <span className="tool-description">PDF, Word, Excel, images, audio and video. It stays on your device.</span>
        </span>
        <span className="drop-any-button" aria-hidden>
          Choose file
        </span>
        <input ref={input} type="file" multiple className="sr-only" onChange={(event) => void take(event.target.files)} />
      </label>
      {state && (
        <section className="drop-found" aria-live="polite" aria-label="What you can do">
          <h2>{state.found.length ? `With ${state.names} you can:` : `No tool takes ${state.names} yet.`}</h2>
          <div className="drop-chips">
            {state.found.map((tool) => (
              <Link key={tool.slug} href={`/tools/${tool.slug}`}>
                <Glyph tool={tool.slug} />
                {tool.name}
              </Link>
            ))}
          </div>
        </section>
      )}
    </>
  );
}

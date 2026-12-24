"use client";
import { ArrowRight, Star } from "lucide-react";
import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { Glyph } from "@/visual/components/Glyph";
import { Silk } from "@/visual/components/Silk";
import { SpecimenView } from "@/visual/components/SpecimenView";
import type { Job } from "@/visual/lib/categories";

import { DEFAULT_LIBRARY, isPinned, library, pin, unpin } from "@/visual/lib/library";
import { useSpecimen } from "@/visual/lib/useSpecimen";
import { useStore } from "@/visual/lib/useStore";

const MAX_LISTED = 5;

/** True once the element has been on screen. */
function useSeen<T extends Element>() {
  const element = useRef<T>(null);
  const [seen, setSeen] = useState(false);
  useEffect(() => {
    const observer = new IntersectionObserver(([entry]) => entry.isIntersecting && setSeen(true), { threshold: 0.2 });
    observer.observe(element.current!);
    return () => observer.disconnect();
  }, []);
  return [element, seen] as const;
}

/** One kind of job: its tools on one side, and a real result of the chosen one on the other. */
export function Band({ job, startAt }: { job: Job; startAt: number }) {
  const { bench } = useStore(library, null) ?? DEFAULT_LIBRARY;
  const [tool, setTool] = useState(job.tools[0]);
  const [stage, seen] = useSeen<HTMLDivElement>();
  const specimen = useSpecimen(tool, seen);
  return (
    <section className="band" id={job.id} aria-labelledby={`${job.id}-title`}>
      <div className="tell">
        <h2 id={`${job.id}-title`}>
          {job.name}. <span>{job.line}</span>
        </h2>
        <ul>
          {job.tools.slice(0, MAX_LISTED).map((other) => {
            const pinned = isPinned(other.slug, bench);
            return (
              <li key={other.slug}>
                <button type="button" aria-pressed={other === tool} onClick={() => setTool(other)}>
                  <Glyph tool={other.slug} />
                  <span>
                    <b>{other.name}</b>
                    {other.description}
                  </span>
                </button>
                <button
                  type="button"
                  className="star"
                  aria-pressed={pinned}
                  aria-label={`${other.name} on your bench`}
                  data-tip={pinned ? "Remove from bench" : "Pin to bench"}
                  onClick={() => (pinned ? unpin : pin)(other.slug)}
                >
                  <Star aria-hidden />
                </button>
              </li>
            );
          })}
          {job.tools.length > MAX_LISTED && (
            <li>
              <Link href="/tools">All {job.tools.length} tools</Link>
            </li>
          )}
        </ul>
      </div>
      <div className="showcase" ref={stage}>
        <Silk kind="waves" startAt={startAt} />
        <div className="scene" key={tool.slug} aria-hidden>
          <SpecimenView tool={tool} specimen={specimen} />
        </div>
        <Link className="button primary" href={`/tools/${tool.slug}`}>
          Use {tool.name}
          <ArrowRight aria-hidden />
        </Link>
      </div>
    </section>
  );
}

"use client";
import { ArrowRight } from "lucide-react";
import Link from "next/link";
import { useState } from "react";
import { Glyph } from "@/visual/components/Glyph";
import { Silk } from "@/visual/components/Silk";
import { SpecimenView } from "@/visual/components/SpecimenView";
import { toolsIn, type Job } from "@/visual/lib/categories";
import { cn } from "@/visual/lib/cn";
import { plural } from "@/visual/lib/plural";
import { useSeen } from "@/visual/lib/useSeen";
import { useSpecimen } from "@/visual/lib/useSpecimen";

/** One kind of job: its categories on one side, and a real result from the one pointed at on the other. */
export function Band({ job, startAt, flip }: { job: Job; startAt: number; flip: boolean }) {
  const [category, setCategory] = useState(job.categories[0]);
  const [stage, seen] = useSeen<HTMLDivElement>();
  const [tool] = toolsIn(category.id);
  const specimen = useSpecimen(tool, seen);
  return (
    <section className={cn("band", flip && "flip")} id={job.id} aria-labelledby={`${job.id}-title`}>
      <div className="tell">
        <h2 id={`${job.id}-title`}>
          {job.name}. <span>{job.line}</span>
        </h2>
        <ul>
          {job.categories.map((other) => (
            <li key={other.id} data-on={other === category || undefined}>
              <Link href={`/category/${other.id}`} onPointerEnter={() => setCategory(other)} onFocus={() => setCategory(other)}>
                <Glyph category={other.id} />
                <span>
                  <b>{other.name}</b>
                  {other.line}
                </span>
                <span className="caption num">{plural(toolsIn(other.id).length, "tool")}</span>
              </Link>
            </li>
          ))}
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

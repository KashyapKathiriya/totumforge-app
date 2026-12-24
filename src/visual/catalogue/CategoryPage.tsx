"use client";
import Link from "next/link";
import type { CategoryId, ToolDeclaration } from "@/bridge";
import { Glyph } from "@/visual/components/Glyph";
import { SpecimenView } from "@/visual/components/SpecimenView";
import { getCategory, toolsIn } from "@/visual/lib/categories";
import { useEarlyInput } from "@/visual/lib/earlyInput";
import { plural } from "@/visual/lib/plural";
import { useSpecimen } from "@/visual/lib/useSpecimen";
import { PageHead } from "./PageHead";

function ToolCard({ tool }: { tool: ToolDeclaration }) {
  const specimen = useSpecimen(tool);
  return (
    <Link href={`/tools/${tool.slug}`} className="specimen">
      <span className="specimen-text">
        <Glyph tool={tool.slug} />
        <span>
          <b>{tool.name}</b>
          <span>{tool.description}</span>
        </span>
      </span>
      <div className="showcase" aria-hidden>
        <SpecimenView tool={tool} specimen={specimen} />
      </div>
    </Link>
  );
}

export function CategoryPage({ id }: { id: CategoryId }) {
  useEarlyInput();
  const list = toolsIn(id);
  return (
    <div className="page">
      <PageHead title={`${getCategory(id).name}.`} line={`${plural(list.length, "tool")}, shown with real results.`} icon={<Glyph category={id} />} />
      <div className="specimens">
        {list.map((tool) => (
          <ToolCard key={tool.slug} tool={tool} />
        ))}
      </div>
    </div>
  );
}

"use client";
import type { CategoryId } from "@/bridge";
import { Glyph } from "@/visual/components/Glyph";
import { getCategory, toolsIn } from "@/visual/lib/categories";
import { useEarlyInput } from "@/visual/lib/earlyInput";
import { plural } from "@/visual/lib/plural";
import { PageHead } from "./PageHead";
import { ShowcaseCard } from "./ShowcaseCard";

export function CategoryPage({ id }: { id: CategoryId }) {
  useEarlyInput();
  const list = toolsIn(id);
  return (
    <div className="page">
      <PageHead title={`${getCategory(id).name}.`} line={`${plural(list.length, "tool")}, shown with real results.`} icon={<Glyph category={id} />} />
      <div className="specimens">
        {list.map((tool) => (
          <ShowcaseCard
            key={tool.slug}
            href={`/tools/${tool.slug}`}
            icon={<Glyph tool={tool.slug} />}
            name={tool.name}
            line={tool.description}
            tool={tool}
          />
        ))}
      </div>
    </div>
  );
}

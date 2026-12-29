import { buttonVariants } from "@/visual/components/ui/button";
import { ChevronRight } from "lucide-react";
import Link from "next/link";
import { getTool } from "@/bridge";
import { Glyph } from "@/visual/components/Glyph";
import { Ready } from "@/visual/components/Ready";
import { categories, getCategory } from "@/visual/lib/categories";
import { GUIDES, type Guide } from "@/visual/lib/guides";

export const GuideCards = ({ guides }: { guides: Guide[] }) => (
  <ul className="guide-cards">
    {guides.map((guide) => (
      <li key={guide.slug}>
        <Link href={`/guides/${guide.slug}`}>
          <Glyph tool={guide.tool} />
          <span className="tool-text">
            <h3>{guide.title}</h3>
            <span className="tool-description">{guide.summary}</span>
          </span>
        </Link>
      </li>
    ))}
  </ul>
);

export function GuidesPage() {
  return (
    <div className="guides-page">
      <Ready />
      <h1>Guides</h1>
      <p className="lead">Short, practical pages: one job each, with the tool one click away.</p>
      {categories.map((category) => {
        const list = GUIDES.filter((guide) => getTool(guide.tool)!.category === category.id);
        if (!list.length) return null;
        return (
          <section className="tool-group" key={category.id} aria-label={category.name}>
            <header>
              <Glyph category={category.id} />
              <h2>{category.name}</h2>
            </header>
            <GuideCards guides={list} />
          </section>
        );
      })}
    </div>
  );
}

export function GuidePage({ guide }: { guide: Guide }) {
  const tool = getTool(guide.tool)!;
  return (
    <article className="prose">
      <Ready />
      <nav className="crumbs" aria-label="Breadcrumb">
        <Link href="/guides">Guides</Link>
        <ChevronRight aria-hidden />
        <span>{getCategory(tool.category).name}</span>
      </nav>
      <h1>{guide.title}</h1>
      <p className="lead">{guide.summary}</p>
      <div className="try">
        <Glyph tool={tool.slug} />
        <span className="tool-text">
          <b>{tool.name}</b>
          <span className="tool-description">{tool.description}</span>
        </span>
        <Link className={buttonVariants({ variant: "default" })} href={`/tools/${tool.slug}`}>
          Open tool
        </Link>
      </div>
      {guide.sections.map(({ heading, text, steps, code }) => (
        <section key={heading}>
          <h2>{heading}</h2>
          {text && <p>{text}</p>}
          {steps && (
            <ol>
              {steps.map((step) => (
                <li key={step}>{step}</li>
              ))}
            </ol>
          )}
          {code && (
            <pre tabIndex={0}>
              <code>{code}</code>
            </pre>
          )}
        </section>
      ))}
    </article>
  );
}

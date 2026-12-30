import { buttonVariants } from "@/visual/components/ui/button";
import { ChevronRight, Lightbulb, TriangleAlert } from "lucide-react";
import Link from "next/link";
import { getTool } from "@/bridge";
import { Glyph } from "@/visual/components/Glyph";
import { Ready } from "@/visual/components/Ready";
import { categories, getCategory } from "@/visual/lib/categories";
import { GUIDES, readingTime, type Guide, type GuideBlock } from "@/visual/lib/guides";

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
      <p className="lead">Practical walkthroughs, one job each: the steps, real examples, the traps and the tool one click away.</p>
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

function Block({ block }: { block: GuideBlock }) {
  if ("p" in block) return <p>{block.p}</p>;
  if ("steps" in block)
    return (
      <ol className="guide-steps">
        {block.steps.map((step) => (
          <li key={step}>{step}</li>
        ))}
      </ol>
    );
  if ("list" in block)
    return (
      <ul>
        {block.list.map((item) => (
          <li key={item}>{item}</li>
        ))}
      </ul>
    );
  if ("tip" in block || "warning" in block) {
    const warning = "warning" in block;
    const Icon = warning ? TriangleAlert : Lightbulb;
    return (
      <p className="callout" data-tone={warning ? "warning" : "tip"}>
        <Icon aria-hidden />
        <span>
          <b>{warning ? "Watch out" : "Tip"}.</b> {warning ? block.warning : block.tip}
        </span>
      </p>
    );
  }
  if ("table" in block)
    return (
      <div className="guide-table" tabIndex={0} role="region" aria-label={`Table: ${block.table.head.join(", ")}`}>
        <table>
          <thead>
            <tr>
              {block.table.head.map((cell) => (
                <th key={cell} scope="col">
                  {cell}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {block.table.rows.map((row) => (
              <tr key={row.join()}>
                {row.map((cell, i) => (i ? <td key={i}>{cell}</td> : <th key={i} scope="row">{cell}</th>))}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    );
  if ("code" in block)
    return (
      <figure className="guide-code">
        {block.label && <figcaption>{block.label}</figcaption>}
        <pre tabIndex={0}>
          <code>{block.code}</code>
        </pre>
      </figure>
    );
  const { caption, inputs, output } = block.example;
  return (
    <figure className="guide-example">
      <figcaption>Example: {caption}</figcaption>
      <div>
        <span>You type</span>
        <pre tabIndex={0}>
          <code>{Object.values(inputs).join("\n\n")}</code>
        </pre>
      </div>
      <div>
        <span>You get</span>
        <pre tabIndex={0}>
          <code>{output}</code>
        </pre>
      </div>
    </figure>
  );
}

export function GuidePage({ guide }: { guide: Guide }) {
  const tool = getTool(guide.tool)!;
  const open = (
    <Link className={buttonVariants({ variant: "default" })} href={`/tools/${tool.slug}`}>
      Open tool
    </Link>
  );
  return (
    <div className="guide">
      <Ready />
      <article className="prose">
        <nav className="crumbs" aria-label="Breadcrumb">
          <Link href="/guides">Guides</Link>
          <ChevronRight aria-hidden />
          <span>{getCategory(tool.category).name}</span>
        </nav>
        <h1>{guide.title}</h1>
        <p className="lead">{guide.summary}</p>
        <p className="caption">{readingTime(guide)} minute read</p>
        <div className="try">
          <Glyph tool={tool.slug} />
          <span className="tool-text">
            <b>{tool.name}</b>
            <span className="tool-description">{tool.description}</span>
          </span>
          {open}
        </div>
        <p className="guide-intro">{guide.intro}</p>
        {guide.sections.map((section) => (
          <section key={section.id} id={section.id} aria-labelledby={`${section.id}-title`}>
            <h2 id={`${section.id}-title`}>{section.heading}</h2>
            {section.blocks.map((block, i) => (
              <Block key={i} block={block} />
            ))}
          </section>
        ))}
      </article>
      <nav className="guide-toc" aria-label="In this guide">
        <b>In this guide</b>
        <ul>
          {guide.sections.map((section) => (
            <li key={section.id}>
              <a href={`#${section.id}`}>{section.heading}</a>
            </li>
          ))}
        </ul>
      </nav>
      <section className="guide-related" aria-labelledby="related-title">
        <h2 id="related-title">Read next</h2>
        <GuideCards guides={guide.related.map((slug) => GUIDES.find((other) => other.slug === slug)!)} />
      </section>
    </div>
  );
}

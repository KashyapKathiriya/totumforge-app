"use client";
import { ArrowRight, Laptop, SlidersHorizontal, WifiOff } from "lucide-react";
import Link from "next/link";
import { getTool, tools } from "@/bridge";
import { ToolList } from "@/visual/catalogue/ToolList";
import { Glyph } from "@/visual/components/Glyph";
import { useVisible } from "@/visual/lib/visible";
import { GUIDE_LIST } from "@/visual/lib/guides/list";
import { GuideCards } from "@/visual/pages/GuideCards";

export const Categories = () => {
  const { categories, toolsIn } = useVisible();
  return (
    <section className="home-section" aria-labelledby="browse-title">
      <header>
        <h2 id="browse-title">Browse by category</h2>
        <Link href="/tools">
          All {tools.length} tools
          <ArrowRight aria-hidden />
        </Link>
      </header>
      <ul className="category-tiles">
        {categories.map(({ id, name, line }) => (
          <li key={id}>
            <Link href={`/category/${id}`}>
              <Glyph category={id} />
              <span className="tool-text">
                <b>{name}</b>
                <span className="tool-description">{line}</span>
              </span>
              <span className="count num">{toolsIn(id).length}</span>
            </Link>
          </li>
        ))}
      </ul>
    </section>
  );
};

const POPULAR = [
  "json-formatter",
  "word-counter",
  "pdf-merge",
  "image-converter",
  "color-converter",
  "password-generator",
  "qr-code-generator",
  "pdf-compress",
  "image-compressor",
  "unit-converter",
  "text-diff",
  "video-to-gif",
];
export const Popular = () => (
  <section className="home-section" aria-labelledby="popular-title">
    <header>
      <h2 id="popular-title">Popular</h2>
    </header>
    <ToolList tools={POPULAR.flatMap((slug) => getTool(slug) ?? [])} />
  </section>
);

const REASONS = [
  { icon: Laptop, title: "Runs on your device", text: "Files are processed in your browser and are not uploaded." },
  { icon: WifiOff, title: "Works offline", text: "Tools you have opened keep working without a connection." },
  { icon: SlidersHorizontal, title: "Make it yours", text: "Arrange this page, pick a look and save presets." },
];
export const Why = () => (
  <section className="home-section why" aria-label="Why TotumForge">
    {REASONS.map(({ icon: Icon, title, text }) => (
      <div key={title}>
        <Icon aria-hidden />
        <div>
          <h2>{title}</h2>
          <p>{text}</p>
        </div>
      </div>
    ))}
  </section>
);

const FEATURED = ["format-and-check-json", "shrink-a-pdf-for-email", "remove-location-from-photos"];
export const GuideTeasers = () => (
  <section className="home-section" aria-labelledby="guides-title">
    <header>
      <h2 id="guides-title">Guides</h2>
      <Link href="/guides">
        All guides
        <ArrowRight aria-hidden />
      </Link>
    </header>
    <GuideCards guides={GUIDE_LIST.filter((guide) => FEATURED.includes(guide.slug))} />
  </section>
);

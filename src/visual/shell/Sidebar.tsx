"use client";
import { BookOpen, Files, History, House, LayoutGrid, PanelLeft, SquareCode, Workflow, type LucideIcon } from "lucide-react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { Suspense, type ReactNode } from "react";
import { getTool } from "@/bridge";
import { Glyph } from "@/visual/components/Glyph";
import { useVisible } from "@/visual/lib/visible";
import { DEFAULT_LIBRARY, library } from "@/visual/lib/library";
import { useStore } from "@/visual/lib/useStore";
import { toggleSidebar } from "./toggleSidebar";

const PAGES: [string, string, LucideIcon][] = [
  ["/", "Home", House],
  ["/files", "Files", Files],
  ["/tools", "All tools", LayoutGrid],
  ["/pipelines", "Pipelines", Workflow],
  ["/custom-tools", "Custom tools", SquareCode],
  ["/history", "History", History],
  ["/guides", "Guides", BookOpen],
];
const MAX_RECENT = 4;

/** Pages that only power mode lists. CSS hides them before the first paint, so nothing jumps. */
const POWER = new Set(["/pipelines", "/custom-tools"]);

function Item({ href, name, path, children }: { href: string; name: string; path?: string; children: ReactNode }) {
  return (
    <li className={POWER.has(href) ? "power-only" : undefined}>
      {/* The title names the icon when only icons are shown. */}
      <Link href={href} title={name} aria-current={path === href ? "page" : undefined}>
        {children}
        <span className="side-label">{name}</span>
      </Link>
    </li>
  );
}

const Tools = ({ title, slugs, path }: { title: string; slugs: string[]; path?: string }) => {
  const found = slugs.flatMap((slug) => getTool(slug) ?? []);
  if (!found.length) return null;
  return (
    <>
      <h2>{title}</h2>
      <ul>
        {found.map(({ slug, name }) => (
          <Item key={slug} href={`/tools/${slug}`} name={name} path={path}>
            <Glyph tool={slug} />
          </Item>
        ))}
      </ul>
    </>
  );
};

function Contents({ path }: { path?: string }) {
  const { bench, recent } = useStore(library, null) ?? DEFAULT_LIBRARY;
  const { categories } = useVisible();
  return (
    <nav aria-label="Sidebar">
      <ul>
        {PAGES.map(([href, name, Icon]) => (
          <Item key={href} href={href} name={name} path={path}>
            <Icon aria-hidden />
          </Item>
        ))}
      </ul>
      <Tools title="Pinned" slugs={bench} path={path} />
      <Tools title="Recent" slugs={recent.filter((slug) => !bench.includes(slug)).slice(0, MAX_RECENT)} path={path} />
      <h2>Categories</h2>
      <ul>
        {categories.map(({ id, name }) => (
          <Item key={id} href={`/category/${id}`} name={name} path={path}>
            <Glyph category={id} />
          </Item>
        ))}
      </ul>
    </nav>
  );
}

/** Reading the address needs a boundary on routes that are not known in advance. */
const Current = () => <Contents path={usePathname()} />;

/** Where to go, always in view on a wide screen. It narrows to a strip of icons. */
export function Sidebar() {
  return (
    <aside className="side">
      <div>
        <Suspense fallback={<Contents />}>
          <Current />
        </Suspense>
      </div>
      <button type="button" className="side-toggle" title="Narrow or widen the sidebar" onClick={toggleSidebar}>
        <PanelLeft aria-hidden />
        <span className="side-label">Collapse</span>
      </button>
    </aside>
  );
}

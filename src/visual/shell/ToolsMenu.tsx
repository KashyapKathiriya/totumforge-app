"use client";
import { ArrowRight, ChevronDown, Search } from "lucide-react";
import Link from "next/link";
import { useEffect, useState } from "react";
import { getTool, type CategoryId } from "@/bridge";
import { Glyph } from "@/visual/components/Glyph";
import { categories, toolsIn } from "@/visual/lib/categories";
import { DEFAULT_LIBRARY, library } from "@/visual/lib/library";
import { palette } from "@/visual/lib/ui";
import { useStore } from "@/visual/lib/useStore";
import { AppIcon } from "@/visual/workspace/AppIcon";
import { APP_LIST } from "@/visual/workspace/appList";

const MAX_RECENT = 3;
const ON_PHONE = 6;

const ToolLink = ({ slug }: { slug: string }) => (
  <Link href={`/tools/${slug}`}>
    <Glyph tool={slug} />
    <span>{getTool(slug)!.name}</span>
  </Link>
);

const Elsewhere = () => (
  <>
    <Link href="/tools">All categories</Link>
    <Link href="/custom-tools" className="power-only">
      Custom tools
    </Link>
    <Link href="/history">History</Link>
  </>
);

/** Categories on the left, the tools of one of them on the right. */
function Wide() {
  const { recent } = useStore(library, null) ?? DEFAULT_LIBRARY;
  const [shown, setShown] = useState<CategoryId>(categories[0].id);
  const category = categories.find(({ id }) => id === shown)!;
  const inside = toolsIn(shown);
  return (
    <>
      <nav className="rail" aria-label="Categories">
        {categories.map(({ id, name }) => (
          <Link
            key={id}
            href={`/category/${id}`}
            data-on={id === shown || undefined}
            onFocus={() => setShown(id)}
            onMouseEnter={() => setShown(id)}
            // The right arrow steps into this category's tools, which Tab would only reach after every category.
            onKeyDown={(event) => {
              if (event.key !== "ArrowRight") return;
              event.preventDefault();
              document.querySelector<HTMLElement>("#tools-menu .panel ul a")?.focus();
            }}
          >
            <Glyph category={id} />
            <span>{name}</span>
            <small aria-hidden>{toolsIn(id).length}</small>
          </Link>
        ))}
      </nav>
      <div
        className="panel"
        onKeyDown={(event) => {
          if (event.key !== "ArrowLeft") return;
          event.preventDefault();
          document.querySelector<HTMLElement>("#tools-menu .rail [data-on]")?.focus();
        }}
      >
        <div className="head">
          <h2>
            {category.name} <span>{category.line}</span>
          </h2>
          <Link href={`/category/${shown}`}>
            View all {inside.length} <ArrowRight aria-hidden />
          </Link>
        </div>
        <ul>
          {inside.map(({ slug }) => (
            <li key={slug}>
              <ToolLink slug={slug} />
            </li>
          ))}
        </ul>
        <div className="under">
          {recent.length > 0 && <b>Recent</b>}
          {recent.slice(0, MAX_RECENT).map((slug) => (
            <ToolLink key={slug} slug={slug} />
          ))}
          <span className="ends">
            <Elsewhere />
          </span>
        </div>
      </div>
    </>
  );
}

/** One column: a category opens where it is. */
function Narrow({ onClose }: { onClose: () => void }) {
  const [shown, setShown] = useState<CategoryId | null>(null);
  return (
    <div className="stack">
      <button
        type="button"
        className="menu-search"
        onClick={() => {
          onClose();
          palette.set(true);
        }}
      >
        <Search aria-hidden />
        Search tools
      </button>
      <nav className="menu-apps" aria-label="Workspace">
        {APP_LIST.map((app) => (
          <Link key={app.id} href={`/files#app=${app.id}`} onClick={onClose}>
            <AppIcon app={app.id} />
            <span>{app.name}</span>
          </Link>
        ))}
      </nav>
      {categories.map(({ id, name }) => (
        <div key={id}>
          <button type="button" className="group" aria-expanded={id === shown} onClick={() => setShown(id === shown ? null : id)}>
            <Glyph category={id} />
            <span>{name}</span>
            <small aria-hidden>{toolsIn(id).length}</small>
            <ChevronDown aria-hidden />
          </button>
          {id === shown && (
            <ul>
              {toolsIn(id)
                .slice(0, ON_PHONE)
                .map(({ slug }) => (
                  <li key={slug}>
                    <ToolLink slug={slug} />
                  </li>
                ))}
              <li>
                <Link className="more" href={`/category/${id}`}>
                  View all {toolsIn(id).length} <ArrowRight aria-hidden />
                </Link>
              </li>
            </ul>
          )}
        </div>
      ))}
      <div className="ends">
        <Link href="/pipelines" className="power-only">
          Pipelines
        </Link>
        <Link href="/files">Files</Link>
        <Link href="/guides">Guides</Link>
        <Elsewhere />
      </div>
    </div>
  );
}

export function ToolsMenu({ onClose }: { onClose: () => void }) {
  // The menu only exists after a press, so the width of the window is known.
  const [narrow] = useState(() => window.matchMedia("(max-width: 760px)").matches);
  useEffect(() => {
    document.querySelector<HTMLElement>("#tools-menu :is(a, button)")?.focus({ preventScroll: true });
    const onPress = (event: MouseEvent) => {
      const target = event.target as Element;
      // A press on something that was just redrawn is not a press outside.
      if (!target.isConnected) return;
      if (!target.closest("#tools-menu, #menu-button") || target.closest("#tools-menu a")) onClose();
    };
    const onKey = (event: KeyboardEvent) => {
      if (event.key !== "Escape") return;
      event.preventDefault();
      onClose();
      document.getElementById("menu-button")?.focus();
    };
    // Tabbing past the end closes the menu, so it never covers what has focus.
    const onFocus = (event: FocusEvent) => {
      if (!(event.target as Element).closest("#tools-menu, #menu-button")) onClose();
    };
    document.addEventListener("click", onPress);
    document.addEventListener("keydown", onKey);
    document.addEventListener("focusin", onFocus);
    return () => {
      document.removeEventListener("click", onPress);
      document.removeEventListener("keydown", onKey);
      document.removeEventListener("focusin", onFocus);
    };
  }, [onClose]);
  return (
    <div className={narrow ? "tools-menu narrow" : "tools-menu"} id="tools-menu">
      {narrow ? <Narrow onClose={onClose} /> : <Wide />}
    </div>
  );
}

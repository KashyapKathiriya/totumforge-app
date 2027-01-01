"use client";
import { ArrowRight, FileText, FolderOpen, PenLine, Presentation, Search, Sigma, Table2, type LucideIcon } from "lucide-react";

import dynamic from "next/dynamic";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useId, useState, type KeyboardEvent } from "react";
import { getTool, tools, type ToolDeclaration } from "@/bridge";
import { Glyph } from "@/visual/components/Glyph";
import { POPULAR } from "@/visual/lib/categories";
import { useVisible } from "@/visual/lib/visible";
import { KEY_LABELS, showKeys, type KeyAction } from "@/visual/lib/keys";
import { DEFAULT_LIBRARY, library } from "@/visual/lib/library";
import type { LayoutName } from "@/visual/lib/prefs";
import { searchTools } from "@/visual/lib/ui";
import { useIsMac } from "@/visual/lib/useIsMac";
import { useStore } from "@/visual/lib/useStore";

// Loaded on the home page only: other pages fetch this module ahead of time.
const WorkspaceHome = dynamic(() => import("@/visual/workspace/WorkspaceHome").then((module) => module.WorkspaceHome));

const LIVE_RESULTS = 8;

/** A search box that lists matches under itself as you type. Enter opens the first. */
function HomeSearch({ placeholder, caret }: { placeholder: string; caret?: string }) {
  const router = useRouter();
  const { bench, recent } = useStore(library, null) ?? DEFAULT_LIBRARY;
  const [query, setQuery] = useState("");
  const [at, setAt] = useState(0);
  const list = useId();
  const found = query.trim() ? searchTools(query, tools, [...bench, ...recent]).slice(0, LIVE_RESULTS) : [];
  const open = (tool?: ToolDeclaration) => tool && router.push(`/tools/${tool.slug}`);
  const onKey = (event: KeyboardEvent) => {
    if (event.key === "ArrowDown" || event.key === "ArrowUp") {
      event.preventDefault();
      setAt((now) => Math.max(0, Math.min(found.length - 1, now + (event.key === "ArrowDown" ? 1 : -1))));
    } else if (event.key === "Enter") open(found[at]);
    else if (event.key === "Escape") setQuery("");
  };
  return (
    <div className="home-search">
      <label>
        {caret ? <span className="caret" aria-hidden>{caret}</span> : <Search aria-hidden />}
        <input
          type="search"
          value={query}
          placeholder={placeholder}
          aria-label="Search tools"
          aria-controls={query.trim() ? list : undefined}
          aria-activedescendant={found[at] ? `${list}-${at}` : undefined}
          autoComplete="off"
          spellCheck={false}
          onChange={(event) => {
            setQuery(event.target.value);
            setAt(0);
          }}
          onKeyDown={onKey}
        />
        <kbd aria-hidden>Enter</kbd>
      </label>
      {query.trim() && (
        <ul id={list} className="home-results" aria-label="Matching tools">
          {found.map((tool, i) => (
            <li key={tool.slug} id={`${list}-${i}`} data-on={i === at || undefined}>
              <Link href={`/tools/${tool.slug}`}>
                <Glyph tool={tool.slug} />
                <span className="tool-text">
                  <b>{tool.name}</b>
                  <span className="tool-description">{tool.description}</span>
                </span>
              </Link>
            </li>
          ))}
          {!found.length && <li className="home-none">Nothing matches “{query}”. Try “merge pdf”, “png to webp” or “word count”.</li>}
        </ul>
      )}
    </div>
  );
}


/* ---------- Spotlight ---------- */

/** Where a new document, sheet or deck starts. These are the same addresses the Files "New" menu uses. */
const START: { name: string; href: string; icon: LucideIcon }[] = [
  { name: "Document", href: "/edit/document#new", icon: FileText },
  { name: "Spreadsheet", href: "/edit/sheet#f=new", icon: Table2 },
  { name: "Presentation", href: "/edit/deck#f=new", icon: Presentation },
  { name: "LaTeX paper", href: "/edit/latex#f=new", icon: Sigma },
  { name: "Whiteboard", href: "/edit/board#new", icon: PenLine },
];

function SpotlightHome() {
  const { categories, toolsIn } = useVisible();
  const popular = POPULAR.slice(0, 6).flatMap((slug) => getTool(slug) ?? []);
  return (
    <div className="spot-home page">
      <section className="spot-hero">
        <h1>
          Any file job. <span>One quiet place.</span>
        </h1>
        <HomeSearch placeholder={`Search ${tools.length} tools, or type “png to webp”`} />
        <p className="spot-try">
          Popular:
          {popular.map((tool) => (
            <Link key={tool.slug} href={`/tools/${tool.slug}`}>
              {tool.name}
            </Link>
          ))}
        </p>
      </section>
      <section className="spot-start" aria-labelledby="spot-start-title">
        <h2 id="spot-start-title">Start something new</h2>
        <ul>
          {START.map(({ name, href, icon: Icon }) => (
            <li key={name}>
              <Link href={href}>
                <Icon aria-hidden />
                {name}
              </Link>
            </li>
          ))}
          <li>
            <Link href="/files">
              <FolderOpen aria-hidden />
              Your files
            </Link>
          </li>
        </ul>
      </section>
      <section className="spot-browse" aria-labelledby="spot-browse-title">
        <header>
          <h2 id="spot-browse-title">Browse {categories.length} categories</h2>
          <Link href="/tools">
            All {tools.length} tools <ArrowRight aria-hidden />
          </Link>
        </header>
        <ul className="spot-cards">
          {categories.map(({ id, name, line }) => (
            <li key={id}>
              <Link href={`/category/${id}`}>
                <span className="spot-card-top">
                  <Glyph category={id} />
                  <span className="num">{toolsIn(id).length}</span>
                </span>
                <b>{name}</b>
                <span className="tool-description">{line}</span>
              </Link>
            </li>
          ))}
        </ul>
      </section>
    </div>
  );
}

/* ---------- Console ---------- */

const SHOWN_KEYS: KeyAction[] = ["palette", "home", "tools", "theme", "help"];

function ConsoleHome() {
  const { categories, toolsIn } = useVisible();
  const { recent, keys } = useStore(library, null) ?? DEFAULT_LIBRARY;
  const mac = useIsMac();
  const last = recent.flatMap((slug) => getTool(slug) ?? []).slice(0, 6);
  const shown = last.length ? last : POPULAR.slice(0, 6).flatMap((slug) => getTool(slug) ?? []);
  return (
    <div className="console-home">
      <h1>
        Run any tool. <span>Nothing leaves this machine.</span>
      </h1>
      <p className="lead">{tools.length} tools for files, documents, data and code. Type what you want to do.</p>
      <HomeSearch caret="›" placeholder="merge pdf, png to webp, word count…" />
      <div className="console-cols">
        <section aria-labelledby="console-recent">
          <h2 id="console-recent">{last.length ? "Recent" : "Popular"}</h2>
          <ul>
            {shown.map((tool) => (
              <li key={tool.slug}>
                <Link href={`/tools/${tool.slug}`}>
                  {tool.name}
                  <span>{tool.layout === "files" ? "files" : tool.layout === "view" ? "screen" : "text"}</span>
                </Link>
              </li>
            ))}
          </ul>
        </section>
        <section aria-labelledby="console-keys" className="console-keys">
          <h2 id="console-keys">Keyboard</h2>
          <ul>
            {SHOWN_KEYS.map((action) => (
              <li key={action}>
                {KEY_LABELS[action]}
                <kbd>{showKeys(keys[action], mac)}</kbd>
              </li>
            ))}
          </ul>
        </section>
      </div>
      <ul className="console-cats" aria-label="Categories">
        {categories.map(({ id, name }) => (
          <li key={id}>
            <Link href={`/category/${id}`}>
              <span>
                <Glyph category={id} />
                <span className="num">{toolsIn(id).length}</span>
              </span>
              <b>{name}</b>
            </Link>
          </li>
        ))}
      </ul>
    </div>
  );
}

export function LayoutHome({ layout }: { layout: Exclude<LayoutName, "classic"> }) {
  if (layout === "spotlight") return <SpotlightHome />;
  if (layout === "suite") return <WorkspaceHome />;
  return <ConsoleHome />;
}

"use client";
import { ArrowRight, Search, Upload } from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useId, useRef, useState, type CSSProperties, type KeyboardEvent } from "react";
import { getTool, identify, tools, toolsForFiles, type ToolDeclaration } from "@/bridge";
import { Glyph } from "@/visual/components/Glyph";
import { categories, POPULAR, rank, toolsIn } from "@/visual/lib/categories";
import { KEY_LABELS, showKeys, type KeyAction } from "@/visual/lib/keys";
import { DEFAULT_LIBRARY, library } from "@/visual/lib/library";
import type { LayoutName } from "@/visual/lib/prefs";
import { searchTools } from "@/visual/lib/ui";
import { useIsMac } from "@/visual/lib/useIsMac";
import { useStore } from "@/visual/lib/useStore";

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

const count = (id: Parameters<typeof toolsIn>[0]) => toolsIn(id).length;

/* ---------- Spotlight ---------- */

function SpotlightHome() {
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
                  <span className="num">{count(id)}</span>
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

/* ---------- Suite ---------- */

const START = [
  { slug: "document-editor", name: "Document", art: "doc" },
  { slug: "csv-editor", name: "Spreadsheet", art: "sheet" },
  { slug: "mermaid-editor", name: "Diagram", art: "diagram" },
  { slug: "whiteboard", name: "Whiteboard", art: "board" },
  { slug: "latex-editor", name: "LaTeX", art: "tex" },
  { slug: "markdown-editor", name: "Markdown", art: "md" },
];

function Art({ kind }: { kind: string }) {
  if (kind === "doc" || kind === "md")
    return (
      <span className="art-doc" data-kind={kind}>
        <i />
        <i />
        <i />
        <i />
        <i />
      </span>
    );
  if (kind === "sheet") return <span className="art-sheet">{Array.from({ length: 16 }, (_, i) => <i key={i} />)}</span>;
  if (kind === "tex") return <span className="art-tex">∫ eˣ dx</span>;
  return (
    <svg className="art-svg" viewBox="0 0 120 80" aria-hidden>
      {kind === "diagram" ? (
        <>
          <path d="M60 40 28 20M60 40 28 60M60 40 92 18M60 40 94 56" />
          <rect x="50" y="34" width="20" height="12" rx="1" className="art-fill" />
          <rect x="14" y="15" width="22" height="9" rx="1" />
          <rect x="14" y="55" width="22" height="9" rx="1" />
          <rect x="86" y="13" width="22" height="9" rx="1" />
          <rect x="86" y="51" width="20" height="9" rx="1" />
        </>
      ) : (
        <>
          <path d="M18 56c14-38 32 14 46-24s30-6 38 18" />
          <rect x="70" y="50" width="24" height="16" className="art-note" />
        </>
      )}
    </svg>
  );
}

/** Takes one or more files and lists what can be done with them. */
function DropAny() {
  const [state, setState] = useState<{ names: string; found: ToolDeclaration[] } | null>(null);
  const [over, setOver] = useState(false);
  const input = useRef<HTMLInputElement>(null);
  const take = async (list: FileList | null) => {
    if (!list?.length) return;
    const files = await identify([...list].map((file) => ({ name: file.name, blob: file })));
    const names = files.length === 1 ? files[0]!.name : `${files.length} files`;
    // Tools made for this kind of file come before those that take any file, and popular ones first.
    const made = (tool: ToolDeclaration) => (tool.inputs.some((input) => input.kind === "files") ? 0 : 1);
    const found = toolsForFiles(files).sort((a, b) => made(a) - made(b) || rank(a) - rank(b) || a.name.localeCompare(b.name));
    setState({ names, found: found.slice(0, 18) });
  };
  return (
    <>
      <label
        className="drop-any"
        data-over={over || undefined}
        onDragOver={(event) => {
          event.preventDefault();
          event.stopPropagation();
          setOver(true);
        }}
        onDragLeave={() => setOver(false)}
        onDrop={(event) => {
          event.preventDefault();
          event.stopPropagation();
          setOver(false);
          void take(event.dataTransfer.files);
        }}
      >
        <span className="drop-any-icon">
          <Upload aria-hidden />
        </span>
        <span className="drop-any-text">
          <b>Drop any file to see what you can do with it</b>
          <span className="tool-description">PDF, Word, Excel, images, audio and video. It stays on your device.</span>
        </span>
        <span className="drop-any-button" aria-hidden>
          Choose file
        </span>
        <input ref={input} type="file" multiple className="sr-only" onChange={(event) => void take(event.target.files)} />
      </label>
      {state && (
        <section className="drop-found" aria-live="polite" aria-label="What you can do">
          <h2>{state.found.length ? `With ${state.names} you can:` : `No tool takes ${state.names} yet.`}</h2>
          <div className="drop-chips">
            {state.found.map((tool) => (
              <Link key={tool.slug} href={`/tools/${tool.slug}`}>
                <Glyph tool={tool.slug} />
                {tool.name}
              </Link>
            ))}
          </div>
        </section>
      )}
    </>
  );
}

function SuiteHome() {
  const start = START.filter(({ slug }) => getTool(slug));
  return (
    <div className="suite-home">
      <header className="suite-hello">
        <h1>Start something</h1>
        <p>An office suite and {tools.length} tools, all running in your browser.</p>
      </header>
      <ul className="suite-start" aria-label="Start a new">
        {start.map(({ slug, name, art }) => (
          <li key={slug}>
            <Link href={`/tools/${slug}`}>
              <span className="suite-paper">
                <Art kind={art} />
              </span>
              <span className="suite-start-name">
                <Glyph tool={slug} />
                {name}
              </span>
            </Link>
          </li>
        ))}
      </ul>
      <DropAny />
      <section aria-labelledby="suite-apps-title">
        <h2 id="suite-apps-title" className="suite-h2">
          Apps
        </h2>
        <ul className="suite-apps">
          {categories.map(({ id, name, line }) => (
            <li key={id}>
              <Link href={`/category/${id}`} style={{ "--hue": `var(--cat-${id})` } as CSSProperties}>
                <span className="suite-app-icon">
                  <Glyph category={id} />
                </span>
                <span className="tool-text">
                  <b>
                    {name} <span className="num">{count(id)}</span>
                  </b>
                  <span className="tool-description">{line}</span>
                </span>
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
                <span className="num">{count(id)}</span>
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
  if (layout === "suite") return <SuiteHome />;
  return <ConsoleHome />;
}

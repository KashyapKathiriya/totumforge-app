"use client";
import { ArrowRight, Search, Upload } from "lucide-react";
import dynamic from "next/dynamic";
import Link from "next/link";
import { tools } from "@/bridge";
import { Glyph } from "@/visual/components/Glyph";
import { Silk } from "@/visual/components/Silk";
import { DropAny } from "@/visual/home/DropAny";
import { useVisible } from "@/visual/lib/visible";
import { palette } from "@/visual/lib/ui";
import { AppIcon } from "./AppIcon";
import { APP_LIST } from "./appList";

/** What a new file of each app looks like, drawn with a few lines. */
function Art({ app }: { app: string }) {
  return (
    <svg className="ws-art" data-app={app} viewBox="0 0 96 56" aria-hidden>
      {app === "docs" && <path d="M22 10h28M22 19h52M22 28h48M22 37h52M22 46h34" />}
      {app === "sheets" && <path d="M14 8h68v40H14zM14 18h68M14 28h68M14 38h68M37 8v40M60 8v40" />}
      {app === "slides" && (
        <>
          <path d="M14 8h68v40H14z" />
          <path className="ws-art-strong" d="M26 24h36M26 34h24" />
        </>
      )}
      {app === "latex" && (
        <>
          <path d="M24 8h48v40H24zM32 38h32" />
          <path className="ws-art-strong" d="M58 17H40l10 8-10 8h18" />
        </>
      )}
      {app === "api" && <path d="M14 18h48M52 8l12 10-12 10M82 38H34M44 28L32 38l12 10" />}
      {app === "sql" && <path d="M22 14c0-4 9-7 18-7s18 3 18 7-9 7-18 7-18-3-18-7zm0 0v28c0 4 9 7 18 7s18-3 18-7V14M22 28c0 4 9 7 18 7s18-3 18-7" />}
      {app === "forms" && <path d="M18 10h44v36H18zM26 20h4M36 20h18M26 28h4M36 28h18M26 36h4M36 36h12" />}
      {app === "vault" && <path d="M24 26h32v22H24zM30 26v-8c0-6 4-10 10-10s10 4 10 10v8M40 34v6" />}
      {app === "books" && <path d="M40 18c-6-6-16-7-24-4v34c8-3 18-2 24 4 6-6 16-7 24-4V14c-8-3-18-2-24 4zM40 18v34" />}
      {app === "code" && <path d="M14 12h52v34H14zM22 22l8 7-8 7M36 38h16" />}
      {app === "board" && (
        <>
          <path d="M14 42c12-36 24 12 38-18s22-4 30 6" />
          <path d="M60 36h20v12H60z" />
        </>
      )}
      {app === "diagrams" && <path d="M36 6h24v12H36zM12 38h24v12H12zM60 38h24v12H60zM48 18v10M24 38V28h48v10" />}
      {app === "planner" && <path d="M10 8h22v40H10zM37 8h22v28H37zM64 8h22v34H64zM15 17h12M15 26h12M42 17h12M69 17h12M69 26h12" />}
    </svg>
  );
}

// The list of files loads after the page, with the workspace engine.
const Recent = dynamic(() => import("./Recent").then((module) => module.Recent), { ssr: false, loading: () => <p className="ws-empty">Opening your files</p> });

export function WorkspaceHome() {
  const { categories } = useVisible();
  return (
    <div className="ws-home">
      <header className="ws-hello">
        <Silk kind="ribbon" />
        <h1>
          Start working. <span>Your files stay on this device.</span>
        </h1>
      </header>
      <button type="button" className="ws-find" onClick={() => palette.set(true)}>
        <Search aria-hidden />
        Search {tools.length} tools
      </button>
      <section aria-labelledby="ws-new">
        <h2 id="ws-new">Create new</h2>
        <ul className="ws-create">
          {APP_LIST.map((app) => (
            <li key={app.id}>
              <Link href={app.newHref}>
                <Art app={app.id} />
                <span>
                  <AppIcon app={app.id} />
                  {app.create}
                </span>
              </Link>
            </li>
          ))}
        </ul>
      </section>
      <DropAny icon={Upload} />
      <div className="ws-cols">
        <section aria-labelledby="ws-recent">
          <header>
            <h2 id="ws-recent">Recent</h2>
            <Link href="/files">
              All files <ArrowRight aria-hidden />
            </Link>
          </header>
          <Recent />
        </section>
        <section aria-labelledby="ws-tools">
          <header>
            <h2 id="ws-tools">Quick tools</h2>
            <Link href="/tools">
              All {tools.length} <ArrowRight aria-hidden />
            </Link>
          </header>
          <ul className="ws-cats">
            {categories.map(({ id, short }) => (
              <li key={id}>
                <Link href={`/category/${id}`}>
                  <Glyph category={id} />
                  {short}
                </Link>
              </li>
            ))}
          </ul>
        </section>
      </div>
    </div>
  );
}

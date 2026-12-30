"use client";
import { buttonVariants } from "@/visual/components/ui/button";
import { ChevronRight, House, LayoutGrid, Moon, Search, Settings, Sun, Terminal, X } from "lucide-react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { Suspense, type ReactNode } from "react";
import { getTool, tools } from "@/bridge";
import { Glyph } from "@/visual/components/Glyph";
import { categories, toolsIn } from "@/visual/lib/categories";
import { showKeys } from "@/visual/lib/keys";
import { DEFAULT_LIBRARY, library, updateLibrary } from "@/visual/lib/library";
import { toggleTheme } from "@/visual/lib/prefs";
import { PowerButton } from "./PowerButton";
import { palette } from "@/visual/lib/ui";
import { useIsMac } from "@/visual/lib/useIsMac";
import { useStore } from "@/visual/lib/useStore";
import { Logo } from "./Logo";

/*
 * The parts that only some layouts use. Every part is always in the page and CSS shows the ones the
 * current layout needs (data-layout on <html>, set before the first paint), so a saved layout never flashes.
 */

/** Reading the address needs a boundary on routes that are not known in advance. */
function WithPath({ children }: { children: (path?: string) => ReactNode }) {
  return <Suspense fallback={children()}>{<Path>{children}</Path>}</Suspense>;
}
const Path = ({ children }: { children: (path?: string) => ReactNode }) => <>{children(usePathname())}</>;

const here = (path: string | undefined, href: string) => (path === href || (href !== "/" && path?.startsWith(`${href}/`)) ? "page" : undefined);

function ThemeButton({ className }: { className?: string }) {
  return (
    <button
      type="button"
      className={className ?? "layout-icon theme-button"}
      aria-label="Switch light and dark"
      data-tip="Switch light and dark"
      onClick={toggleTheme}
    >
      <Moon aria-hidden />
      <Sun aria-hidden />
    </button>
  );
}

/* ---------- Suite: a rail of apps ---------- */

export function Rail() {
  return (
    <WithPath>
      {(path) => (
        <nav className="app-rail" aria-label="Apps">
          <Link href="/" aria-current={here(path, "/")}>
            <span>
              <House aria-hidden />
            </span>
            Home
          </Link>
          <Link href="/tools" aria-current={here(path, "/tools")}>
            <span>
              <LayoutGrid aria-hidden />
            </span>
            All apps
          </Link>
          <hr />
          {categories.map(({ id, short }) => (
            <Link key={id} href={`/category/${id}`} aria-current={here(path, `/category/${id}`)}>
              <span>
                <Glyph category={id} />
              </span>
              {short}
            </Link>
          ))}
        </nav>
      )}
    </WithPath>
  );
}

/** On phones the Suite rail becomes four tabs at the bottom. */
export function TabBar() {
  return (
    <WithPath>
      {(path) => (
        <nav className="site-tabs" aria-label="Sections">
          <Link href="/" aria-current={here(path, "/")}>
            <House aria-hidden />
            Home
          </Link>
          <button type="button" onClick={() => palette.set(true)}>
            <Search aria-hidden />
            Search
          </button>
          <Link href="/tools" aria-current={here(path, "/tools")}>
            <LayoutGrid aria-hidden />
            Apps
          </Link>
          <Link href="/settings" aria-current={here(path, "/settings")}>
            <Settings aria-hidden />
            Settings
          </Link>
        </nav>
      )}
    </WithPath>
  );
}

/* ---------- Console: title bar with tabs, explorer, status bar ---------- */

const MAX_TABS = 8;
const closeTab = (slug: string) => updateLibrary((l) => ({ ...l, recent: l.recent.filter((other) => other !== slug) }));

export function ConsoleBar() {
  const { recent, keys } = useStore(library, null) ?? DEFAULT_LIBRARY;
  const mac = useIsMac();
  return (
    <WithPath>
      {(path) => {
        // The tool on screen always has a tab, even before it has run.
        const current = path?.startsWith("/tools/") ? path.slice(7) : "";
        const slugs = current && getTool(current) && !recent.includes(current) ? [current, ...recent] : recent;
        const open = slugs.flatMap((slug) => getTool(slug) ?? []).slice(0, MAX_TABS);
        return (
          <header className="console-bar">
            <Link href="/" className="console-brand" aria-label="TotumForge home">
              <Logo />
              <span>TotumForge</span>
            </Link>
            <nav className="console-tabs" aria-label="Open tools">
              <Link href="/" aria-current={here(path, "/")}>
                <House aria-hidden />
                Start
              </Link>
              {open.map(({ slug, name }) => (
                <span key={slug} className="console-tab" data-on={path === `/tools/${slug}` || undefined}>
                  <Link href={`/tools/${slug}`} aria-current={path === `/tools/${slug}` ? "page" : undefined}>
                    {name}
                  </Link>
                  <button type="button" aria-label={`Close ${name}`} onClick={() => closeTab(slug)}>
                    <X aria-hidden />
                  </button>
                </span>
              ))}
            </nav>
            <div className="console-actions">
              <button type="button" className="console-run" onClick={() => palette.set(true)}>
                <Terminal aria-hidden />
                <span>Run a tool…</span>
                <kbd aria-hidden>{showKeys(keys.palette, mac)}</kbd>
              </button>
              <PowerButton className="layout-icon" />
              <ThemeButton />
              <Link href="/settings" className={buttonVariants({ variant: "ghost", size: "icon" })} aria-label="Settings" data-tip="Settings">
                <Settings aria-hidden />
              </Link>
            </div>
          </header>
        );
      }}
    </WithPath>
  );
}

/** Opens the category the page is in, and the group of the tool that is open. */
export function Explorer() {
  return (
    <WithPath>
      {(path) => {
        const slug = path?.startsWith("/tools/") ? path.slice(7) : "";
        const at = path?.startsWith("/category/") ? path.slice(10) : getTool(slug)?.category;
        return (
          <aside className="explorer" aria-label="Explorer">
            <div className="explorer-head">
              <span>Explorer</span>
              <span className="num">{tools.length}</span>
            </div>
            <button type="button" className="explorer-find" onClick={() => palette.set(true)}>
              <Search aria-hidden />
              Find a tool
              <kbd aria-hidden>/</kbd>
            </button>
            <nav className="explorer-tree" aria-label="Categories">
              {categories.map(({ id, name }) => {
                const list = toolsIn(id);
                return (
                  <details key={id} open={id === at || undefined}>
                    <summary aria-current={path === `/category/${id}` ? "page" : undefined}>
                      <ChevronRight className="chev" aria-hidden />
                      <Glyph category={id} />
                      <span>{name}</span>
                      <span className="num">{list.length}</span>
                    </summary>
                    {/* A long category shows its first tools here and the rest on its page. */}
                    {id === at &&
                      list.slice(0, 40).map((tool) => (
                        <Link key={tool.slug} href={`/tools/${tool.slug}`} aria-current={tool.slug === slug ? "page" : undefined}>
                          {tool.name}
                        </Link>
                      ))}
                    {(id !== at || list.length > 40) && (
                      <Link className="explorer-more" href={`/category/${id}`}>
                        {id === at ? `All ${list.length} tools` : `Open ${name}`}
                      </Link>
                    )}
                  </details>
                );
              })}
            </nav>
          </aside>
        );
      }}
    </WithPath>
  );
}

export function StatusBar() {
  const { keys } = useStore(library, null) ?? DEFAULT_LIBRARY;
  const mac = useIsMac();
  return (
    <footer className="status-bar">
      <span className="good">● Runs on this device</span>
      <span className="num">
        {tools.length} tools · {categories.length} categories
      </span>
      <span className="grow" />
      <span>{showKeys(keys.palette, mac)} run a tool</span>
      <Link href="/privacy">Privacy</Link>
      <Link href="/about">About</Link>
    </footer>
  );
}

/* ---------- Spotlight and Suite: a footer of one line ---------- */

export function FootLine() {
  return (
    <footer className="foot-line">
      <span>{tools.length} tools that run on your device. No account.</span>
      <span className="grow" />
      {[
        ["/tools", "All tools"],
        ["/guides", "Guides"],
        ["/history", "History"],
        ["/privacy", "Privacy"],
        ["/about", "About"],
      ].map(([href, name]) => (
        <Link key={href} href={href}>
          {name}
        </Link>
      ))}
    </footer>
  );
}

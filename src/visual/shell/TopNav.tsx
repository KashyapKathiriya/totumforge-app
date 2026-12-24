"use client";
import { ArrowRight, ChevronDown, Moon, Search, SlidersHorizontal, Sun } from "lucide-react";
import Link from "next/link";
import { useEffect, useState } from "react";
import { getTool, tools, type ToolDeclaration } from "@/bridge";
import { Button, IconButton } from "@/visual/components/controls";
import { Glyph } from "@/visual/components/Glyph";
import { jobs } from "@/visual/lib/categories";
import { showKeys } from "@/visual/lib/keys";
import { DEFAULT_LIBRARY, library } from "@/visual/lib/library";
import { toggleTheme } from "@/visual/lib/prefs";
import { customizeOpen, palette } from "@/visual/lib/ui";
import { useIsMac } from "@/visual/lib/useIsMac";
import { useStore } from "@/visual/lib/useStore";
import { Logo } from "./Logo";

/** More than this in one job, and the menu points to the full list instead. */
const MAX_IN_MENU = 6;

const Column = ({ name, list }: { name: string; list: ToolDeclaration[] }) => (
  <section>
    <h2>{name}</h2>
    <ul>
      {list.slice(0, MAX_IN_MENU).map((tool) => (
        <li key={tool.slug}>
          <Link href={`/tools/${tool.slug}`}>
            <Glyph tool={tool.slug} />
            <span>
              <b>{tool.name}</b>
              <span className="clip">{tool.description}</span>
            </span>
          </Link>
        </li>
      ))}
    </ul>
  </section>
);

function Menu({ onClose }: { onClose: () => void }) {
  const { recent } = useStore(library, null) ?? DEFAULT_LIBRARY;
  useEffect(() => {
    document.querySelector<HTMLElement>("#tools-menu a")?.focus({ preventScroll: true });
    const onPress = (event: MouseEvent) => {
      const target = event.target as Element;
      if (!target.closest("#tools-menu, #menu-button") || target.closest("#tools-menu a")) onClose();
    };
    const onKey = (event: KeyboardEvent) => {
      if (event.key !== "Escape") return;
      event.preventDefault();
      onClose();
      document.getElementById("menu-button")?.focus();
    };
    document.addEventListener("click", onPress);
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("click", onPress);
      document.removeEventListener("keydown", onKey);
    };
  }, [onClose]);
  return (
    <div className="tools-menu" id="tools-menu">
      <div className="columns">
        {jobs.map((job) => (
          <Column key={job.id} name={job.name} list={job.tools} />
        ))}
        {recent.length > 0 && <Column name="Recent" list={recent.slice(0, 4).map((slug) => getTool(slug)!)} />}
      </div>
      <Link className="all" href="/tools">
        All {tools.length} tools
        <ArrowRight aria-hidden />
      </Link>
    </div>
  );
}

export function TopNav() {
  const { keys } = useStore(library, null) ?? DEFAULT_LIBRARY;
  const customizing = useStore(customizeOpen);
  const mac = useIsMac();
  const [open, setOpen] = useState(false);
  const [close] = useState(() => () => setOpen(false));
  return (
    <header className="topbar" data-open={open || undefined}>
      <Link href="/" className="logo">
        <Logo />
        <span>TotumForge</span>
      </Link>
      <nav aria-label="Main">
        <button type="button" id="menu-button" aria-expanded={open} aria-controls="tools-menu" onClick={() => setOpen(!open)}>
          Tools
          <ChevronDown aria-hidden />
        </button>
        {jobs.map((job) => (
          <Link key={job.id} href={`/#${job.id}`}>
            {job.short}
          </Link>
        ))}
        {open && <Menu onClose={close} />}
      </nav>
      <div className="row">
        <Button className="search-button" icon={Search} onClick={() => palette.set(true)}>
          <span>Search tools</span>
          <kbd aria-hidden>{showKeys(keys.palette, mac)}</kbd>
        </Button>
        {/* Both icons are here and CSS shows one, because the server cannot know the theme. */}
        <button
          type="button"
          className="button square ghost theme-button"
          aria-label="Switch light and dark"
          data-tip="Switch light and dark"
          onClick={toggleTheme}
        >
          <Moon aria-hidden />
          <Sun aria-hidden />
        </button>
        <IconButton
          icon={SlidersHorizontal}
          label="Customize"
          id="customize-button"
          aria-expanded={customizing}
          aria-controls="customize"
          onClick={() => customizeOpen.set(!customizing)}
        />
      </div>
    </header>
  );
}

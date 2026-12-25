"use client";
import { ArrowRight, ChevronDown, Moon, Search, SlidersHorizontal, Sun } from "lucide-react";
import Link from "next/link";
import { useEffect, useState } from "react";
import { getTool } from "@/bridge";
import { Button, IconButton } from "@/visual/components/controls";
import { Glyph } from "@/visual/components/Glyph";
import { categories } from "@/visual/lib/categories";
import { showKeys } from "@/visual/lib/keys";
import { DEFAULT_LIBRARY, library } from "@/visual/lib/library";
import { toggleTheme } from "@/visual/lib/prefs";
import { customizeOpen, palette } from "@/visual/lib/ui";
import { useIsMac } from "@/visual/lib/useIsMac";
import { useStore } from "@/visual/lib/useStore";
import { Jobs } from "./Jobs";
import { Logo } from "./Logo";

const MAX_RECENT = 4;
/** The categories with a link in the bar itself. The rest are in the menu. */
const IN_BAR = ["developer", "text", "pdf", "images"];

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
      <ul className="columns" aria-label="Categories">
        {categories.map(({ id, name, line }) => (
          <li key={id}>
            <Link href={`/category/${id}`}>
              <Glyph category={id} />
              <span>
                <b>{name}</b>
                <span className="clip">{line}</span>
              </span>
            </Link>
          </li>
        ))}
      </ul>
      {recent.length > 0 && (
        <div className="recent">
          <h2 id="recent-tools">Recent</h2>
          <ul aria-labelledby="recent-tools">
            {recent.slice(0, MAX_RECENT).map((slug) => (
              <li key={slug}>
                <Link href={`/tools/${slug}`}>
                  <Glyph tool={slug} />
                  <b>{getTool(slug)!.name}</b>
                </Link>
              </li>
            ))}
          </ul>
        </div>
      )}
      <div className="ends">
        <Link className="all" href="/tools">
          All categories
          <ArrowRight aria-hidden />
        </Link>
        <Link className="all" href="/pipelines">
          Pipelines
        </Link>
        <Link className="all" href="/custom-tools">
          Custom tools
        </Link>
        <Link className="all" href="/history">
          History
        </Link>
      </div>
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
        {categories
          .filter(({ id }) => IN_BAR.includes(id))
          .map(({ id, short }) => (
            <Link key={id} href={`/category/${id}`}>
              {short}
            </Link>
          ))}
        {open && <Menu onClose={close} />}
      </nav>
      <div className="row">
        <Jobs />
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

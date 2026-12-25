"use client";
import { ChevronDown, Menu as MenuIcon, Moon, Search, SlidersHorizontal, Sun } from "lucide-react";
import Link from "next/link";
import { useState } from "react";
import { Button, IconButton } from "@/visual/components/controls";
import { showKeys } from "@/visual/lib/keys";
import { DEFAULT_LIBRARY, library } from "@/visual/lib/library";
import { toggleTheme } from "@/visual/lib/prefs";
import { customizeOpen, palette } from "@/visual/lib/ui";
import { useIsMac } from "@/visual/lib/useIsMac";
import { useStore } from "@/visual/lib/useStore";
import { Jobs } from "./Jobs";
import { Logo } from "./Logo";
import { ToolsMenu } from "./ToolsMenu";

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
        <button type="button" id="menu-button" aria-label="Tools" aria-expanded={open} aria-controls="tools-menu" onClick={() => setOpen(!open)}>
          <MenuIcon className="phone-only" aria-hidden />
          <span>Tools</span>
          <ChevronDown aria-hidden />
        </button>
        <Link href="/pipelines">Pipelines</Link>
        {open && <ToolsMenu onClose={close} />}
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

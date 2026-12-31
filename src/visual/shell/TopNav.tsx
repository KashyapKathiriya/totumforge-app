"use client";
import { buttonVariants } from "@/visual/components/ui/button";
import { ChevronDown, Menu as MenuIcon, Moon, Search, Settings, Sun } from "lucide-react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { Suspense, useState } from "react";
import { Button } from "@/visual/components/controls";
import { showKeys } from "@/visual/lib/keys";
import { DEFAULT_LIBRARY, library } from "@/visual/lib/library";
import { toggleTheme } from "@/visual/lib/prefs";
import { Launcher } from "@/visual/workspace/Launcher";
import { palette } from "@/visual/lib/ui";
import { useIsMac } from "@/visual/lib/useIsMac";
import { useStore } from "@/visual/lib/useStore";
import { Jobs } from "./Jobs";
import { Logo } from "./Logo";
import { PowerButton } from "./PowerButton";
import { ToolsMenu } from "./ToolsMenu";

const isAt = (path: string | undefined, href: string) => (path === href || path?.startsWith(`${href}/`) ? "page" : undefined);

/** Reading the address needs a boundary on routes that are not known in advance. */
function Here({ href, name, className }: { href: string; name: string; className?: string }) {
  return (
    <Link href={href} className={className} aria-current={isAt(usePathname(), href)}>
      {name}
    </Link>
  );
}

const PageLink = (link: { href: string; name: string; className?: string }) => (
  <Suspense
    fallback={
      <Link href={link.href} className={link.className}>
        {link.name}
      </Link>
    }
  >
    <Here {...link} />
  </Suspense>
);

export function TopNav() {
  const { keys } = useStore(library, null) ?? DEFAULT_LIBRARY;
  const mac = useIsMac();
  const [open, setOpen] = useState(false);
  const [close] = useState(() => () => setOpen(false));
  return (
    <header className="topbar" data-open={open || undefined}>
      <Launcher compact />
      <Link href="/" className="logo">
        <Logo />
        <span>TotumForge</span>
      </Link>
      <nav aria-label="Main">
        <Launcher />
        <PageLink href="/files" name="Files" />
        <button type="button" id="menu-button" aria-label="Tools" aria-expanded={open} aria-controls="tools-menu" onClick={() => setOpen(!open)}>
          <MenuIcon className="phone-only" aria-hidden />
          <span>Tools</span>
          <ChevronDown aria-hidden />
        </button>
        <PageLink href="/guides" name="Guides" />
        <PageLink href="/pipelines" name="Pipelines" className="power-only" />
        {open && <ToolsMenu onClose={close} />}
      </nav>
      <div className="row">
        <Jobs />
        <Button className="search-button" icon={Search} onClick={() => palette.set(true)}>
          <span>Search tools</span>
          <kbd aria-hidden>{showKeys(keys.palette, mac)}</kbd>
        </Button>
        <PowerButton />
        {/* Both icons are here and CSS shows one, because the server cannot know the theme. */}
        <Button
          type="button"
          variant="ghost"
          size="icon"
          className="theme-button"
          aria-label="Switch light and dark"
          data-tip="Switch light and dark"
          onClick={toggleTheme}
        >
          <Moon aria-hidden />
          <Sun aria-hidden />
        </Button>
        <Link href="/settings" prefetch={false} className={buttonVariants({ variant: "ghost", size: "icon" })} aria-label="Settings" data-tip="Settings">
          <Settings aria-hidden />
        </Link>
      </div>
    </header>
  );
}

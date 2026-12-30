"use client";
import { ChevronDown, Files, Grip, LayoutGrid } from "lucide-react";
import Link from "next/link";
import type { MouseEvent } from "react";
import { AppIcon } from "./AppIcon";
import { APP_LIST } from "./appList";
import { Menu, MenuItem } from "./Menu";

/** Already on that page: only the address after the # changes, which the router would not report. */
function stay(event: MouseEvent, href: string) {
  const [path, hash] = href.split("#");
  if (location.pathname !== path) return;
  event.preventDefault();
  location.hash = hash!;
}

/** Every app one tap away, from any page. Named, it is the top bar's Workspace list and says what each app is for. */
export function Launcher({ named }: { named?: boolean }) {
  return (
    <Menu
      label={named ? "Workspace" : "Apps"}
      className={named ? "workspace-button" : "button ghost square launcher-button"}
      popup={named ? "launcher named" : "launcher"}
      trigger={
        named ? (
          <>
            Workspace
            <ChevronDown aria-hidden />
          </>
        ) : (
          <Grip aria-hidden />
        )
      }
    >
      <div className="launcher-apps">
        {APP_LIST.map((app) => (
          <Link key={app.id} className="launcher-app" href={`/files#app=${app.id}`} onClick={(event) => stay(event, `/files#app=${app.id}`)}>
            <AppIcon app={app.id} />
            <span>{app.name}</span>
            {named && <small>{app.line}</small>}
          </Link>
        ))}
      </div>
      <MenuItem icon={Files} href="/files">
        All files
      </MenuItem>
      <MenuItem icon={LayoutGrid} href="/tools">
        All tools
      </MenuItem>
    </Menu>
  );
}

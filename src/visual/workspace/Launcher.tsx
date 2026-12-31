"use client";
import { ChevronDown, Files, Grip, LayoutGrid } from "lucide-react";
import Link from "next/link";
import type { MouseEvent } from "react";
import type { AppId } from "@/bridge/workspace";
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

/** The apps by what they are for. Every app is in one group; a test keeps it so. */
const GROUPS: [string, AppId[]][] = [
  ["Write and calculate", ["docs", "sheets", "slides", "latex"]],
  ["Plan and draw", ["board", "diagrams", "planner"]],
  ["Build and query", ["sql", "api", "code"]],
  ["Collect and keep", ["forms", "vault", "books"]],
];

/**
 * Every app one tap away, from any page. There is one way in: the top bar's Workspace list, which on a narrow
 * screen, where the bar has no room for words, is the grid button at its start.
 */
export function Launcher({ compact }: { compact?: boolean }) {
  return (
    <Menu
      label={compact ? "Apps" : "Workspace"}
      className={compact ? "button ghost square launcher-button" : "workspace-button"}
      popup="launcher"
      trigger={
        compact ? (
          <Grip aria-hidden />
        ) : (
          <>
            Workspace
            <ChevronDown aria-hidden />
          </>
        )
      }
    >
      <div className="launcher-groups">
        {GROUPS.map(([title, ids]) => (
          <div key={title} className="launcher-group" role="group" aria-label={title}>
            <p aria-hidden>{title}</p>
            {ids.map((id) => {
              const app = APP_LIST.find((one) => one.id === id)!;
              return (
                <Link key={id} className="launcher-app" href={`/files#app=${id}`} onClick={(event) => stay(event, `/files#app=${id}`)}>
                  <AppIcon app={id} />
                  <span>{app.name}</span>
                  <small>{app.line}</small>
                </Link>
              );
            })}
          </div>
        ))}
      </div>
      <div className="launcher-foot">
        <MenuItem icon={Files} href="/files">
          All files
        </MenuItem>
        <MenuItem icon={LayoutGrid} href="/tools">
          All tools
        </MenuItem>
      </div>
    </Menu>
  );
}

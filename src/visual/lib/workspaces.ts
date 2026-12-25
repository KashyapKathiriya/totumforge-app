import { cleanHome, type Block } from "./layout";
import { persisted } from "./persisted";

/** Home page layouts saved under a name. */
export interface Workspace {
  name: string;
  home: Block[];
}
export const MAX_WORKSPACES = 20;
const MAX_NAME = 40;

export function cleanWorkspaces(input: unknown): Workspace[] {
  const seen = new Set<string>();
  return (Array.isArray(input) ? input : [])
    .flatMap((item): Workspace[] => {
      const { name, home } = (item && typeof item === "object" ? item : {}) as Record<string, unknown>;
      if (typeof name !== "string" || !Array.isArray(home)) return [];
      const short = name.trim().slice(0, MAX_NAME);
      if (!short || seen.has(short)) return [];
      seen.add(short);
      return [{ name: short, home: cleanHome(home) }];
    })
    .slice(0, MAX_WORKSPACES);
}

export const sameLayout = (a: Block[], b: Block[]) =>
  a.length === b.length && a.every((block, i) => block.id === b[i].id && block.w === b[i].w && block.h === b[i].h);

/** A name that is already in use is replaced in place. Returns the list unchanged when it is full. */
export function withWorkspace(list: Workspace[], workspace: Workspace): Workspace[] {
  const [next] = cleanWorkspaces([workspace]);
  if (!next) return list;
  if (list.some((other) => other.name === next.name)) return list.map((other) => (other.name === next.name ? next : other));
  return list.length >= MAX_WORKSPACES ? list : [...list, next];
}

export const workspaces = persisted("totumforge:workspaces", cleanWorkspaces);

"use client";
import { Input } from "@/visual/components/ui/input";
import { Save, X } from "lucide-react";
import { useEffect, useId, useState } from "react";
import { Button, IconButton } from "@/visual/components/controls";
import { replaceHome } from "@/visual/lib/homeLayout";
import type { Block } from "@/visual/lib/layout";
import { toast } from "@/visual/lib/ui";
import { useStore } from "@/visual/lib/useStore";
import { MAX_WORKSPACES, sameLayout, withWorkspace, workspaces, type Workspace } from "@/visual/lib/workspaces";
import { Select } from "@/visual/components/Select";

const NONE: Workspace[] = [];

/** Saves the home page under a name, and switches between the saved ones. */
export function Workspaces({ home }: { home: Block[] }) {
  const id = useId();
  const list = useStore(workspaces.store, null) ?? NONE;
  const [naming, setNaming] = useState(false);
  useEffect(() => workspaces.start(), []);
  const current = list.find((workspace) => sameLayout(workspace.home, home));

  if (naming)
    return (
      <form
        className="row workspaces"
        onSubmit={(event) => {
          event.preventDefault();
          const name = String(new FormData(event.currentTarget).get("name")).trim();
          if (!name) return;
          const next = withWorkspace(workspaces.read(), { name, home });
          if (next.every((workspace) => workspace.name !== name)) return toast(`There is room for ${MAX_WORKSPACES} workspaces. Delete one first.`);
          workspaces.update(() => next);
          setNaming(false);
          toast(`Saved workspace “${name}”`);
        }}
        onKeyDown={(event) => {
          if (event.key !== "Escape") return;
          event.preventDefault();
          event.stopPropagation();
          setNaming(false);
        }}
      >
        <Input name="name" aria-label="Workspace name" placeholder="Workspace name" maxLength={40} required autoFocus />
        <Button type="submit" variant="default">
          Save
        </Button>
        <Button variant="ghost" onClick={() => setNaming(false)}>
          Cancel
        </Button>
      </form>
    );
  return (
    <div className="row workspaces">
      <label className="sr-only" htmlFor={id}>
        Workspace
      </label>
      <Select
        className="input"
        id={id}
        value={current?.name ?? ""}
        disabled={!list.length}
        onChange={(event) => {
          const chosen = list.find((workspace) => workspace.name === event.target.value);
          if (chosen) replaceHome(chosen.home, `Workspace changed to ${chosen.name}`);
        }}
      >
        <option value="" disabled>
          {list.length ? "Unsaved layout" : "No workspaces yet"}
        </option>
        {list.map((workspace) => (
          <option key={workspace.name}>{workspace.name}</option>
        ))}
      </Select>
      <Button icon={Save} onClick={() => setNaming(true)}>
        Save workspace
      </Button>
      {current && (
        <IconButton
          icon={X}
          label={`Delete workspace ${current.name}`}
          onClick={() => {
            const before = workspaces.read();
            workspaces.update((all) => all.filter((workspace) => workspace.name !== current.name));
            toast(`Deleted workspace “${current.name}”`, () => workspaces.update(() => before));
          }}
        />
      )}
    </div>
  );
}

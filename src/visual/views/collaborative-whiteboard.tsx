"use client";
import "@excalidraw/excalidraw/index.css";
import { useEffect, useRef, useState, type ComponentProps } from "react";
import type { Session } from "@/bridge/collab";
import { CollabScreen } from "@/visual/collab/CollabScreen";
import { useExpand, WorkBar } from "@/visual/collab/WorkBar";
import { useIsDark } from "@/visual/lib/useIsDark";
import type { ViewProps } from "./index";

type Board = ComponentProps<Lib["Excalidraw"]>;
type Api = Parameters<NonNullable<Board["excalidrawAPI"]>>[0];
type Element = ReturnType<Api["getSceneElementsIncludingDeleted"]>[number];
type BoardFile = ReturnType<Api["getFiles"]>[string];

type Lib = typeof import("@excalidraw/excalidraw");

/**
 * Excalidraw decides where its fonts come from as soon as it is loaded, and would pick another site.
 * So it is loaded only after it has been told to use this one.
 */
function loadExcalidraw(): Promise<Lib> {
  (window as unknown as { EXCALIDRAW_ASSET_PATH: string }).EXCALIDRAW_ASSET_PATH = `${location.origin}/vendor/excalidraw/`;
  return import("@excalidraw/excalidraw");
}

/** Marks changes made here, so they are not fed back into the board. */
const HERE = Symbol("board");
const EVERY = 80;

const usable = (element: unknown): element is Element => {
  const e = element as Partial<Element> | null;
  // Elements come from other people. Embedded pages are left out altogether.
  return (
    !!e && typeof e.id === "string" && typeof e.type === "string" && typeof e.version === "number" && e.type !== "embeddable" && e.type !== "iframe"
  );
};

/** Keeps an Excalidraw board and the shared document in step, and shows where others point. */
function useBinding(lib: Lib | null, api: Api | null, session: Session) {
  const timer = useRef<ReturnType<typeof setTimeout>>(undefined);

  useEffect(() => {
    if (!lib || !api) return;
    const { CaptureUpdateAction, reconcileElements } = lib;
    const elements = session.doc.getMap<Element>("elements");
    const files = session.doc.getMap<BoardFile>("files");
    const pull = () => {
      const remote = [...elements.values()].filter(usable).sort((a, b) => ((a.index ?? "") < (b.index ?? "") ? -1 : 1));
      api.addFiles([...files.values()]);
      api.updateScene({
        elements: reconcileElements(
          api.getSceneElementsIncludingDeleted(),
          remote as unknown as Parameters<typeof reconcileElements>[1],
          api.getAppState(),
        ),
        captureUpdate: CaptureUpdateAction.NEVER,
      });
    };
    const changed = (_: unknown, transaction: { origin: unknown }) => transaction.origin !== HERE && pull();
    elements.observe(changed);
    files.observe(changed);
    pull();

    const pointers = () => {
      const collaborators = new Map(
        session
          .people()
          .filter((person) => !person.self)
          .map((person) => {
            const state = session.awareness.getStates().get(person.id) as { pointer?: { x: number; y: number }; button?: "up" | "down" };
            const pointer = state?.pointer;
            return [
              String(person.id),
              {
                username: person.name,
                color: { background: person.color, stroke: person.color },
                button: state?.button,
                pointer: pointer && Number.isFinite(pointer.x) && Number.isFinite(pointer.y) ? { ...pointer, tool: "pointer" as const } : undefined,
              },
            ];
          }),
      );
      api.updateScene({ collaborators: collaborators as unknown as Parameters<Api["updateScene"]>[0]["collaborators"] });
    };
    session.awareness.on("change", pointers);
    pointers();
    return () => {
      elements.unobserve(changed);
      files.unobserve(changed);
      session.awareness.off("change", pointers);
    };
  }, [lib, api, session]);

  /** Writes what changed here, a few times a second. */
  const push = () => {
    if (!api || session.role === "view" || timer.current) return;
    timer.current = setTimeout(() => {
      timer.current = undefined;
      const elements = session.doc.getMap<Element>("elements");
      const files = session.doc.getMap<BoardFile>("files");
      const all = api.getSceneElementsIncludingDeleted();
      const changed = all.filter((element) => {
        const known = elements.get(element.id);
        // A shape that was drawn and dropped before anyone saw it need not be stored.
        return known ? known.version !== element.version || known.versionNonce !== element.versionNonce : !element.isDeleted;
      });
      const added = Object.values(api.getFiles()).filter((file) => !files.has(file.id));
      if (!changed.length && !added.length) return;
      session.doc.transact(() => {
        for (const element of changed) elements.set(element.id, structuredClone(element));
        for (const file of added) files.set(file.id, file);
      }, HERE);
    }, EVERY);
  };
  return push;
}

function Board({ session, back }: { session: Session; back: () => void }) {
  const frame = useRef<HTMLDivElement>(null);
  // A phone is too narrow for the drawing tools inside the page, so the board takes the whole screen there.
  const [expanded, expand] = useExpand(frame, window.matchMedia("(max-width: 560px)").matches);
  const [api, setApi] = useState<Api | null>(null);
  const [lib, setLib] = useState<Lib | null>(null);
  useEffect(() => void loadExcalidraw().then(setLib), []);
  const dark = useIsDark();
  const push = useBinding(lib, api, session);
  const viewing = session.role === "view";

  return (
    <div className="collab" ref={frame} data-own-input>
      <WorkBar session={session} slug="collaborative-whiteboard" expanded={expanded} onExpand={expand} onBack={back} />
      {!session.ready() ? (
        <div className="collab-waiting">
          <p>Waiting for someone who has this board.</p>
          <p className="caption">It appears as soon as one of them has it open.</p>
        </div>
      ) : (
        <div className="board-canvas">
          {lib && (
            <lib.Excalidraw
              excalidrawAPI={setApi}
              theme={dark ? "dark" : "light"}
              name={session.info().title}
              viewModeEnabled={viewing}
              isCollaborating={Boolean(session.info().secret)}
              aiEnabled={false}
              validateEmbeddable={false}
              onChange={push}
              onPointerUpdate={({ pointer, button }) => {
                if (!session.info().secret) return;
                session.awareness.setLocalStateField("pointer", { x: pointer.x, y: pointer.y });
                session.awareness.setLocalStateField("button", button);
              }}
            >
              <lib.MainMenu>
                <lib.MainMenu.DefaultItems.LoadScene />
                <lib.MainMenu.DefaultItems.SaveToActiveFile />
                <lib.MainMenu.DefaultItems.Export />
                <lib.MainMenu.DefaultItems.SaveAsImage />
                <lib.MainMenu.DefaultItems.ClearCanvas />
                <lib.MainMenu.DefaultItems.ChangeCanvasBackground />
                <lib.MainMenu.DefaultItems.Help />
              </lib.MainMenu>
            </lib.Excalidraw>
          )}
        </div>
      )}
    </div>
  );
}

export default function CollaborativeWhiteboard({ onBench }: ViewProps) {
  return (
    <CollabScreen kind="board" onBench={onBench}>
      {(session, back) => <Board key={session.id} session={session} back={back} />}
    </CollabScreen>
  );
}

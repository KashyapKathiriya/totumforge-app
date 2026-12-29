"use client";
import { cleanBoard, newId, readBoard, type Board } from "@/bridge/plan";
import type { ViewProps } from ".";
import KanbanBoard, { type Preset } from "./kanban-board";
import { savedStore } from "./saved";

const empty = (): Board => ({ name: "Retrospective", columns: ["Went well", "To improve", "Actions"].map((title) => ({ id: newId(), title, cards: [] })) });
const sample = () => readBoard("# Retrospective\n\n## Went well\n- Orders shipped on time\n\n## To improve\n- Glue ran out twice\n\n## Actions\n- Keep a spare tub of glue\n\n")!;
const preset: Preset = { across: 3, empty, store: savedStore<Board>("totumforge.retro", (value) => cleanBoard(value) ?? sample()) };

export default function RetrospectiveBoard(props: ViewProps) {
  return <KanbanBoard {...props} preset={preset} />;
}

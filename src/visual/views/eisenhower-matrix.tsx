"use client";
import { cleanBoard, newId, readBoard, type Board } from "@/bridge/plan";
import type { ViewProps } from ".";
import KanbanBoard, { type Preset } from "./kanban-board";
import { savedStore } from "./saved";

const empty = (): Board => ({ name: "Eisenhower matrix", columns: ["Do now", "Plan", "Hand over", "Drop"].map((title) => ({ id: newId(), title, cards: [] })) });
const sample = () => readBoard("# Eisenhower matrix\n\n## Do now\n- Fix the broken vice\n\n## Plan\n- Learn a new joint\n- Service the lathe\n\n## Hand over\n- Order sandpaper\n\n## Drop\n- Reorganise the scrap bin\n\n")!;
const preset: Preset = { across: 2, empty, store: savedStore<Board>("totumforge.eisenhower", (value) => cleanBoard(value) ?? sample()) };

export default function EisenhowerMatrix(props: ViewProps) {
  return <KanbanBoard {...props} preset={preset} />;
}

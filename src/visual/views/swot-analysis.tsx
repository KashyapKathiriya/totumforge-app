"use client";
import { cleanBoard, newId, readBoard, type Board } from "@/bridge/plan";
import type { ViewProps } from ".";
import KanbanBoard, { type Preset } from "./kanban-board";
import { savedStore } from "./saved";

const empty = (): Board => ({ name: "SWOT analysis", columns: ["Strengths", "Weaknesses", "Opportunities", "Threats"].map((title) => ({ id: newId(), title, cards: [] })) });
const sample = () => readBoard("# SWOT analysis\n\n## Strengths\n- Loyal regular customers\n- Skilled two-person team\n\n## Weaknesses\n- Small workshop\n- No online shop\n\n## Opportunities\n- Local craft fair in May\n\n## Threats\n- Timber prices rising\n\n")!;
const preset: Preset = { across: 2, empty, store: savedStore<Board>("totumforge.swot", (value) => cleanBoard(value) ?? sample()) };

export default function SwotAnalysis(props: ViewProps) {
  return <KanbanBoard {...props} preset={preset} />;
}

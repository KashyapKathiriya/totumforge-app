import { PenTool, Presentation, FileText, SquareKanban, Table, Workflow, type LucideIcon } from "lucide-react";
import type { AppId } from "@/bridge/workspace";

/** The apps by name. Kept apart from the file kinds, so that the launcher on every page stays light. */
export const APP_LIST: { id: AppId; name: string; create: string; icon: LucideIcon; newHref: string }[] = [
  { id: "docs", name: "Docs", create: "Document", icon: FileText, newHref: "/edit/document#new" },
  { id: "sheets", name: "Sheets", create: "Spreadsheet", icon: Table, newHref: "/edit/sheet#f=new" },
  { id: "slides", name: "Slides", create: "Presentation", icon: Presentation, newHref: "/edit/deck#f=new" },
  { id: "board", name: "Whiteboard", create: "Whiteboard", icon: PenTool, newHref: "/edit/board#new" },
  { id: "diagrams", name: "Diagrams", create: "Diagram", icon: Workflow, newHref: "/edit/flowchart#f=new" },
  { id: "planner", name: "Planner", create: "Plan", icon: SquareKanban, newHref: "/edit/kanban#f=new" },
];

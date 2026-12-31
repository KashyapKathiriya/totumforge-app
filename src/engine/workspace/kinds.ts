import type { AppId } from "./contract";

export interface Kind {
  app: AppId;
  /** What one of these is called. */
  label: string;
  /** The tool whose screen edits it. */
  tool: string;
  /** Where the screen kept its one copy before there were files. */
  legacy?: { storage: string } | { database: string };
}

export const KINDS: Record<string, Kind> = {
  markdown: { app: "docs", label: "Markdown file", tool: "markdown-editor", legacy: { storage: "totumforge.markdown" } },
  sheet: { app: "sheets", label: "Spreadsheet", tool: "spreadsheet", legacy: { database: "totumforge-sheet" } },
  deck: { app: "slides", label: "Presentation", tool: "presentation", legacy: { database: "totumforge-slides" } },
  latex: { app: "latex", label: "LaTeX document", tool: "latex-document" },
  apiclient: { app: "api", label: "API collection", tool: "api-client" },
  sqlplayground: { app: "sql", label: "Database", tool: "sql-playground" },
  formbuilder: { app: "forms", label: "Form", tool: "form-builder" },
  passwordvault: { app: "vault", label: "Password vault", tool: "password-vault" },
  coderunner: { app: "code", label: "Code project", tool: "code-sandbox" },
  book: { app: "books", label: "Book", tool: "epub-reader" },
  sketch: { app: "board", label: "Simple board", tool: "whiteboard", legacy: { storage: "totumforge.whiteboard" } },
  flowchart: { app: "diagrams", label: "Flowchart", tool: "flowchart", legacy: { storage: "totumforge.flowchart" } },
  mindmap: { app: "diagrams", label: "Mind map", tool: "mind-map", legacy: { storage: "totumforge.mindmap" } },
  orgchart: { app: "diagrams", label: "Org chart", tool: "org-chart", legacy: { storage: "totumforge.orgchart" } },
  mermaid: { app: "diagrams", label: "Mermaid diagram", tool: "mermaid-editor", legacy: { storage: "totumforge.mermaid" } },
  gantt: { app: "planner", label: "Gantt chart", tool: "gantt-chart", legacy: { storage: "totumforge.gantt" } },
  roadmap: { app: "planner", label: "Roadmap", tool: "roadmap", legacy: { storage: "totumforge.roadmap" } },
  kanban: { app: "planner", label: "Kanban board", tool: "kanban-board", legacy: { storage: "totumforge.kanban" } },
  swot: { app: "planner", label: "SWOT analysis", tool: "swot-analysis", legacy: { storage: "totumforge.swot" } },
  eisenhower: { app: "planner", label: "Eisenhower matrix", tool: "eisenhower-matrix", legacy: { storage: "totumforge.eisenhower" } },
  retro: { app: "planner", label: "Retrospective", tool: "retrospective-board", legacy: { storage: "totumforge.retro" } },
};

export const isKind = (kind: unknown): kind is string => typeof kind === "string" && Object.hasOwn(KINDS, kind);
export const kindOfTool = (tool: string) => Object.keys(KINDS).find((kind) => KINDS[kind]!.tool === tool);

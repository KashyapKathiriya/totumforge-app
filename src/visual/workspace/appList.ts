import { PenTool, Presentation, FileText, SquareSigma, Webhook, Database, ClipboardList, KeyRound, Terminal, BookOpen, SquareKanban, Table, Workflow, type LucideIcon } from "lucide-react";
import type { AppId } from "@/bridge/workspace";

/** The apps by name. Kept apart from the file kinds, so that the launcher on every page stays light. */
export const APP_LIST: { id: AppId; name: string; create: string; line: string; icon: LucideIcon; newHref: string }[] = [
  { id: "docs", name: "Docs", create: "Document", line: "Write with headings, tables and comments", icon: FileText, newHref: "/edit/document#new" },
  { id: "sheets", name: "Sheets", create: "Spreadsheet", line: "Formulas, charts and .xlsx files", icon: Table, newHref: "/edit/sheet#f=new" },
  { id: "slides", name: "Slides", create: "Presentation", line: "Slides you can present or export", icon: Presentation, newHref: "/edit/deck#f=new" },
  { id: "latex", name: "LaTeX", create: "LaTeX paper", line: "Papers with equations, saved as PDF", icon: SquareSigma, newHref: "/edit/latex#f=new" },
  { id: "board", name: "Whiteboard", create: "Whiteboard", line: "Sketch and plan together", icon: PenTool, newHref: "/edit/board#new" },
  { id: "diagrams", name: "Diagrams", create: "Diagram", line: "Flowcharts, mind maps and org charts", icon: Workflow, newHref: "/edit/flowchart#f=new" },
  { id: "planner", name: "Planner", create: "Plan", line: "Boards, Gantt charts and roadmaps", icon: SquareKanban, newHref: "/edit/kanban#f=new" },
  { id: "api", name: "API", create: "API collection", line: "Send HTTP and WebSocket requests", icon: Webhook, newHref: "/edit/apiclient#f=new" },
  { id: "sql", name: "SQL", create: "Database", line: "Query SQLite and chart the answers", icon: Database, newHref: "/edit/sqlplayground#f=new" },
  { id: "forms", name: "Forms", create: "Form", line: "Ask questions and collect the answers", icon: ClipboardList, newHref: "/edit/formbuilder#f=new" },
  { id: "vault", name: "Vault", create: "Password vault", line: "Passwords and codes, encrypted", icon: KeyRound, newHref: "/edit/passwordvault#f=new" },
  { id: "code", name: "Code", create: "Code project", line: "Run JavaScript, TypeScript and Python", icon: Terminal, newHref: "/edit/coderunner#f=new" },
  { id: "books", name: "Books", create: "Open a book", line: "Read EPUB, Kindle and comic books", icon: BookOpen, newHref: "/edit/book" },
];

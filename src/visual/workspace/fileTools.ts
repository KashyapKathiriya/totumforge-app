/**
 * The screens that keep files, and the kind of file each one edits. Written out, so that a page can ask
 * without loading the workspace. A test keeps it in step with the engine.
 */
export const FILE_TOOLS: Record<string, string> = {
  "markdown-editor": "markdown",
  spreadsheet: "sheet",
  presentation: "deck",
  "latex-document": "latex",
  "api-client": "apiclient",
  "sql-playground": "sqlplayground",
  "form-builder": "formbuilder",
  "password-vault": "passwordvault",
  "code-sandbox": "coderunner",
  "epub-reader": "book",
  whiteboard: "sketch",
  flowchart: "flowchart",
  "mind-map": "mindmap",
  "org-chart": "orgchart",
  "mermaid-editor": "mermaid",
  "gantt-chart": "gantt",
  roadmap: "roadmap",
  "kanban-board": "kanban",
  "swot-analysis": "swot",
  "eisenhower-matrix": "eisenhower",
  "retrospective-board": "retro",
};

# TotumForge: notes for coding agents

A local-first collection of browser utilities. Process user files in the browser wherever practical, and disclose any network dependency. README.md has the overview; DESIGN.md records the look, so follow it.

This repository is public, and every push to `main` redeploys the live site. Keep personal details, local paths and private notes out of it.

## Project and commands

- Stack: Next.js App Router, React, TypeScript, Tailwind CSS, plain CSS with tokens, lucide-react, @cantoo/pdf-lib, pdfjs-dist, tesseract.js, hash-wasm, diff, uqr, jsqr, fflate and the parser, formatter and image libraries in `package.json`. See `package.json` and lockfile for installed versions.
- Package manager: pnpm. Do not add a `package-lock.json`.
- Start: `pnpm install` then `pnpm dev`; open `http://localhost:3000`. Build: `pnpm build`.
- Stop any server you start when finished.
- Inspect `git status` before editing, and preserve uncommitted work.
- Read `AGENTS.md` and the relevant installed `node_modules/next/dist/docs/` before changing Next.js behavior; the project uses `cacheComponents` and `partialPrefetching`.

## Architecture

The site is a tool engine and a visual layer with one bridge between them. README.md explains how to add a tool. DESIGN.md records the approved look.

- `src/engine/`: the tools and what they share. No React, CSS or DOM. `core/contract.ts` defines what a tool declares and returns. `tools/<slug>/` holds one tool. `*.generated.ts` come from `scripts/generate-registry.mjs`, so never edit them by hand.
- `src/engine/diagram/`: the diagram tools' data: the mind map's tree (`tree.ts`, `outline.ts`, `layout.ts`) and the flowchart (`flow.ts` for sizing, Dagre layout, arrow routes and the SVG picture; `flow-io.ts` for Mermaid via Pele, draw.io and JSON). Views reach them through `src/bridge/mindmap.ts` and `flowchart.ts`. The flowchart's canvas is React Flow; keep its attribution link.
- The spreadsheet screen is IronCalc's workbook (`views/spreadsheet.tsx`); the workbook is saved in IndexedDB. `views/sheet-book.ts` binds the open workbook to the file it came from: save through it, never through whichever file is open, and check its session before a delayed change such as Undo. `pnpm-workspace.yaml` points `@ironcalc/wasm` at the xlsx build so that one engine loads.
- `src/engine/slides/`: the slide deck (`deck.ts` places every box on a 960 by 540 slide), its PowerPoint writer and its readers. The screen, the thumbnails, the show, the PDF print and the .pptx all follow `PLACES`. Speaker notes are not written to .pptx yet.
- `src/engine/plan/`: the schedule behind the Gantt chart and roadmap (`schedule.ts`, one screen in `views/plan-view.tsx`) and the kanban board (`board.ts`). SWOT, Eisenhower and retrospective are that board with a set shape (`Preset` in `views/kanban-board.tsx`). The org chart is `src/engine/diagram/org.ts`.
- `src/engine/code/`: the code sandbox's files and compiling. Programs run in `public/run-sandbox.html`, which has its own origin and policy. The screen is `views/code-sandbox.tsx`.
- `src/engine/backup/`: the `.totum` backup file and its encryption. `visual/lib/backup.ts` decides what goes in it. The build order of the connected suite is `docs/suite-plan.md`.
- `src/engine/vault/`: the password vault. Only the sealed bytes (`core/seal.ts`) are stored. The screen is `views/password-vault.tsx`.
- `src/engine/forms/`: the form builder: questions, answers, CSV and the standalone page. The screen is `views/form-builder.tsx`.
- `src/engine/database/`: the SQL playground on the official SQLite WASM build, run in `src/bridge/database.worker.ts`. The screen is `views/sql-playground.tsx`.
- `src/engine/api/`: the API client's requests, variables, cURL and Postman formats. The screen is `views/api-client.tsx`; only `public/request-worker.js` sends.
- `src/engine/workspace/`: files, folders, trash, versions, search and backup over a storage interface. Pages reach it through `src/bridge/workspace.ts` (`workspace-kinds.ts` for what needs no storage, so that shared code stays light). Screens keep their content with `fileStore` in `visual/workspace/files.ts`, and `views/index.tsx` opens the file before the screen (`FILE_TOOLS`). A screen whose content lives in an engine of its own registers a `Hold` there, so that a file is saved before another one opens. `docs/parity.md` compares it with Google Workspace; keep it in step.
- `src/engine/collab/`: real-time sharing (Yjs, encrypted), its transport interface and the relay. `src/app/api/collab` runs the relay; `scripts/serve-collab.mjs` does so locally and in browser tests.
- `src/bridge/`: the only link. `index.ts` is what the visual layer may import, plus `collab.ts` for the screens that share. `pool.ts` runs tools in web workers and cancels them.
- `src/visual/`: `shell/` (top navigation, search, customize, shortcuts, and `Layouts.tsx` for the Spotlight, Suite and Console layouts, styled in `styles/layouts.css`, and `PowerButton.tsx` for simple and power modes, styled in `styles/power.css`; motion is in `styles/motion.css`), `home/` (a grid of parts that the user moves and resizes: the bench with its tabs, panels for single tools, and the bands of real results; `lib/layout.ts` describes a layout), `catalogue/`, `tool/` (one page for each layout: text, batch, join, view), `views/`, `components/` (icons, silk, controls), `lib/` (settings, saved library, search, icon shapes, the silk shader) and `styles/`.
- `src/app/`: routes only. `next.config.ts` sets the security headers.
- ESLint enforces the boundaries, and that tools do not import each other.
- Settings: `src/visual/lib/prefs.ts` (localStorage, applied before the first paint) and `library.ts` (IndexedDB).

There are 324 tool folders in `src/engine/tools/`, and one more tool for each file conversion, declared from the format table in `src/engine/convert/` (see its `formats.ts` and `graph.ts`). A new format needs a reader or writer in `convert/io/` and a line in that table; its routes, pages, samples and tests follow. Only the conversions listed in `src/visual/lib/indexed.ts` are offered to search engines. Screens that keep their own data (timers, notes, editors) are `layout: "view"` and live in `src/visual/views/`. Nothing is loaded from other sites except those models. On Vercel only, page views are counted with Vercel Web Analytics (`shell/Analytics.tsx`), which strips everything after ? and #; keep that, and keep the privacy page in step. The files that Tesseract and PDF.js need while they run are copied to `public/vendor` by `scripts/copy-assets.mjs` and served by the app; Tesseract's only after the user agrees.

Lists show categories, never every tool at once: the home page, the menu and `/tools` link to one page for each category, and only that page lists its tools. Search, the user's own bench and recent tools are the exceptions. Keep it that way as the catalogue grows.

Controls are shadcn/ui components in `src/visual/components/ui`, on Base UI primitives for switch, checkbox, choice groups, slider, dialog and select. Use them instead of raw inputs and buttons. `components.json` holds the CLI settings; added components need their classes matched to the tokens in `styles/`.

## Current status and verification

Phases 0 and 1 of the approved spec are done and phase 2 has started: all tools run on the new engine with the approved look. There is also a run history (`/history`), pipelines of text tools (`/pipelines`; non-text tools are listed in `NOT_TEXT` in `src/visual/lib/pipelines.ts`, checked by a unit test) and offline use (`public/sw.js`, production builds only). Skipped so far: SVG rasterising, image annotation and a PDF viewer. Custom tools (`/custom-tools`) run user code only on Run, in a sandboxed iframe. There is also a batch job queue, workspaces (saved home layouts) and settings export and import (`lib/backup.ts`; screens that save must be listed in `SCREEN_DATA`). Still to build from the spec: the canvas editor layout, the other AI tools and a model manager, video conversion, font converter, and the workspace page with linked panes. The AI tools (chat, summarize, translate) use a model that the user connects (`src/visual/lib/model.ts`). They warn before first use. Only `public/model-worker.js` (the connected model), `public/request-worker.js` (the API client, on Send or Connect) and `public/download-worker.js` (model files from huggingface.co, after consent) may reach another site: each has its own security policy in `next.config.ts`, so do not loosen the policy of the pages. Models that run on the device are pinned to a revision in their tool (`core/models.ts`). Run `pnpm typecheck`, `pnpm lint`, `pnpm test` and `pnpm test:browser` after changes. The browser tests cover every tool, keyboard use, axe accessibility rules in both themes and three widths.

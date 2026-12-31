# TotumForge connected suite plan

Dec 31, 2026

One shared action layer lets every caller run TotumForge’s tools the same way: editors, “Send to”, pipelines, plugins, the agent and MCP. Backup ships first because it protects work and does not depend on that layer. Everything runs on the device; nothing here needs a new server.

## What exists today

Checked against `main` at `2af3edd` and the open pull requests 7, 8 and 9. Work built in the suite thread but not yet pushed was not visible.

| Feature | Already there | Missing |
| --- | --- | --- |
| Command palette | Ctrl+K finds tools, conversions, presets and settings, and runs one-line commands | Workspace files, paste detection, actions for the open editor |
| Send to | Text output from a text tool goes to another text tool | Files, editors, results from file tools |
| Linked embeds | Nothing | All of it |
| File pipelines | Text pipelines, templates, and a batch queue for one tool | Files, split and join steps, zip, renaming |
| Version history | 20 versions per file, one about every 10 minutes | Documents and whiteboards |
| Backup | One plain JSON export, up to 100 MB | Encryption, documents and whiteboards, folder saving, any request for persistent storage |
| Local AI | Chat, summary and translation through a model the user connects; on-device speech and background removal | An on-device language model, rewriting, questions about a PDF |
| Search | Names and text of workspace files; only titles for documents and boards | An index, other file types, OCR |
| Plugins | Custom JavaScript tools in a sandbox, text only | A manifest, files, install from a file, use outside their own page |
| Device sync | Encrypted live sharing for documents and boards, through the existing relay | Pairing, and every other file kind |
| Tools in editors | Nothing | All of it |
| Agent and MCP | A model connection with consent and a locked-down worker | Tool calling, the loop, permissions, the server |

### The 682 tools

- **604 run without a screen:** 365 are file conversions, best shown as one Convert action, and 239 are other tools.
- **78 are screens.** Some are the editors themselves. Others make something worth inserting, such as a chart or an edited photo. The rest, such as the metronome, have nothing to insert.
- **204 of those 239 tools already pass at least one of their own samples in Node.** The other 35 have no sample that runs there; nearly all are image or OCR tools that need a browser canvas. This decides what an MCP server can offer first.
- **A tool does not declare what it returns.** `pipelines.ts` keeps a hand-written `NOT_TEXT` list instead, and at least 24 tools return different kinds depending on their options.

## The shared layer

A new engine module, `src/engine/actions/`, turns every tool into an action with typed inputs and outputs. Each editor implements one small host interface. No caller talks to a tool or an editor in its own way.

```
 Tools panel   Send to   Palette   Pipelines   Agent   MCP server
      \           \         |          |         /        /
       +-----------+--- src/engine/actions ----+--------+
                   catalogue · match · convert · run · policy
                      |                          |
              tool engine (as today)       EditorHost, one per editor
              workers · later native       read target · apply result
```

### Content that moves

```ts
export type Piece =
  | { kind: "text"; text: string; format: "plain" | "markdown" | "json" | "code" }
  | { kind: "table"; rows: string[][]; header: boolean }
  | { kind: "file"; file: EngineFile }              // images, SVG, PDF, audio
  | { kind: "record"; rows: RecordRow[] };

export interface Ports { takes: PieceType[]; gives: PieceType[] }
```

- `takes` is derived from the tool’s inputs, so no tool folder changes for it.
- `gives` is a new declared field. A script drafts it from the samples, and a unit test fails when a sample returns a kind that is not listed. It replaces `NOT_TEXT`.
- `convert.ts` holds the few automatic changes between kinds: table to CSV and back, record to table, Markdown to rich text, SVG to PNG. Anything else uses the existing conversion graph.

### Editor host

```ts
export interface EditorHost {
  readonly kind: string;            // "document", "sheet", "deck", ...
  readonly fileId: string | null;
  targets(): Target[];              // selection, object, page, whole file
  read(target: Target): Promise<Piece>;
  places(target: Target, piece: Piece): Place[];  // "replace", "after", "new"
  apply(target: Target, piece: Piece, place: Place): Promise<Applied>;
}
export interface Target { id: string; type: TargetType; label: string; stamp: string }
export interface Applied { undo(): Promise<void>; target: Target }
```

- The contract lives in the engine and has no React. Each implementation sits beside its screen in `src/visual/views/hosts/` and registers while that screen is open.
- `stamp` is a hash of what was read. If the content changed while the tool ran, `apply` refuses and offers “Insert below” instead of overwriting.
- One apply is one undo step.

### Stable references

Reserve these in pull requests 1 and 3, before any feature uses them. Linked embeds, search results, automations and the later knowledge base all point at parts of files, and adding stable IDs after people have linked things would break links.

```ts
export interface Ref { file: string; anchor?: Anchor }   // file = workspace ID, so renames are safe
export interface Anchor { type: "block" | "range" | "object" | "page"; id: string }

// added to EditorHost
anchor(target: Target): Promise<Anchor | null>;   // makes a lasting ID on first use
locate(anchor: Anchor): Target | null;            // null when it was deleted
reveal(target: Target): void;
```

| Content | Anchor | Work needed |
| --- | --- | --- |
| Slides, boxes, diagram steps, topics, people, cards, tasks | The ID each already has | Keep IDs on import, copy and tidy |
| Whiteboard shapes | Excalidraw’s element ID | None |
| Docs | A new optional `anchor` attribute on blocks | Reserve it in the editor schema now |
| Sheet range | A formula in a hidden anchor sheet, such as `=ROWS(Sheet1!$A$2:$B$3)` | Hide the sheet from lists; leave it out of exports |
| Markdown and LaTeX | `^id` at the end of a block; `\label` | Written only when something links there |
| PDF | Page number plus content hash | None |

- **IDs are made on first link, not for every block.** Existing documents do not change, and shared ones get no extra traffic.
- **Why the Docs attribute ships early:** a tab or installed app whose schema lacks it would remove the ID when it next edits that block. Shipping it empty first lets copies update before anyone depends on it.
- Splitting a block keeps the ID on the first half. Pasting a block whose ID already exists in the document drops the pasted ID.
- **Sheets were tested:** in IronCalc 0.9.1 the formula follows inserted rows and columns, sheet renames and a save, and becomes `#REF!` when the range is deleted. Defined names do not follow.
- A restore that adds copies gives them new file IDs, so it must rewrite the references among them through one `remapRefs` function.

### Running and policy

`runAction(call, caller)` is the only way in. A call names a tool, pipeline or plugin, its options, its input and where the result goes. The caller is `person`, `pipeline`, `agent` or `mcp`, and `policy.ts` decides from the caller and the action whether to run, ask or refuse. Runs keep using `WorkerPool`, its cancel and its queue.

Every action has one effect class: `compute` (local, changes nothing), `read` (opens a workspace file), `write` (changes one), `external` (sends data out or downloads) or `destroy`.

### Rules for the build

- `src/bridge/actions.ts` is a new door for the interface, and ESLint gets a matching exception.
- The module loads only when a panel, pipeline or agent opens, so ordinary tool pages stay within the size budget test.
- The native apps’ `EngineHost` seam sits below this layer. The two do not conflict.

## Tools inside editors

Every tool opens from every editor in a side panel. It changes content in place wherever its output type fits, and otherwise inserts below or makes a new file.

### How it behaves

1. Select text, cells, a picture or a shape. The **Tools** button and a shortcut open a right-hand panel; on a phone it is a bottom sheet.
2. The panel lists three suggestions first, then recent tools, search and categories. It never lists all 682, which keeps the rule in `CLAUDE.md`. Suggestions come from the selection’s type and the existing `detect()`.
3. The tool shows its usual options and a live before-and-after preview. Slow tools wait for Run, as they do now.
4. The person picks **Replace**, **Insert below**, **New file** or **Copy**. A toast offers Undo.

With nothing selected, the target is the whole file. The panel always names its target, such as “Cells B2:D14”.

### Where results go

| Editor | Can be read | Result in place | Watch for |
| --- | --- | --- | --- |
| Docs (Tiptap, Yjs) | Selection, picture, table, whole text | Text, table, picture, code block | Keep the place with Yjs relative positions, because others may type meanwhile |
| Sheets (IronCalc) | Range, column, sheet | Cells, or new columns beside them | Formulas and values that start with `=` |
| Slides | Text box, picture, slide, deck | Text, picture | Pictures pass through the existing shrink step |
| Whiteboard (Excalidraw) | Selected shapes, their text, a picture | Text, picture beside the selection | The simple whiteboard gets whole-board export only |
| Diagrams and mind maps | One label, the whole diagram | Label text; a whole diagram through Mermaid | Validate with the existing `clean` functions before applying |
| Planner | One card or task, the whole plan as CSV | Card text; whole-plan import | As above |
| LaTeX and Markdown | Selection, whole source | Text, table and picture as source | LaTeX needs escaping and a table writer |

### Rules that prevent damage

- **Formatting in Docs:** if a text tool returns the same number of paragraphs, each block keeps its type and any formatting that covered the whole block. Partial bold or links are lost, so the preview says so.
- **Cells:** a switch chooses “each cell” or “the range as a table”. Each-cell runs go to the worker in one message through a new `runMany` call, capped at 5,000 cells. Cells with formulas are skipped unless the person includes them.
- **Formula injection:** a tool’s output is data. A value that starts with `=`, `+`, `-` or `@` and is not a number is stored as text, with a leading apostrophe. IronCalc shows it without the apostrophe.
- **Undo in Sheets:** IronCalc’s `pasteCsvText` writes a whole range as one undo step. I tested that on 0.9.1. The grid then needs the redraw that `rearrange` already does.
- **Sensitive tools** (25 of them) work, but their options and results never enter history, links or agent logs.

### Tools with their own screen

`ViewProps` gains `initial?: Piece` and `onResult?: (piece: Piece) => void`. A screen that supports them opens over the editor with the selection loaded and shows **Insert**. Start with the chart maker, photo editor, Mermaid, Markdown table, PDF annotate and background remover’s output. Screens with nothing to insert simply open in the panel.

## The ten features

### Backup and folder saving

- **Format:** one `.totum` file, a ZIP with a manifest and one entry per item. It covers documents and boards as Yjs updates, which today’s export leaves out. Old JSON exports still open.
- **Encryption:** optional, reusing the encrypt tool’s AES-256-GCM and Argon2id format, moved to `core`. That tool holds the whole file in memory with a 200 MB limit, so seal the backup in chunks. A lost passphrase cannot be recovered, and the screen must say so before it is set.
- **Backup folder:** the person picks a folder once, and the app writes a new backup there after changes, keeping the last 10. It writes a temporary file first, so a crash never spoils the last good copy.
- **Permission can lapse** between visits. Show “Backup paused, click to resume” in the file bar; never fail silently.
- **Real files:** a second switch also mirrors files as .docx, .xlsx, .pptx and .svg. It is one-way: edits made in the folder are not read back.
- **Browsers:** folder access works in Chrome and Edge. Firefox and Safari get a reminder and a download. The native apps use the platform port.
- Call `navigator.storage.persist()` on the first saved file. Nothing asks for it now.
- Restore shows what the file holds and adds copies by default instead of replacing.

### Send to

Replace `prepare()` calls with a `Piece` handoff. Every result gets one **Send to** menu with three groups: open files, a new Doc, Sheet, Slide or board, and matching tools. A file with several parts sends the chosen ones.

### Command palette

Add workspace files, actions for the open editor, and paste. Pasted text or files run through `detect()` and `identify()`, then the palette offers tools and “New Doc from this”. With an editor open, picking a tool opens the panel on the current selection.

### File pipelines

- A step becomes any action whose `takes` matches the previous `gives`. The editor offers only tools that fit.
- Lists of files flow through. “Each” tools run per file, “together” tools join the list, and a ZIP result can be split into its parts.
- Built-in steps: rename by pattern, filter by type, and zip.
- One failed file does not stop the rest. The end screen lists failures and retries only those.
- Results stay as Blobs and use the existing queue. Old text pipelines and recipe files open unchanged as version 1.

### Version history

- Give documents and boards a record in the workspace catalogue, so folders, trash, stars, search and versions work the same everywhere. Yjs stays the owner of their content.
- Their versions are saved Yjs states. Restoring writes the old content as a new edit. Loading an old state would merge with the current one and restore nothing.
- Add named versions, which are never pruned, and a preview before restoring.

### Linked embeds

```ts
interface Link { ref: Ref; view: "table" | "chart" | "image"; seen: string; at: number }
```

- An embed stores the link and a snapshot. Exports, shared copies and a missing source all use the snapshot, so nothing breaks.
- It refreshes when the source changes in any tab. In a shared document, only a device that holds the source refreshes it.
- The source is a stable reference, so a sheet range keeps pointing at the same cells when rows are inserted. If its cells are deleted, the embed keeps the snapshot and says the source is gone.
- Existing engine functions already draw flowcharts, mind maps, org charts, boards and schedules as SVG without a screen.
- Embeds do not nest, which rules out loops. Sheet and diagram into Doc comes first, then into Slides.

### Local AI

- Put one `ModelProvider` interface over the connected model and a new on-device one. Summary, translation, rewrite and PDF questions all use it.
- The on-device model runs through Transformers.js, already installed, on WebGPU in a worker. It is offered only when WebGPU is present, with the download size shown first. The model revision is pinned and fetched by the existing download worker.
- Choose the model by test: two or three candidates with a suitable licence, scored on 30 fixed tasks and timed on a laptop with integrated graphics. I am not naming one, because I have not measured any.
- Ask a PDF: extract text by page, pick the best passages with the search index, and answer with page links. If no passage fits, say so.

### Search inside files

- Add a `file` kind to the workspace, so PDFs, images and other files can be kept. Without it, “all your files” means only files made in the editors.
- Build the index in a worker, updated on save. Use SQLite with full-text search in its own module, src/engine/index/, because the knowledge base will use the same one. It can always be rebuilt from the files. Extractors for Office files, PDF and plain text exist in `core`.
- OCR is opt-in, runs when idle, and is cached by content hash. Results jump to the page or cell.

### Plugins

- A plugin is one file: a manifest in the shape of `ToolDeclaration`, plus code. It runs in the existing sandbox, which has no network or storage.
- Extend the sandbox to pass files as bytes. Raise the time limit only when the manifest asks and the person agrees.
- Installed plugins join the catalogue as `plugin:<id>` and work in the panel and pipelines. The agent and MCP cannot use one until the person allows that plugin.
- Installing shows the code and what it takes and gives. A public gallery needs hosting and review, so it waits.

### Device sync

- A QR code carries a pairing secret. Paired devices share a private room on the existing encrypted relay, which is the “small helper”. No new server is needed.
- Documents and boards merge through Yjs. Other files go by newest edit; if both sides changed, keep both and name one as a conflict copy.
- The relay allows about 200 KB per second per connection after a 30 MB burst, so large files need WebRTC later. Until then, sync skips files over 20 MB and lists them.
- Unpairing must create a new secret for the devices that stay.

## Agent and MCP

Both are callers of the action layer. The MCP server lets outside agents use the tools on files; the built-in agent works on the open workspace.

### A small set of functions, not 682

The declarations of all tools come to about 217 KB of JSON, far too much to send with each request. Both callers get the same few functions and look tools up:

| Function | Effect | MCP | Agent |
| --- | --- | --- | --- |
| `find_tools(query, takes?)` | compute | Yes | Yes |
| `describe_tool(slug)` | compute | Yes | Yes |
| `run_tool(slug, input, options)` | compute | Yes | Yes |
| `run_pipeline(steps, input)` | compute | Yes | Yes |
| `list_files()`, `read_file(id, part?)` | read | Allowed folders only | Workspace |
| `write_file(name, content)` | write | New files only | As a new file |
| `propose_edit(target, piece)` | write | No | Yes |

### MCP server

1. **`packages/mcp`, over stdio.** A pnpm workspace package that bundles the engine and runs it in Node, using `@modelcontextprotocol/server` 2.x. It starts with the 204 tools that pass in Node, plus the file conversions that do.
2. **Files:** the person names the allowed folders on the command line. Real paths are checked, so links cannot escape. Results are new files and never overwrite.
3. **Left out:** the 25 sensitive tools unless a flag turns them on, tools that send data out, and plugins.
4. **Image tools** need a canvas for Node. `@napi-rs/canvas` fits, but the root `pnpm-workspace.yaml` removes it for every package. Narrow that override, then add each tool as its samples pass.
5. **It cannot see files made on the website,** because those live in the browser’s storage. Access to the live workspace comes with the Windows app: a server on `127.0.0.1`, off by default, with a random token and checks on `Host` and `Origin`.

Chrome’s WebMCP could later offer the same functions to browser agents. Its trial was set to end with Chrome 156, so treat it as a thin adapter, not a base.

### Built-in agent

The loop lives in `src/engine/agent/`: ask the model, check policy, run functions, return results, repeat. It opens as a side panel in any editor and on the Files page. It shows a plain list of steps, a Stop button and one combined change to review.

Limits per task: 25 model turns, 60 tool runs and a token cap the person can change. The run is saved after each step, so a reload resumes it. A write whose outcome is unknown is never repeated.

### What the agent may do

Reading matters as much as writing: with a cloud model, a file the agent reads leaves the device.

| Without asking | Asks once per task | Asks every time | Never |
| --- | --- | --- | --- |
| Find tools and run local ones on content it already has | Read files the person did not attach | Move a file to the trash | Delete for good or empty the trash |
| Read the open file and attached files | Edit files without a review of each change | Run a plugin or custom code | Read passwords, keys, the vault or secret options |
| Prepare a draft or a proposed edit | Create several files | Download a model or engine | Change permissions, settings, sharing or backups |

- An edit is a proposal by default. The person sees before and after and presses Apply. A version is saved first.
- Approval covers the exact action and content shown. If either changes, it asks again.
- The first message to each model address needs consent, as now.
- **Prompt injection:** file and tool text is marked as data, but that only lowers the risk. The real protection is that no function can send data anywhere except the chosen model, and none can grant itself more.

### Where the model comes from

| Source | Cost to the person | Use |
| --- | --- | --- |
| Their own server, such as Ollama or LM Studio | None | Works today for chat. Private; needs a model that can call tools |
| Their own API key | Their provider’s price | Best results. Text goes to that provider |
| On-device model | None | Summary and rewriting first. The agent only if the model passes the tool-calling tests |

- There is no shared TotumForge key. A public site without a backend cannot keep one secret.
- `model-worker.js` needs tool definitions, tool calls in streamed answers and token counts. Its security policy stays as it is.
- Add a native Claude Messages adapter beside the OpenAI-style one. Anthropic says its OpenAI-compatible layer is mainly for testing, ignores strict tool schemas and has no prompt caching.
- Keys sit in plain localStorage today. Offer “this session only” and make it the default for new keys; the native apps use the system’s credential store.

### Loom Grid’s harness

For the agent, reuse the harness’s design, not its code. Its risk classes, exact-match approvals, data marking, limits and never-repeat rule are all in this plan. Its file tools and verifier need Node, and it has no streaming. Loom Grid’s workflow engine is a separate package and is a good fit for automation; see Later phases.

## Build order

One pull request per row, each useful on its own. Size is relative: S, M or L.

| # | Pull request | Done when | Needs | Size |
| --- | --- | --- | --- | --- |
| 1 | **Backup:** new format, documents and boards included, encryption, persistent storage | A full workspace survives erase and restore with its file IDs; restoring as copies rewrites references; a wrong passphrase changes nothing; old exports open | None | M |
| 2 | **Backup folder** and the one-way file mirror | Closing the tab mid-write leaves the last backup readable; lost permission is shown | 1 | M |
| 3 | **Action layer:** pieces, `gives`, matching, `runAction`, policy, stable references | Every sample matches its declared `gives`; `NOT_TEXT` is gone; page size budgets hold; an anchor in a Doc survives edits, a reload and a shared session | None | M |
| 4 | **Send to** everywhere | SQL or CSV result to a Sheet, chart to Slides and diagram to a Doc, each without a download | 3 | M |
| 5 | **Tools panel** in Docs and Sheets | The checks below pass in both | 3 | L |
| 6 | **Tools panel** in Slides, boards, diagrams, Planner, LaTeX and Markdown; Insert from tool screens | The same checks pass in each | 5 | L |
| 7 | **Palette:** files, paste, editor actions | Paste JSON, a PDF and an image; the right tool is in the first three each time | 3, 5 | S |
| 8 | **File pipelines** | 200 images are compressed, watermarked, renamed and zipped; one broken file is reported alone | 3 | M |
| 9 | **One catalogue and version history** for documents and boards | Restore works while a second person is connected | 1 | M |
| 10 | **Linked embeds** | An edited range updates an open Doc in another tab; deleting the source keeps the snapshot | 4, 9 | L |
| 11 | **MCP server** over stdio | A client finds and runs a tool; a path outside the allowed folder is refused; the server is built apart from its transport, so HTTP can be added for n8n | 3 | M |
| 12 | **Agent** with connected models | The permission table is a test suite, run against a scripted fake model | 5, 9 | L |
| 13 | **Library files, search index and OCR** | A phrase in a scanned PDF is found and opens its page | 9 | L |
| 14 | **On-device AI** and Ask a PDF | Works offline after one download; answers cite pages | 12, 13 | L |
| 15 | **Plugins** | A plugin works in the panel and a pipeline; an attack plugin reaches no network, storage or page | 5, 8 | M |
| 16 | **Device sync** | Edits made offline on both sides lose nothing | 9 | L |

Pull requests 1 and 3 do not touch each other, so either can wait on review without blocking the other.

### Checks for every editor (5 and 6)

- A tool runs on a selection, and one Undo returns the exact earlier content.
- Changing the selection while a slow tool runs never overwrites the new content.
- Cancel leaves the file untouched.
- The whole flow works by keyboard and at 390 px wide, and passes axe in both themes.
- The panel follows `DESIGN.md` and is reviewed on screenshots at 9/10 or better before the pull request opens.

### Working with what is in progress

- Finish the open queue first: pull request 9, then the API client and the built tools. Declare `gives` for new tools as they arrive once 3 has merged.
- Pull requests 7 and 8 change `output.ts` and `next.config.ts`. Extend their `Platform` interface with `folder` and `secrets` instead of adding a second one.
- Commit this plan as `docs/suite-plan.md` with pull request 1, and keep `docs/parity.md` in step.
- Merging deploys the live site, so the existing merge approval rule stays.

## Later phases

These start only after the 16 pull requests are built. Automation comes first; the order after it is a recommendation.

| Phase | What it adds | Builds on |
| --- | --- | --- |
| A. Automation | Rules that run tools when something happens, through Loom Grid or the person’s own n8n | Action layer, pipelines, Windows app |
| B. Knowledge base | Links, properties, views and questions across every file type | Stable references, search index, on-device AI |
| C. Developer platform | The engine as an npm package and a command line tool | The Node bundle made for the MCP server |
| D. Build your own apps | Forms, buttons and views over a Sheet | Properties and views from B, automation from A |
| E. Everywhere | Browser extension, Windows right-click menu, Android share menu | Native apps, action layer |
| F. Community | A gallery of templates, pipelines and plugins in a GitHub repo | Plugins, recipe files |

### A. Automation

**Yes, use Loom Grid,** as an embedded library behind an adapter. Take `@loomgrid/contracts` and `@loomgrid/engine` only; leave out its SQLite store, command line, API, web studio and agent harness.

I tested this in Chromium. With a stand-in for `node:crypto` and an in-memory store, a Loom Grid workflow ran a real TotumForge tool, paused for approval, resumed and finished. Starting it twice with the same key ran the tool once.

| Job | Who does it |
| --- | --- |
| Step order, conditions, templates, approval pauses, delays, run records, duplicate protection | Loom Grid |
| Triggers: folder, schedule, file saved, manual | TotumForge. Loom Grid has none |
| Running a tool or editing a file | `runAction`, with the caller `automation` |
| Retries for a step | TotumForge’s adapter, for steps that change nothing. Loom Grid runs each step once |
| Lists of files | A TotumForge pipeline as one step. Loom Grid’s `loop` and `map` steps have no code behind them |
| Continuing after a crash | A small addition to Loom Grid. It resumes paused runs, but offers no way to continue one that stopped mid-step |

#### The adapter

```ts
// src/engine/automation/loomgrid.ts
export const actionStep = (deps: Deps): NodeHandler => async (ctx) => {
  const call = readCall(ctx.node.config, ctx.outputs);          // files travel as references
  const verdict = deps.policy(call, "automation", ctx.run.workflowId);
  if (verdict === "refuse" || ctx.resume?.decision === "REJECTED") throw refused(call);
  if (verdict === "ask" && !ctx.resume)
    return { kind: "pause", pauseKind: "human_review", reenter: true, summary: describe(call) };
  const act = async () => toJson(await deps.runAction(call, "automation"));
  const output = call.effect === "compute"
    ? await withRetries(act)
    : (await runWithWriteLedger(ctx.store, { runId: ctx.run.id, nodeId: ctx.node.id, attempt: 1 }, act)).output;
  return { kind: "completed", output };
};
```

- A second adapter implements Loom Grid’s `StateStore` over the workspace storage. Claiming a write must be atomic, so it needs one IndexedDB transaction and a lock that lets only one tab run automations.
- Loom Grid passes JSON between steps. Files go into a scratch store and travel as references.
- An `AutomationRunner` interface sits in front, so Loom Grid can be replaced without touching the screens.
- **Permissions:** each automation is granted its folders and actions when it is switched on. It can never delete for good. Anything outside the grant pauses and asks.
- The adapter should ignore the files an automation writes itself, or a folder rule would trigger itself for ever.

#### Where it runs

| Place | What works |
| --- | --- |
| Windows app | Everything. Rust watches folders and keeps time, the app stays in the tray, and Loom Grid runs in the app’s web view beside the tools. No Node process is needed |
| Website | Manual runs, and schedules while a tab is open. Missed runs are offered when the site is next opened |
| Android app | Manual runs and Share at first. Background work is limited by the system |

#### n8n

Connect to the person’s own n8n; do not bundle it. n8n is not a second runner inside TotumForge. It is an outside caller of the same actions, and an automation step can also call it.

| Direction | How | Limits |
| --- | --- | --- |
| n8n uses TotumForge | The MCP server over HTTP, on the same machine as n8n, called from n8n’s MCP Client node | n8n Cloud cannot reach a server on the person’s PC. n8n in Docker needs its host name allowed |
| TotumForge starts n8n | A “Send to n8n” action posts to a webhook in the person’s workflow | Webhooks accept 16 MB by default |
| A tidier step list in n8n | A small `n8n-nodes-totumforge` package that calls the same local server | n8n’s verified nodes must be MIT, have no runtime dependencies and not touch files, so the engine cannot be inside it |

- **From the website,** the webhook call needs its own locked-down worker, as the model connection has. n8n allows all origins by default, but its docs limit that setting to requests without a preflight check, and a call with an auth header has one. A plain `http` address on another computer is blocked by the browser. The Windows app avoids both by sending from Rust.
- The first send to each address needs consent, and the screen shows what is sent. Webhook secrets are stored like model keys.
- **Licence:** n8n’s FAQ does not allow outside users to build their own workflows through your product without an agreement. Calling pre-built workflows by webhook is allowed. It does not mention connecting to a user’s own n8n. That should be fine because TotumForge ships no n8n code, but this is my reading and not legal advice; ask license@n8n.io before charging for it.
- Build order: Loom Grid with manual and folder triggers, schedules, HTTP for the MCP server and “Send to n8n”, then the n8n package.

### B. Knowledge base

Like Obsidian, but a link can point into any file type: a cell range, a slide, a diagram step or a PDF page. The new module is `src/engine/knowledge/`. It reads files through the workspace and never owns them.

#### 1. Links, backlinks and search

- Type `[[` in any editor to find a file, then a heading, range, slide or page inside it. The link stores a stable reference and shows the current name, so renaming breaks nothing.
- A side panel lists **linked here** and **mentioned but not linked**, with one click to link a mention.
- Hovering a link previews the target. A deleted target shows as broken with its last known name.
- Search uses the SQLite index from pull request 13, with two more tables, `links` and `properties`.
- SQLite keeps its index in the browser’s private file system, which needs no special headers. Only one tab can hold it at a time, so one tab owns the index and the others ask it.

#### 2. Properties and views

- Every file can have tags and typed properties: text, number, date, checkbox, choice and link. They live in the workspace record, and in the YAML block of Markdown files.
- A saved view is a filter, a sort and a layout: table, board or calendar. Editing a card in a view edits the file’s property. The board reuses the kanban screen.
- Daily notes and templates belong here, since they are only new files with set properties.

#### 3. Obsidian vaults and the graph

- Import a vault by picking its folder. Keep `[[Note#Heading|name]]`, `^block-id`, tags, properties and attachments, and list anything not understood. Obsidian plugins are not run.
- **Two-way folder for Markdown only.** Other formats stay one-way. Compare the time and content hash before each write; if both sides changed, keep both. The Windows app watches the folder, while the website checks when it gets focus and works only in Chrome and Edge.
- When a vault note links to a Sheet or slide, write a normal Markdown link with a readable name, so the note still makes sense in Obsidian.
- The graph opens on the current file and its neighbours. The whole graph is a second view with filters by tag, type and folder.

#### 4. Meaning-based search and Ask your files

- A small on-device embedding model adds results that match by meaning. It is opt-in and extends the model work in pull request 14.
- Answers cite the exact block, cells or page, and open there. With no good match, it says so.
- With a cloud model, the chosen passages are sent, so the agent’s rules for reading apply. Files can be marked private and are then never sent.

#### Done when

- 5,000 files index in the background without slowing typing, and a search answers within 100 ms on a normal laptop
- Deleting the index and rebuilding it gives the same links and results
- An imported vault, written back unchanged, is identical byte for byte

### C to F in brief

- **Developer platform:** publish the engine and a command such as `totumforge run json-formatter file.json`. It is cheap once the MCP bundle exists. Publishing needs a licence for the repo, which it does not have, and your approval.
- **Build your own apps:** start with a form that adds rows to a Sheet and one list view. Sharing such an app with other people needs a backend.
- **Everywhere:** Windows right-click and Android Share come with the native apps. The browser extension is separate, asks for the current page only, and passes content to the site.
- **Community:** a GitHub repo of recipe and plugin files, checked by CI and reviewed by hand. Plugins install by the same consent screen as any other.

## Risks and defaults

| Risk | Response |
| --- | --- |
| An apply damages a file | Stale check, one-step undo, and a saved version before agent edits |
| Pages get heavier | Load the layer on demand; keep the existing budget tests |
| Large batches run out of memory | Blobs between steps, a queue limit, one file at a time for heavy engines |
| An agent leaks a private file to a cloud model | Reading needs scope; the panel shows which files were sent |
| The MCP bundle breaks when a tool uses the browser | Samples decide the list; CI runs them in Node |
| Sync loses an edit | Keep both copies on conflict; sync ships last, after backup and versions |

### Defaults chosen

These stand unless you change them:

- Backup comes before the tools panel.
- Agent edits wait for Apply by default.
- The MCP server runs from the repo first. Publishing it to npm is a separate step that needs your approval.
- Plugins have no public gallery for now.
- Folder files are written one way only.

### Not tested yet

- Placing results in each editor; only IronCalc’s range write, undo, text escape and range anchors were tried, outside the screen
- The Node build of the engine as a bundle, and image tools with a Node canvas
- Any on-device language model
- Which cloud providers accept calls from a web page; some refuse

### Sources

- [totumforge-app](https://github.com/KashyapKathiriya/totumforge-app) at `2af3edd`, and the native apps plan in [pull request 7](https://github.com/KashyapKathiriya/totumforge-app/pull/7)
- [MCP TypeScript SDK v2](https://ts.sdk.modelcontextprotocol.io/v2/)
- [WebMCP: Intent to Experiment](https://groups.google.com/a/chromium.org/g/blink-dev/c/gmYffo5WOE8)
- [File System Access support](https://web-platform-dx.github.io/web-features-explorer/features/file-system-access)
- [Claude’s OpenAI compatibility limits](https://platform.claude.com/docs/en/api/openai-sdk)

* n8n: [licence FAQ](https://docs.n8n.io/n8n-community-license/community-license/license-faq.md), [webhook node](https://docs.n8n.io/integrations/builtin/core-nodes/n8n-nodes-base.webhook.md), [rules for verified nodes](https://docs.n8n.io/connect/create-nodes/build-your-node/reference/verification-guidelines.md)
* [SQLite storage in the browser](https://sqlite.org/wasm/doc/trunk/persistence.md)
* [Obsidian links](https://obsidian.md/help/links)

# TotumForge

**305 browser tools that run on your own device.** Format code, merge PDFs, convert images, make passwords and more, without uploading your files.

**[Open the live app →](https://totumforge-app.vercel.app)**

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="docs/screenshots/home-dark.png">
  <img src="docs/screenshots/home-light.png" alt="TotumForge home page with the JSON formatter running on an example">
</picture>

| A tool page | All tools |
| --- | --- |
| ![JSON formatter with input, output and options](docs/screenshots/json-dark.png) | ![All 305 tools in 12 categories](docs/screenshots/tools-dark.png) |

## What it does

- **305 tools in 12 categories**: developer, text, data, PDF, images, color, security, files, calculators, media, everyday and AI.
- **A workspace**: documents, spreadsheets, slides, whiteboards, diagrams and plans, kept as files in your browser with folders, search, trash, versions and backup. [How it compares with Google Workspace](docs/parity.md).
- **Local first**: tools run in web workers in your browser, and the pages' security headers stop them sending data to another site.
- **Works offline** for pages you have already opened.
- **Documents and whiteboards you can work on together**, through an end-to-end encrypted link.
- **Pipelines, run history and custom tools** to chain and reuse work.
- **Your layout**: move and resize the home page, pick a look, light or dark.
- **Optional AI**: chat, summarize and translate with a model you connect, such as Ollama or a cloud service with your own key. Nothing is sent until you agree.

## Built with

Next.js (App Router), React, TypeScript, Tailwind CSS, Web Workers, WebGL, Vitest and Playwright, deployed on Vercel.

## Run it

```
pnpm install
pnpm dev      # http://localhost:3000
```

| Command                       | What it does                                                                                       |
| ----------------------------- | -------------------------------------------------------------------------------------------------- |
| `pnpm build`                  | Production build                                                                                   |
| `pnpm test`                   | Runs every tool's samples and the unit tests (needs Node 22.12 or newer)                           |
| `pnpm test:browser`           | Tries the built app in Chromium, Firefox and WebKit. Run `pnpm exec playwright install` once first |
| `pnpm typecheck`, `pnpm lint` | Types, and the rules that keep the layers apart                                                    |

## Two parts and a bridge

```
src/engine    The tools. No React, no CSS, no page. Runs in a web worker.
src/bridge    The only link: lists tools, runs them, cancels them.
src/visual    Everything you see: shell, home, catalogue, tool pages, looks.
src/app       Routes only.
```

The visual layer draws a tool from its declaration, so a new tool needs no interface code. ESLint fails when one part reaches into another.

## Files

`src/engine/workspace` keeps the files: names, folders, stars, trash, versions, search and backup, over a small storage interface with an IndexedDB and a memory version. It has no React or page code. The screens reach it through `src/bridge/workspace.ts`, and `src/visual/workspace` holds Home, Files, the launcher and the frame around every editor. A new kind of file is a line in `engine/workspace/kinds.ts` and a screen that reads and writes it with `fileStore`. Documents and whiteboards are kept by the collaboration engine below, and are listed beside the others.

## Adding a conversion

`src/engine/convert/formats.ts` lists the formats and `graph.ts` says which can become which: a file is read into a shared shape (document, table, data, picture, cues, places or archive), crosses at most one bridge and is written out. Add a format there with its reader or writer in `convert/io/`, and every route it opens gets a page, a sample and a test.

## Adding a tool

Create `src/engine/tools/<slug>/` with:

- `tool.ts`: name, category, aliases, inputs and options, written with `defineTool`
- `run.ts`: exports `run(inputs, options, context)`. Throw `ToolError` with a fix the user can act on
- `samples.ts`: inputs with the expected output or error. These are the tests
- `detect.ts` (optional): recognizes text pasted on the home page
- `sample-files.ts` (optional): files for "Try a sample"

`pnpm dev`, `build` and `test` find the folder by themselves. Search, categories, the menu, the home page and the page at `/tools/<slug>` follow from the declaration.

## Working together

The document editor (Tiptap) and the team whiteboard (Excalidraw) use one engine, `src/engine/collab`, which has no React or page code and can be used by another site. It keeps each document as Yjs data in IndexedDB. Nothing connects until you share. A link holds its key after the `#`, which is never sent to a server: changes are sealed with AES-256-GCM, edits are signed with a key that only the edit link has, and `/api/collab` only passes the sealed frames on. With a private Vercel Blob store connected to the project, `/api/collab/copy` also keeps the last sealed copy (up to 4 MB), so a link opens when nobody else is online; stopping sharing deletes it. Without a store, a link opens while someone who has the document is online.

On Vercel the route is a WebSocket function, and Vercel Queues links its instances. Set `COLLAB_DISABLED=1` to turn sharing off. Away from Vercel, `node scripts/serve-collab.mjs` serves the built site with its own relay; `pnpm dev` has none.

## What is saved, and what is downloaded

The look and the home page layout are saved in localStorage. The bench, recent tools, presets and shortcuts are saved in IndexedDB. Favorites from the first version become the bench. Run history, pipelines, custom tools, workspaces, notes, timers and drafts are saved in localStorage, the workspace's files are saved in IndexedDB, and Settings can export all of it to one file. History never records sensitive tools or input contents.

Chat, summarize and translate send text to a model that you connect, such as Ollama or LM Studio on your computer or a cloud service with your key. It uses the OpenAI format. Nothing is sent until you agree for that address. The pages cannot contact other sites; for these tools only `public/model-worker.js` can. A server may need to allow the app's address, for Ollama with `OLLAMA_ORIGINS`. Connections and keys stay in this browser and are not exported.

In a production build a service worker (`public/sw.js`) keeps pages you have opened so they work offline.

PDFs made from text use the fonts built into PDF readers, plus DejaVu Sans (also copied to `public/vendor`) for letters they lack, such as the rupee sign.

Background remover (MODNet, U²-Net), Image upscaler (Swin2SR) and Speech to text (Whisper tiny) run Apache-2.0 models on the device with ONNX Runtime. After the user agrees, `public/download-worker.js`, the only part allowed to reach huggingface.co, fetches the model once and keeps it in the browser.

Speech to text also offers TinyASR (Telegram, Apache-2.0, 75 languages). Its WebAssembly build is `public/tinyasr.wasm`, copied unchanged from the tinyasr repository at the commit named in `public/tinyasr.NOTICE.txt`, with its licence beside it. Its model files come from huggingface.co, at a pinned revision, through the same downloader. `src/engine/tools/speech-to-text/tinyasr.ts` wraps its C interface.

HEIC photos are opened with libheif (LGPL-3.0, through libheif-js), loaded only when a browser cannot read one itself.

Background remover (MODNet, U²-Net), Image upscaler (Swin2SR) and Speech to text (Whisper tiny) run Apache-2.0 models on the device with ONNX Runtime. After the user agrees, `public/download-worker.js`, the only part allowed to reach huggingface.co, fetches the model once and keeps it in the browser.

Speech to text also offers TinyASR (Telegram, Apache-2.0, 75 languages). Its WebAssembly build is `public/tinyasr.wasm`, copied unchanged from the tinyasr repository at the commit named in `public/tinyasr.NOTICE.txt`, with its licence beside it. Its model files come from huggingface.co, at a pinned revision, through the same downloader. `src/engine/tools/speech-to-text/tinyasr.ts` wraps its C interface.

HEIC photos are opened with libheif (LGPL-3.0, through libheif-js), loaded only when a browser cannot read one itself.

Image to text uses Tesseract.js. `scripts/copy-assets.mjs` copies its files from `node_modules` to `public/vendor` (not in Git), so the app serves them itself. The page asks before it loads them, about 7 MB, once, plus about 2 MB for Hindi or Spanish. PDF to images uses PDF.js, whose fonts and decoders are copied the same way and only load for a PDF that needs them.

## Contact

mesnalysis2011@gmail.com

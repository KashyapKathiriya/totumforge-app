# TotumForge

**Live at [totumforge-app.vercel.app](https://totumforge-app.vercel.app).** Every push to `main` redeploys it.

A local-first toolkit built with Next.js, React and TypeScript. Your files stay in the browser: the app's security headers stop pages from sending anything to another site.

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

## Adding a tool

Create `src/engine/tools/<slug>/` with:

- `tool.ts`: name, category, aliases, inputs and options, written with `defineTool`
- `run.ts`: exports `run(inputs, options, context)`. Throw `ToolError` with a fix the user can act on
- `samples.ts`: inputs with the expected output or error. These are the tests
- `detect.ts` (optional): recognizes text pasted on the home page
- `sample-files.ts` (optional): files for "Try a sample"

`pnpm dev`, `build` and `test` find the folder by themselves. Search, categories, the menu, the home page and the page at `/tools/<slug>` follow from the declaration.

## What is saved, and what is downloaded

The look and the home page layout are saved in localStorage. The bench, recent tools, presets and shortcuts are saved in IndexedDB. Favorites from the first version become the bench. Run history, pipelines, custom tools, workspaces, notes, timers and drafts are saved in localStorage, and Customize can export all of it to one file. History never records sensitive tools or input contents.

Chat, summarize and translate send text to a model that you connect, such as Ollama or LM Studio on your computer or a cloud service with your key. It uses the OpenAI format. Nothing is sent until you agree for that address. The pages cannot contact other sites; only `public/model-worker.js` can. A server may need to allow the app's address, for Ollama with `OLLAMA_ORIGINS`. Connections and keys stay in this browser and are not exported.

In a production build a service worker (`public/sw.js`) keeps pages you have opened so they work offline.

Image to text uses Tesseract.js. `scripts/copy-assets.mjs` copies its files from `node_modules` to `public/vendor` (not in Git), so the app serves them itself. The page asks before it loads them, about 7 MB, once. PDF to images uses PDF.js, whose fonts and decoders are copied the same way and only load for a PDF that needs them.

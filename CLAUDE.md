# TotumForge — Claude handoff

## Goal and user preferences

Build a personal, local-first collection of useful browser utilities inspired by https://jellykit.site/. The user is technical and expects a well-designed, functional product, not a generic SaaS landing page or a superficial mockup. A future public release is possible, but the current work is for personal local use.

**Run and develop locally. Do not deploy, publish, create a hosted Site, or move the project to ChatGPT hosting without a new explicit request.** Process user files in the browser wherever practical, and disclose any network dependency. Preserve existing work and uncommitted changes; inspect `git status` before editing.

The approved look is “Silk”, chosen by the user on 24 December 2026: thin two-tone headlines, flowing ribbons of color drawn in WebGL, full-color icons, and real tool results as the pictures, in light and dark. It replaces the earlier “precision workshop” look with its zinc surfaces, amber accent and category rail. DESIGN.md and the mock-up `design/totumforge-silk.html` record it, so follow them.

What the user has said about design: customization means arranging the page itself, so tools can be moved and resized, and fonts and sizes changed; icons in full color, not one color and its shades; beautiful animation; polished, premium and close to the tech and AI industry; light and dark; user customization. Rejected: generic purple, childish or illustrated scenes, and anything that reads as a copy of JellyKit (a sidebar with a grid of cards). They like Stripe's site, as a direction and not as something to copy. Never publish mock-ups; the user opens them locally.

## Project and commands

- Project root: `C:\Users\kashy\Desktop\Programming\TotumForge\totumforge-app`
- Stack: Next.js App Router, React, TypeScript, Tailwind CSS, plain CSS with tokens, lucide-react, @cantoo/pdf-lib, pdfjs-dist, tesseract.js, hash-wasm, diff, uqr, jsqr and fflate. See `package.json` and lockfile for installed versions.
- Package manager: pnpm, chosen by the user. Do not add a `package-lock.json`.
- Start: `pnpm install` then `pnpm dev`; open `http://localhost:3000`. Build: `pnpm build`.
- The user explicitly asked to stop a previous server on port 3000. Avoid leaving background servers running unless useful or requested; stop any server you start when finished.
- Read `AGENTS.md` and the relevant installed `node_modules/next/dist/docs/` before changing Next.js behavior; the project uses `cacheComponents` and `partialPrefetching`.

## Architecture

The site is a tool engine and a visual layer with one bridge between them. README.md explains how to add a tool. DESIGN.md records the approved look.

- `src/engine/`: the tools and what they share. No React, CSS or DOM. `core/contract.ts` defines what a tool declares and returns. `tools/<slug>/` holds one tool. `*.generated.ts` come from `scripts/generate-registry.mjs`, so never edit them by hand.
- `src/bridge/`: the only link. `index.ts` is what the visual layer may import. `pool.ts` runs tools in web workers and cancels them.
- `src/visual/`: `shell/` (top navigation, search, customize, shortcuts), `home/` (a grid of parts that the user moves and resizes: the bench with its tabs, panels for single tools, and the bands of real results; `lib/layout.ts` describes a layout), `catalogue/`, `tool/` (one page for each layout: text, batch, join), `components/` (icons, silk, controls), `lib/` (settings, saved library, search, icon shapes, the silk shader) and `styles/`.
- `src/app/`: routes only. `next.config.ts` sets the security headers.
- ESLint enforces the boundaries, and that tools do not import each other.
- Settings: `src/visual/lib/prefs.ts` (localStorage, applied before the first paint) and `library.ts` (IndexedDB).

Current tools: JSON formatter, Base64 converter, URL encoder, UUID generator, text diff, regex tester, JWT decoder, timestamp converter, word counter, text cleaner, case converter, merge PDF, split PDF, PDF to images, image converter, resize image, remove image metadata, color converter, password generator, hash generator, QR code generator, image to text, line tools, find and replace, extractor, slug generator, list compare, lorem ipsum, HTML entity converter, URL parser, number base converter, unit converter, date calculator, percentage calculator, JSON diff, escape and unescape, semver tool, Unix permissions, JSON flattener, NDJSON tools, table converter, HMAC generator, random secret, Unicode inspector, data size and transfer time, statistics calculator, Base-N encoder, cron helper, JWT signer, key pair generator, wrap and indent, text analyzer, Morse and ciphers, Roman numerals, ratio calculator, prime and factor tools, duration calculator and random picker. Nothing is loaded from other sites. The files that Tesseract and PDF.js need while they run are copied to `public/vendor` by `scripts/copy-assets.mjs` and served by the app; Tesseract's only after the user agrees.

Lists show categories, never every tool at once: the home page, the menu and `/tools` link to one page for each category, and only that page lists its tools. Search, the user's own bench and recent tools are the exceptions. Keep it that way as the catalogue grows.

## Current status and verification

Phases 0 and 1 of the approved spec are done and phase 2 has started: 58 tools run on the new engine with the approved look. Run `pnpm typecheck`, `pnpm lint`, `pnpm test` and `pnpm test:browser` after changes. The browser tests cover every tool, keyboard use, axe accessibility rules in both themes and three widths.

The code is in the private GitHub repository `KashyapKathiriya/totumforge-app`. The user asked for work to be done in the cloud and pushed there. Do not reset or discard uncommitted work on their computer. The user's next request should determine what to work on next; avoid assuming a redesign is authorized.

## Previously created hosted copy

An earlier assistant mistakenly created a private ChatGPT-hosted TotumForge Site. The user explicitly requested its removal. As of the last attempt it was still deployed because the available Sites tools exposed no delete or unpublish action. Do not assume it was deleted; if the user asks, use available management controls to investigate or explain the blocker. This hosted copy is separate from the local project and must not become the deployment target for future work.

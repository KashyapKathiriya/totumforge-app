---
name: TotumForge
description: Local-first browser tools, shown with thin type, flowing silk and real results.
colors:
  bg: "#ffffff"
  surface: "#ffffff"
  soft: "#f3f7f6"
  line: "#e2e9e8"
  edge: "#cbd6d4"
  line-strong: "#7b8f8c"
  text: "#08211f"
  muted: "#4e6664"
  accent: "#00705c"
  on-accent: "#ffffff"
  danger: "#b3261e"
  added: "#166534"
  code-key: "#1650ea"
  code-text: "#00755a"
  code-value: "#a84300"
  dark-bg: "#0e0f12"
  dark-surface: "#17181c"
  dark-soft: "#202227"
  dark-line: "#2a2c33"
  dark-edge: "#3a3d45"
  dark-line-strong: "#757a86"
  dark-text: "#f1f2f4"
  dark-muted: "#a9adb7"
  dark-accent: "#8fb4ff"
  dark-on-accent: "#09090b"
  dark-danger: "#ffa595"
  dark-added: "#86efac"
  dark-code-key: "#86b1ff"
  dark-code-text: "#6fe0b4"
  dark-code-value: "#ffb866"
typography:
  headline:
    fontFamily: "Hanken Grotesk, system-ui, sans-serif"
    fontSize: "clamp(2rem, 4.3vw, 3.875rem)"
    fontWeight: 350
    lineHeight: 1.1
    letterSpacing: "-0.03em"
  section-title:
    fontFamily: "Hanken Grotesk, system-ui, sans-serif"
    fontSize: "clamp(1.75rem, 2.7vw, 2.5rem)"
    fontWeight: 350
    lineHeight: 1.18
    letterSpacing: "-0.03em"
  tool-title:
    fontFamily: "Hanken Grotesk, system-ui, sans-serif"
    fontSize: "1.875rem"
    fontWeight: 350
    letterSpacing: "-0.03em"
  body:
    fontFamily: "Hanken Grotesk, system-ui, sans-serif"
    fontSize: "0.9375rem"
    fontWeight: 400
    lineHeight: 1.5
rounded:
  control: "2px"
  panel: "4px"
components:
  button-primary:
    backgroundColor: "{colors.accent}"
    textColor: "{colors.on-accent}"
    rounded: "{rounded.control}"
    height: "36px"
  button-primary-dark:
    backgroundColor: "{colors.dark-accent}"
    textColor: "{colors.dark-on-accent}"
    rounded: "{rounded.control}"
    height: "36px"
  panel:
    backgroundColor: "{colors.surface}"
    textColor: "{colors.text}"
    rounded: "{rounded.panel}"
---

# TotumForge design system

This file is the single source of truth for type, color, spacing and layout. Every design skill follows it. Where a skill's own rules disagree, this file wins. Accessibility and the user's direct instructions outrank it.

This is the look approved from the local mock-up `design/totumforge-silk.html`, called Silk. The code for it lives in `src/visual/styles/`, and the values above are the ones in `tokens.css`.

## Overview

Quiet type and one moving thing. Headlines are large and thin, surfaces are plain, and the color sits in the silk and, quietly, in the icons. The pictures on the site are real results from the tools. The home screen works at once: the panel under the headline holds the user's own tools, ready to use.

It should feel polished and technical, never childish. It takes Stripe's calm as a direction and copies neither Stripe nor JellyKit.

## Colors

- One choice, the color set, drives the accent and the silk together.
- The accent marks the primary action, focus and the active item. Nothing else.
- Light and dark are equal. The `dark-` tokens replace their light counterparts.
- Text contrast is at least 4.5:1; control borders are at least 3:1.
- `line` and `edge` are decorative. Inputs use `line-strong`.
- Color never carries meaning alone. Pair it with an icon, sign or text.
- `code-key`, `code-text` and `code-value` color code output. `added` and `danger` color a diff.

### Color sets

| Set | Accent, light | Accent, dark | Silk |
| --- | --- | --- | --- |
| Meadow (default) | `#00705c` | `#8fb4ff` | light `#0a9f86` `#5fd08a` `#d3f05a` `#4cc4ff` `#1a55ee`, dark `#0c2fd6` `#2a86ff` `#7ee3ff` `#0a7fb5` `#1a55ee` |
| Coral | `#c2350f` | `#ff9d7d` | `#e8331c` `#ff7a4a` `#ffd08f` `#ff86a6` `#b3164b` |
| Ocean | `#1546dd` | `#8fb4ff` | `#0c2fd6` `#2a86ff` `#7ee3ff` `#c9fbef` `#0a7fb5` |
| Amber | `#9a4a00` | `#f9b13c` | `#d9560b` `#f6a623` `#ffe58f` `#8fd6c4` `#12718a` |
| Rose | `#be123c` | `#fb8da0` | `#c2184b` `#ff5c8a` `#ffd0da` `#ffb27a` `#e0451f` |
| Graphite | `#263038` | `#dfe7ea` | `#4b5560` `#98a3ad` `#e6ebee` `#b9c3ca` `#2b333b` |

The user can also pick any one color. The silk is then made from its lighter and darker shades, and Customize warns when contrast is below 4.5:1.

### Warm greys

| Token | Light | Dark |
| --- | --- | --- |
| bg | `#fbf6ec` | `#14110d` |
| surface | `#fffdf8` | `#1d1914` |
| soft | `#f3ecdd` | `#28231c` |
| line | `#e8dfcc` | `#38312a` |
| edge | `#d6cbb4` | `#4e4539` |
| line-strong | `#8b8370` | `#857b6c` |
| text | `#241f17` | `#f7f2e9` |
| muted | `#5e5646` | `#bbb1a0` |

### Looks

| Look | Theme | Colors | Greys | Text | Density | Corners | Font | Options panel |
| --- | --- | --- | --- | --- | --- | --- | --- | --- |
| Silk (default) | System | Meadow | Cool | Regular | Default | 2px | Hanken Grotesk | Right |
| Glass | System | Ocean | Cool | Regular | Default | 4px | Hanken Grotesk | Right |
| Terminal | Dark | Meadow | Cool | Small | Compact | 0 | Fira Code | Left |
| Paper | Light | Coral | Warm | Regular | Comfortable | 4px | Manrope | Right |
| Ledger | Light | Graphite | Cool | Small | Compact | 1px | Geist | Top |

## Silk

- `components/Silk.tsx` draws it with WebGL. `ribbon` is for the home headline only; `waves` is for page heads and behind results.
- It belongs to the page, not to controls: never inside a button, an input or a panel that is being worked in.
- It moves slowly, and holds still on tool pages so nothing moves beside the work.
- Text over silk needs the silk masked or faded until the text passes contrast.
- It stops when off screen, draws fewer pixels on slow graphics cards, and becomes a plain gradient without WebGL.
- Lists of many results use a still gradient in place of WebGL.

## Icons

- Tool and category icons are lucide line icons in one muted color per category (`--cat-*` in `styles/tokens.css`). Which tool gets which icon is in `lib/icons.ts`.
- They sit directly on the surface, with no tile or badge behind them. No gradients, no second color and no hover movement.
- A tool without its own icon uses its category's icon, so a new tool needs no artwork.
- Actions such as copy and close use lucide line icons in the text color.
- One switch turns the category colors off, leaving the icons in the text color.

## Typography

- Hanken Grotesk for the interface; monospace only for code, data and shortcuts. Geist, Manrope, Roboto, Instrument Sans, Space Grotesk, Rubik, Fira Code and the system font are user choices. The app serves all fonts itself.
- Headlines have two tones: a short statement in `text`, then the detail in `muted`.
- Sizes are in rem, so the user's text size setting, 80% to 150%, scales everything. The code font is a choice of its own.
- Sentence case. No tracked capitals and no small label above a heading.
- Tabular numerals wherever numbers are compared or change.

## Layout

- On phones the workspace layout has a bottom bar of four tabs (80px and the gesture strip, labels 12px) and a top bar of the logo, search and settings; light and dark, Power and the apps list are in Settings and Home. The Tools page opens on the categories, one row each.
- Navigation is a 68px bar at the top: logo, Tools, Guides, Pipelines, search, theme and Settings. The Tools menu has the categories on the left and one category's tools on the right; on phones it is a full-screen list. 
- Every page ends with the footer. Where there is a sidebar (1024px and up) it is one quiet line: logo, the privacy note and the site pages. Narrower screens get the categories and the other pages too.
- Every drop-down list is `components/Select.tsx` (or `Suggest` where text may also be typed), never the browser's own select. It is a sheet from the bottom on phones.
- Content is up to 1240px wide. Tool pages use the full width.
- The home page is a grid of parts that the user arranges: move, resize in twelfths of the width, remove, and give any tool its own panel. The layout below is the default, and a reset always brings it back. Phones show the same order in one column.
- Home is lean: headline, the bench and the twelve categories as large cards, three to a row and two on narrow screens. Popular tools, the reasons to use the site and the guides are parts the user can add from Arrange. Don't add to the default page.
- Settings is a page with a list of its sections beside it. Guides, About and Privacy are single readable columns. Facts they state, such as the contact address, are in `lib/site.ts`.
- History, Pipelines and Custom tools open with a breadcrumb and a small title. History is grouped by day.
- The bench holds the pinned tools as tabs, and each one works in place. Anything pasted or dropped on the page opens in the tool that fits.
- Category pages and All tools list the categories beside the tools, with a filter. Each tool is a row with its icon, name, description and pin. A long category (`jobGroups`) has headings.
- Every tool page has a breadcrumb, a compact title with Pin and Share settings, then input, output, options and the action bar in the same places, then how to use it, questions and related tools. The options panel sits right, left or top, as the user prefers, and folds into one line when the page is narrow. Custom screens are as tall as what they hold, up to the height of the working area; editors marked `fill` take all of it. A file screen with nothing open shows a large dashed drop zone.
- Density: compact 30px, default 36px, comfortable 42px control height.
- Under 760px panes stack and the action bar sticks to the bottom.
- Works at 320px wide and at 200% zoom.

### Site layouts

Four arrangements of the shell, chosen under Settings > Layout (`layout` in `lib/prefs.ts`, `data-layout` on `<html>`). Each brings a look made for it; the look can be changed afterwards. All parts are in the page and `styles/layouts.css` shows the ones the layout needs, so nothing flashes.

- Classic (default): the sidebar, the top menu and the arrangeable home page described above.
- Spotlight: no sidebar. The home page is a headline, one large search box with live results, and a card for each category. Footer of one line.
- Suite: categories as apps on an 88px rail (four tabs at the bottom on phones). The home page starts a document, spreadsheet, diagram, whiteboard, LaTeX or Markdown file, takes any file and lists the tools for it, and shows the apps.
- Console: a title bar whose tabs are the open and recent tools, an explorer tree of categories, a status bar, and a home page with a prompt, recent tools and shortcuts.

Category and tool pages are the same in every layout. Lists still show categories, never every tool at once; the explorer lists at most 40 tools of the open category and links to the rest.

### Simple and power modes

Simple is the default and shows what most people need. Power mode (`power` in `lib/prefs.ts`, `data-power` on `<html>`) adds the fine look settings, the home page and tool page settings, presets, shared settings links, pipelines, custom tools, arranging the home page and copying settings as JSON. Mark anything only power users need with the class `power-only` (and its Simple-mode hint with `simple-only`); `styles/power.css` hides it before the first paint. It is switched with the lightning button in the top bar, under Settings > Mode, or from Ctrl+K. Whoever had changed the home page or sidebar before modes existed starts in power mode.

## Elevation and depth

Working panels and windows with results float on one soft, wide shadow (`--raise`); menus and dialogs use `--float`. Everything else is flat and divided by 1px lines. No glow.

Surfaces are a setting. Solid is the default. Glass (`styles/glass.css`) makes panels see-through over a fixed, soft wash of color, frosts cards, and keeps menus and dialogs nearly solid so their text stays readable. It turns solid when the system asks for less transparency.

## Shapes

On phones (`styles/phone.css`) the bottom bar's active pill and the New button follow Material 3 shapes: a 64 by 32px pill and a 16px corner. Nothing else rounds.

Corners are very small: 2px on controls, 4px on panels. Use `var(--radius)` and `var(--radius-panel)`, never a fixed number. When the user changes corners, both follow, and 0 is square. No pills, apart from switches.

## Scrollbars

One style everywhere (`styles/base.css`): a slim thumb in `line-strong` on a clear track, accent on hover. Don't restyle them per component; hide one only where the content scrolls by another control, such as tab strips.

## Components

- Reuse what is in `components/controls.tsx` before adding anything.
- Every tool covers these states: empty, ready, first-use download, running, done, partial, error and unsupported.
- An empty text tool on the bench shows an example that is clearly marked as one and cannot be copied.
- Errors say what failed and how to fix it. Input is never cleared by an error.
- Focus is a 2px accent outline with a 2px offset, shown at once.
- Touch targets are 44px; pointer targets are at least 24px.

## Motion

- 160ms for hover and press, 320ms for panels, 800ms for a result fading in. All ease out.
- Motion shows something: which tool is chosen, where a panel came from, that a color changed.
- Animate opacity and transform. Every animation can be interrupted.
- Nothing waits for an animation, and content is never hidden until one runs.
- Reduced motion, and the switch in Customize, stop the silk and all movement.
- `styles/motion.css`: a page rises 10px into place as it opens (420ms), cards follow 28ms apart, cards lift 2px under a mouse and press to 97.5%, light and dark trade places in a circle growing from the button. Switching layouts has no view transition, because snapshotting a whole frosted page is slow on phones. Entrances fill backwards only, so nothing keeps a transform that would trap fixed children.

## Do's and don'ts

- Do let the tool lead: working defaults, focused input, visible result.
- Do use a real result where a picture is wanted.
- Don't add illustrated scenes, mascots, invented numbers or marketing copy.
- Don't use a sidebar with a grid of cards, generic purple gradients or nested cards.
- Don't add a second moving element beside the silk.
- Don't add tool stamps or comments from design skills to app source.

## Which skill does what

1. New screen or layout: frontend-design, or Hallmark when named. Hallmark uses its app-screen mode here and deals no theme.
2. Forms, tables and tool panels: no-slop-ui.
3. Review and polish: Impeccable.
4. Motion, last: Emil Kowalski's skills.

## Components

Buttons, inputs, switches, checkboxes, sliders, choice groups and dialogs are shadcn/ui components (`src/visual/components/ui`). Their look comes from the tokens above, through the classes in `src/visual/styles`, so a change of theme, corner size or Glass applies to all of them.

- Phone search is a full-width sheet pinned to the top, so the keyboard never covers it. It has scope chips (All, Tools, Pages and settings) and a Close button, and Back closes it first. Hiding categories or tools (Settings) only tidies the lists you browse; search still finds everything and Settings brings it back.

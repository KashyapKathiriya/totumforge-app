# Workspace and Google Workspace: what matches, what does not

Google's side was checked in part against its help pages in December 2026: [sort and filter](https://support.google.com/docs/answer/3540681), [objects in Slides](https://support.google.com/docs/answer/1696521), [the Docs overview](https://support.google.com/a/users/answer/9299931) and [the Drive trash](https://support.google.com/drive/answer/2375102). The rest is from general knowledge of the products. "Yes" means it works today in this app.

## Needs a server or an account

These are not built, and cannot be while files stay in one browser with no sign-in. Each is a product decision first.

| Feature | Today |
| --- | --- |
| Files follow you to another device | No. Back up and load the file by hand. |
| Live co-editing of spreadsheets and slides | No. Documents and whiteboards have it. |
| Sharing with named people, with roles they keep | No. Documents and whiteboards share by link. |
| Email, calendar, meetings, chat, forms that collect answers | No. |

## Files (Drive)

| Feature | Today |
| --- | --- |
| New, rename, copy, star, recent, trash and restore | Yes (documents and whiteboards: fewer actions) |
| Search by name and by content | Yes |
| Folders | One level. No folders inside folders. |
| Sort by name or time | Yes |
| Trash empties itself | No. Google deletes after 30 days; here files stay until you empty it. |
| Version history | Sheets, slides, diagrams and plans. Not documents or whiteboards. |
| Two tabs on one file, and a tab that closes mid-save | Changes are kept before the page closes. If another tab saved the same file first, this tab's work becomes a "Copy of" file, and a file is never saved as another kind of editor. Not live co-editing: that is the collaboration tool. |
| Back up and restore everything | Yes, documents and whiteboards included, with an optional passphrase. By hand, to one file. |
| Upload any file and preview it | No. Import opens Excel, CSV, PowerPoint, Word, Markdown, HTML and text files as workspace files. |
| Grid view with thumbnails, multi-select | A grid view with an icon for each file. No thumbnails or multi-select. |

## Docs

| Feature | Today |
| --- | --- |
| Headings, lists, checklists, tables, pictures, links, colors, alignment | Yes |
| Font and size | Yes, six fonts |
| Find and replace | Yes |
| Open and save Word, Markdown, HTML; print to PDF | Yes |
| Word count | Yes |
| Live co-editing | Yes |
| Comments and replies, resolve and reopen | Yes. Not carried into Word files. |
| Suggested edits, mentions | No |
| Outline, headers, footers, page numbers, page setup | No |
| Line spacing, indents, bookmarks, table of contents, charts, drawings | No |
| Spelling | The browser's own |

## Sheets

| Feature | Today |
| --- | --- |
| Formulas, several sheets, number formats | Yes |
| Conditional formatting, frozen rows and columns, named ranges | Yes, from the IronCalc grid |
| Open .xlsx, .csv, .tsv; save .xlsx, .csv | Yes |
| Charts | Bar, line, area and scatter, drawn under the grid. Not carried into .xlsx. |
| Sort and filter | By one column at a time |
| Several sort columns, filter by condition or color, saved filter views | No |
| Data validation, pivot tables | No |

## Slides

| Feature | Today |
| --- | --- |
| Layouts, themes, pictures, speaker notes, show full screen | Yes |
| Open .pptx, save .pptx and PDF | Yes. Notes are not written to .pptx. |
| Text boxes, rectangles and ovals placed freely | Yes. Opening a .pptx does not keep their places. |
| Lines, diagrams, rotate, layer order, align and group, snapping guides | No |
| Moving the layout's own boxes, charts, tables | No |
| Transitions and animation | No |

## LaTeX (compared with Overleaf)

| Feature | Today |
| --- | --- |
| Edit with a preview beside it, problems with line numbers | Yes |
| Article basics: sections, math, references, citations (thebibliography), lists, tables, theorems, own commands | Yes, in the built-in preview |
| Full TeX engine, packages, custom classes, exact page layout | No. The preview is not TeX. |
| BibTeX, several files, pictures | No |
| PDF | Through the browser's print window |

## Next, by how often people would miss them

1. Folders, trash and version history for documents and whiteboards.
2. Speaker notes in .pptx, and an outline for Docs.

## API client (not part of Google Workspace)

HTTP requests (methods, query parameters, headers, bearer, basic and API key authorisation, JSON, text and form bodies), environments with `{{variables}}`, folders, history, a response viewer, WebSocket messages, cURL import and copy, and Postman 2.1 collections and environments. It runs in the browser, so servers must allow web pages (CORS), some headers cannot be set, and files cannot be uploaded in a body. Scripts and tests are not run.

# How cvac works

```
cv.yaml ─┐
         ├─ spec ──► render ──► HTML ──► Chromium ──► PDF
design ──┘  check     draw       website
```

| Folder       | Job                                                                                      | May use files or network |
| ------------ | ---------------------------------------------------------------------------------------- | ------------------------ |
| `src/spec`   | Reads and checks the YAML, and imports JSON Resume. The only place that knows the format | no                       |
| `src/design` | Puts a page's CSS together                                                               | no                       |
| `src/render` | Turns checked data into HTML                                                             | no                       |
| `src/node`   | Files, fonts, icons, GitHub, PDF, the preview server                                     | yes                      |
| `src/editor` | The browser editor, and its routes in the preview server                                 | yes                      |
| `blocks`     | The CSS of each header, timeline, photo shape and style                                  |                          |
| `themes`     | Ready-made designs: which blocks go together                                             |                          |

A test enforces the "no" column, in every subfolder, so the same core can run in a browser.

## The preview server

`cvac dev` is a plain `node:http` server in `src/node/server.ts`. It answers only the routes it knows, so nothing else in the CV folder can be read through it. It checks the Host header, so other websites can't reach it through DNS rebinding, and with `--host` it needs a key in a cookie. A folder watcher sends a server-sent event to `/events` when a file changes: pages reload, and the editor reloads its data.

The editor saves the whole CV on every change. Each save carries the version of the files it started from, a hash of both, and the server refuses it with 409 if the files changed since. So an editor that is out of date never overwrites what someone wrote in another program: it reloads instead. Files are written to a temporary file first and then renamed, so they are never half-written.

## PDFs

`Printer` in `src/node/pdf.ts` keeps one Chromium open and prints one PDF at a time. With `page.fit`, a binary search finds the least tightening that fits, since tightening only ever removes pages.

## CSS

Everything is in cascade layers, so order decides and selectors never fight: `base`, `style`, `blocks`, `fit`, `user`.
A style sets tokens such as `--strong` and `--accent`. Blocks only read tokens, and override them where text sits on color. That's what makes every combination readable.
Lengths in `--u` are millimeters of an A4 page, scaled up on screens. One set of rules draws both.

In print, content that can break across pages uses block layout. Chromium overlaps nested grids there.

## Adding things

- **A theme:** add `themes/<name>.json`, `samples/<name>/`, and the name in `src/spec/design.ts`. Then `npm run build && npm run previews` draws its picture for the README, and the README table needs a cell for it.
- **A block:** add `blocks/<kind>/<name>.css` and the name in `src/spec/design.ts`.
- **An element:** add it in `src/render/elements.tsx` and `src/spec/design.ts`, with its CSS in `styles/elements.css`.
- **A drawing:** add it in `src/render/art`, as a pure function from a CV to SVG, and a header block with the same name.
- **A field:** change `src/spec`, run `npm run schema`, and update `SPEC.md`.
- **A language:** add it to `langs` in `src/spec/cv.ts` and its words in `src/render/i18n.ts`. TypeScript tells you what is missing.

`npm run verify` runs everything CI does. Its browser checks cover every combination of header and timeline, and they are skipped when Chromium is missing: run `npx playwright-core install chromium`, or set `CVAC_CHROMIUM`.

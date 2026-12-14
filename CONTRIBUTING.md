# Contributing

## Setup

Node 22.18 or later.

```sh
npm ci
npm run build
npx playwright-core install chromium

node dist/cli.js dev example --open    # the preview, editor and gallery on http://localhost:4321
```

`npm run verify` runs everything CI does: lint, types, build and tests. The browser tests print real PDFs, look for overlapping text in every combination of header and timeline, check that each PDF reads in order, and drive the editor. Without Chromium they are skipped, and the test run says so at the start: install it, or point `CVAC_CHROMIUM` at a Chromium you already have. In CI, set by `CI=1`, a missing Chromium fails the run instead.

CI runs on the oldest supported Node (22.18), the current LTS and the newest, and builds and tests the Docker image.

## A new design

1. Draw its parts as blocks in `blocks/`, or reuse existing ones. A header that draws a picture from the CV goes in `src/render/art`, as a pure function from the CV to SVG.
2. Add `themes/<name>.json`, which names the blocks, and a sample CV in `samples/<name>/`.
3. Add the name in `src/spec/design.ts`, then run `npm run schema`.
4. Run `npm run build && npm run previews` for its README picture, and add a cell for it to the table in `README.md`.

The tests check every design on its own sample: it must print on one page, without overlapping text, read in order, and pass the accessibility checks. Widely spaced capitals can reach the PDF as single letters: [tools/README.md](tools/README.md) explains how to avoid that.

## A new language

Add it to `langs` in `src/spec/cv.ts` and its words in `src/render/i18n.ts`, and its name in the editor's list in `src/editor/design.tsx`. Then `npm run schema`. Dates as text come from the browser's own month names, so they need nothing more.

[ARCHITECTURE.md](ARCHITECTURE.md) explains where everything else goes.

## Releasing

1. Move the notes under "Unreleased" in `CHANGELOG.md` to a heading with the new version.
2. `npm version <patch|minor|major>`, which updates `package.json` and makes a tag such as `v0.2.0`.
3. Push the commit and the tag. The release workflow runs every check, publishes to npm with provenance and makes a GitHub release from the changelog. It uses npm's trusted publishing, so the repository must be set up as a trusted publisher of cvac on npmjs.com once.

## Rules

- Everything in the repo is in English. A CV can be in English or German.
- A change to the format in `src/spec` comes with `npm run schema` and an update to `SPEC.md`. Files that follow `cvac: 1` must keep working.
- Sample people and companies are invented. Portraits must be free to use, see `samples/PORTRAITS.md`.
- Everyone follows the [code of conduct](CODE_OF_CONDUCT.md). Security problems go through [SECURITY.md](SECURITY.md), not public issues.

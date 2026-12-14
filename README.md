<p align="center"><img src="docs/hero.jpg" alt="A CV written in YAML, next to three designs made from it"></p>

<h1 align="center">cvac</h1>

<p align="center"><b>CV as Code.</b> Write your CV once in YAML. Get a website and a print-ready PDF in any of sixteen designs.</p>

<p align="center">
<a href="https://github.com/eliasehmann/cvac/actions/workflows/ci.yml"><img src="https://github.com/eliasehmann/cvac/actions/workflows/ci.yml/badge.svg" alt="CI"></a>
<a href="https://www.npmjs.com/package/cvac"><img src="https://img.shields.io/npm/v/cvac" alt="npm"></a>
<a href="LICENSE"><img src="https://img.shields.io/badge/license-MIT-blue" alt="MIT license"></a>
</p>

<p align="center"><a href="https://eliasehmann.github.io/cvac/"><b>See every design in the live gallery</b></a></p>

## Start

```sh
npx cvac init my-cv    # a CV to start from
npx cvac dev my-cv     # live preview, editor and all designs
```

Already have a [JSON Resume](https://jsonresume.org)? Start from it with `npx cvac init my-cv --from resume.json`. cvac says what it couldn't take over exactly.

Edit `my-cv/cv.yaml`, save, and the preview reloads. Or edit in the browser: the editor writes the same YAML, keeps your comments, and never overwrites changes you make in another program at the same time.

<p align="center"><img src="docs/editor.jpg" alt="The cvac editor: a form for the CV on the left, the live page on the right"></p>

When it looks right:

```sh
npx cvac pdf my-cv     # my-cv/out/cv.pdf
npx cvac build my-cv   # my-cv/out/site/index.html, one file to put on any web host
```

Needs Node 22.18 or later. PDFs need Chromium, once: `npx cvac setup`.

## Designs

Each design comes in four colors and works on phones. The starter CV sets `page: { fit: 1 }`, so cvac tightens the spacing until your PDF fits one A4 page. The first six are quiet and typographic, each with one idea of its own. The others are bolder, and five of them draw a picture from your own data, so no two CVs look the same.

<table>
<tr><td width="33%" valign="top"><img src="docs/designs/slate.jpg" alt="The slate design"><br><b>slate</b>: calm sidebar, hairlines and progress bars.<br><sub>Any profession</sub></td><td width="33%" valign="top"><img src="docs/designs/ledger.jpg" alt="The ledger design"><br><b>ledger</b>: every entry starts like a line in a table of contents.<br><sub>Software and data</sub></td><td width="33%" valign="top"><img src="docs/designs/grid.jpg" alt="The grid design"><br><b>grid</b>: a Swiss grid with numbered sections.<br><sub>Design and product</sub></td></tr>
<tr><td width="33%" valign="top"><img src="docs/designs/folio.jpg" alt="The folio design"><br><b>folio</b>: a centered book page in serif type.<br><sub>Law, writing and research</sub></td><td width="33%" valign="top"><img src="docs/designs/spine.jpg" alt="The spine design"><br><b>spine</b>: your name runs up the edge like a book's spine.<br><sub>Creative work</sub></td><td width="33%" valign="top"><img src="docs/designs/tab.jpg" alt="The tab design"><br><b>tab</b>: headings on colored tabs, like a binder.<br><sub>Students and first jobs</sub></td></tr>
<tr><td width="33%" valign="top"><img src="docs/designs/branch.jpg" alt="The branch design"><br><b>branch</b>: your career as a Git graph.<br><sub>Software</sub></td><td width="33%" valign="top"><img src="docs/designs/midnight.jpg" alt="The midnight design"><br><b>midnight</b>: dark page, glowing accents, skill gauges.<br><sub>Cloud and DevOps</sub></td><td width="33%" valign="top"><img src="docs/designs/aperture.jpg" alt="The aperture design"><br><b>aperture</b>: duotone portrait and ultra-thin type.<br><sub>Design</sub></td></tr>
<tr><td width="33%" valign="top"><img src="docs/designs/plan.jpg" alt="The plan design"><br><b>plan</b>: a technical drawing with a to-scale timeline.<br><sub>Architecture and engineering</sub></td><td width="33%" valign="top"><img src="docs/designs/arc.jpg" alt="The arc design"><br><b>arc</b>: gradient circle with contacts on its curve.<br><sub>Product and marketing</sub></td><td width="33%" valign="top"><img src="docs/designs/cosmos.jpg" alt="The cosmos design"><br><b>cosmos</b>: your skills orbit you like planets.<br><sub>Data and AI</sub></td></tr>
<tr><td width="33%" valign="top"><img src="docs/designs/circuit.jpg" alt="The circuit design"><br><b>circuit</b>: you are the chip, wired to your skills.<br><sub>Embedded and security</sub></td><td width="33%" valign="top"><img src="docs/designs/skyline.jpg" alt="The skyline design"><br><b>skyline</b>: your skills build a city.<br><sub>Backend and mobile</sub></td><td width="33%" valign="top"><img src="docs/designs/dial.jpg" alt="The dial design"><br><b>dial</b>: your career as a watch face.<br><sub>IT management and consulting</sub></td></tr>
<tr><td width="33%" valign="top"><img src="docs/designs/contour.jpg" alt="The contour design"><br><b>contour</b>: a landscape grown from your name.<br><sub>Geodata and research</sub></td></tr>
</table>

Every design is a mix of building blocks: a header, a timeline, a photo shape and a style. Swap any block in `design.yaml`, or mix your own in the editor. `cvac gallery` shows every design with your own CV.

## Write

```yaml
# cv.yaml: what you did
cvac: 1
person:
  name: Ada Example
  headline: Software Engineer
sections:
  - type: experience
    items:
      - { title: Engineer, org: Example Ltd, start: 2022-05, end: present }
  - type: skills
    items:
      - { name: Go, level: 9 }
```

```yaml
# design.yaml: how it looks
cvac: 1
theme: midnight
timeline: graph
show: { skills: orbit }
```

Mistakes are caught before they reach a recruiter:

```
cv.yaml:6:11  sections.0.items.0.titel
  unknown field "titel", did you mean "title"?

  6 |       - { titel: Engineer, start: 2022 }
                ^
```

## What you get

- **One source, two outputs.** The website and the PDF come from the same page, so they never drift apart.
- **Private fields.** Mark your phone, address or birthday as private: they go in the PDF and never on the website.
- **A strict format.** Unknown fields, typos and impossible dates are errors with a line number and a fix. [SPEC.md](SPEC.md) describes every field, and the [JSON Schemas](schema) give you completion in VS Code and other editors.
- **Real text in the PDF.** Searchable, selectable and tagged for screen readers. Tests check that every design's PDF reads in order, column by column, with headings as whole words: what applicant tracking systems need. Pictures drawn from your data are decoration, and everything in them is in the text too.
- **Links that work.** GitHub, LinkedIn and 17 other profiles become icons with links. GitHub repositories show their stars, cached for an hour and kept between runs. Set `GITHUB_TOKEN` if you build often, or use `--offline` to never ask GitHub.
- **English, German, French and Spanish** headings, and dates as `05/2022` or `May 2022`.

## Why cvac

There are good tools for this already. Pick cvac if you want your CV as plain files you own, and a design that stands out.

- **[JSON Resume](https://jsonresume.org)** is a widely used JSON format with many community themes. cvac's format is stricter: typos and impossible dates are errors with a line number, not silently ignored. And it keeps content and design in separate files. `cvac init --from resume.json` brings a JSON Resume over.
- **[RenderCV](https://github.com/rendercv/rendercv)** turns YAML into a PDF typeset with Typst, in Python. It's a fine choice for a classic, text-first CV. cvac makes a website from the same file, and its designs are bolder.
- **[Reactive Resume](https://github.com/AmruthPillai/Reactive-Resume)** is a full web app with a drag-and-drop builder, which you use online or host yourself. cvac's editor is a local page on top of your YAML files, so the files stay the source and fit in a Git repository.

## The preview server

`cvac dev` shows only its own pages: never `cv.yaml` itself or other files in the folder. Only `localhost` can reach it. With `--host`, other computers can too, but every address needs a secret key that cvac prints when it starts. Share those addresses with no one: they can read and change your whole CV. See [SECURITY.md](SECURITY.md).

## Docker

```sh
docker compose up -d
docker compose logs cvac
```

The logs show the addresses to open, each with its key: the gallery for all designs, and the editor. It uses the CV in `example/`. To use your own folder, set `CV_DIR`. To make a PDF without a server: `docker compose run --rm cvac pdf /cv`.

## Contributing

[CONTRIBUTING.md](CONTRIBUTING.md) explains how to set up the code and add a design or a language. [ARCHITECTURE.md](ARCHITECTURE.md) explains how it fits together. [CHANGELOG.md](CHANGELOG.md) lists what changed in each version.

## License

[MIT](LICENSE). Fonts are under the SIL Open Font License. The sample portraits are CC0 drawings, see [samples/PORTRAITS.md](samples/PORTRAITS.md).

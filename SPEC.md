# The cvac format, version 1

A CV is a folder with two YAML files:

| File          | Holds                                           | Required |
| ------------- | ----------------------------------------------- | -------- |
| `cv.yaml`     | What you did. It never says how anything looks. | yes      |
| `design.yaml` | How it looks. It never says what you did.       | no       |

So you can redesign a CV without touching its content, and edit the content without breaking the design.

Both files start with `cvac: 1`, the version of this format. Files that follow version 1 keep working: a change that would break them gets a new version number.

## Rules

1. **Strict.** An unknown field, a misspelled name or an impossible date is an error. Nothing is ignored silently.
2. **Exact.** Errors name the file, line and column, and suggest a fix. All problems are listed at once.
3. **Lossless.** Text is kept as written. `phone: 0157` keeps its zero and `1.10` stays `1.10`, with or without quotes.
4. **Ordered.** Sections and entries appear in the order they are written.
5. **Safe.** Text is never treated as HTML. Links must be `https`, `http`, `mailto` or `tel`. Files must be in the same folder.
6. **Repeatable.** The same files give the same page, with two exceptions that depend on when you build. `present` depends on the date: `SOURCE_DATE_EPOCH` fixes it. Repositories given as `github` show the stars, forks and description GitHub has now: `--offline` uses only what earlier runs loaded, and values written in `cv.yaml` always win.

JSON Schemas for editors are in [`schema/`](schema).

## cv.yaml

```yaml
cvac: 1
lang: en # en, de, fr or es, for headings and dates
person:
  name: Ada Example
  headline: Software Engineer
  email: ada@example.com
  phone: 0157 000000
  profiles: { github: octocat }
  private: [phone] # in the PDF, never on the website
sections:
  - type: experience
    items:
      - title: Engineer
        org: Example Ltd
        start: 2022-05
        end: present
        highlights:
          - Cut costs by **40 %**.
```

### Values

| Kind      | Form                                                                              |
| --------- | --------------------------------------------------------------------------------- |
| text      | Any text or number, not empty                                                     |
| rich text | Text with `**bold**`, `*italic*`, `` `code` `` and `[links](https://example.com)` |
| date      | `2022`, `2022-05`, or `present` where something can still be going on             |
| url       | Starts with `https://`, `http://`, `mailto:` or `tel:`                            |
| icon      | A name from [lucide.dev/icons](https://lucide.dev/icons)                          |
| id        | Lowercase letters, digits and hyphens                                             |

### person

| Field                                  | Value                                                                                                                                                                                                                                 |
| -------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `name`                                 | text, required                                                                                                                                                                                                                        |
| `headline`, `born`, `address`, `phone` | text. `born` and `address` may have several lines                                                                                                                                                                                     |
| `email`                                | an email address                                                                                                                                                                                                                      |
| `photo`                                | a JPG, PNG, WebP or SVG file in the folder                                                                                                                                                                                            |
| `links`                                | list of `{ label, url, icon? }`                                                                                                                                                                                                       |
| `profiles`                             | `{ network: user-name }`. A full address works too. Networks: github, gitlab, codeberg, linkedin, xing, bluesky, x, mastodon, stackoverflow, devdotto, medium, dribbble, behance, instagram, youtube, npm, kaggle, huggingface, orcid |
| `qr`                                   | a url drawn as a QR code                                                                                                                                                                                                              |
| `signature`                            | `true`, or `{ text?, place? }`                                                                                                                                                                                                        |
| `private`                              | any of photo, born, address, email, phone, signature                                                                                                                                                                                  |

`private` keeps a field off the website. It does not hide it in `cv.yaml` itself, so don't put that file in a public repository.

### sections

Every section has a `type`, and may have:

| Field   | Meaning                                                                    |
| ------- | -------------------------------------------------------------------------- |
| `id`    | A name for `design.yaml` to refer to. Defaults to the type. Must be unique |
| `title` | The heading. Defaults to the type, in the CV's language                    |
| `icon`  | Replaces the default icon                                                  |

| Type                                              | Content                                                                                                                                                                               |
| ------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `experience`, `education`, `projects`, `timeline` | `items`: `title`, `org?`, `location?`, `url?`, `start?`, `end?`, `summary?`, `highlights?`, `tags?`. Use `periods: [{ start, end? }]` instead of start and end for more than one stay |
| `skills`                                          | `items`: `name`, `level?`, `icon?`. `max` is the highest level, 10 unless set                                                                                                         |
| `languages`                                       | `items`: `name`, `level`. Level is A1, A2, B1, B2, C1, C2, native, or 0 to 10                                                                                                         |
| `certificates`                                    | `items`: `title`, `org?`, `date?`, `url?`, `icon?`                                                                                                                                    |
| `interests`, `list`                               | `items`: `name`, `icon?`                                                                                                                                                              |
| `repositories`                                    | `items`: `github` (owner/repository, details come from GitHub), or `name` with `summary?`, `url?`, `language?`, `stars?`, `forks?`. Your own values win                               |
| `stats`                                           | `items`: `value`, `label`                                                                                                                                                             |
| `shares`                                          | `items`: `name`, `share`                                                                                                                                                              |
| `sliders`                                         | `items`: `left`, `right`, `value` from 0 to 10                                                                                                                                        |
| `profile`                                         | `text`                                                                                                                                                                                |
| `quote`                                           | `text`, `by?`                                                                                                                                                                         |

## design.yaml

```yaml
cvac: 1
theme: midnight
timeline: graph
color: "#4fe3cf"
side: [skills, languages]
show: { skills: orbit }
page: { fit: 1 }
```

| Field      | Value                                                                                                                                            |
| ---------- | ------------------------------------------------------------------------------------------------------------------------------------------------ |
| `theme`    | The design to start from: slate, ledger, grid, folio, spine, tab, branch, midnight, aperture, plan, arc, cosmos, circuit, skyline, dial, contour |
| `header`   | side, top, center, grid, band, glow, portrait, circle, sheet, or one that draws from your CV: spine, cosmos, circuit, skyline, dial, contour     |
| `timeline` | divider, dots, right, years, graph, ruler, trace, leader                                                                                         |
| `photo`    | circle, rounded, square, heptagon. The portrait, circle and sheet headers, and those that draw from your CV except spine, have their own         |
| `style`    | classic, code, night, thin, draft, soft, lunar, board, fine, air, index, swiss, book, gallery, binder                                            |
| `color`    | `"#rrggbb"`. Text keeps enough contrast whatever you pick                                                                                        |
| `dates`    | numeric (05/2022, the default) or text (May 2022, in the CV's language)                                                                          |
| `mode`     | auto, light or dark, for the classic style on screens                                                                                            |
| `side`     | ids of the sections in the side column, in order. Without it: skills, languages, interests, shares and sliders                                   |
| `show`     | `{ id: element }`, how to draw a section                                                                                                         |
| `page`     | `size`: A4 or Letter. `fit`: tighten the PDF until it fits on this many pages                                                                    |
| `css`      | a CSS file in the folder, applied last                                                                                                           |

| Section type   | Can be shown as (first is the default)                        |
| -------------- | ------------------------------------------------------------- |
| `skills`       | bars, segments, dots, rings, radar, orbit, logos, cloud, tags |
| `languages`    | bars, scale, segments, dots, rings, tags                      |
| `certificates` | entries (rows in the side column), rows                       |
| `interests`    | icons, tags, rows                                             |
| `list`         | tags, icons, rows, logos                                      |
| `shares`       | donut, bars                                                   |

A theme may prefer another element. `show` always wins.

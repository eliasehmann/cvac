# Security

cvac handles personal data and runs a local server that can change files, so security problems matter here.

## Reporting

Report a problem privately through [GitHub's private vulnerability reporting](https://github.com/eliasehmann/cvac/security/advisories/new), not in a public issue. You'll get an answer within a week. Once it's fixed, the advisory is published with credit to you, unless you'd rather not.

Only the latest release gets fixes.

## What cvac promises

- **Private fields stay private.** Fields listed in `person.private` are in the PDF and never in the website, the gallery or anything `cvac build` writes.
- **The website runs nothing.** Pages that `cvac build` and `cvac gallery` write contain no scripts and load nothing from elsewhere, and their Content Security Policy makes browsers enforce that. Text from `cv.yaml` is never treated as HTML.
- **Files stay in the folder.** `photo` and `css` must be files in the CV's folder.
- **`cvac dev` is for you alone.** It serves only its own pages, never other files from the folder. It answers only to `localhost` and IP addresses, so other websites can't reach it through DNS rebinding. Only the editor page can change files. With `--host`, every page needs a secret key that cvac prints when it starts.

A way around any of these is a security problem. So is a crash or a hang from a damaged `cv.yaml`.

## What it doesn't promise

- `cv.yaml` itself holds your private fields. Don't put it in a public repository.
- A `css` file you add runs as written, and a theme of your own can show anything.
- Anyone who has the address `cvac dev --host` prints can read and change your CV.

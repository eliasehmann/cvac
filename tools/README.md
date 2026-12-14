# Tools

## space-font.py

CSS `letter-spacing` above about 0.05em makes PDF readers, and applicant tracking systems, see `J O N A S` or `EXPERIEN CE` instead of whole words. Where exactly it starts depends on the Chromium version and the font, and the browser tests check every design with the Chromium that `npx cvac setup` installs. Designs that want widely tracked capitals use a copy of their font with the space built into every letter instead.

The slate style's fonts in `blocks/style/fonts/` are Figtree from `@fontsource-variable/figtree`, widened like this. It needs [uv](https://docs.astral.sh/uv/):

```sh
F=node_modules/@fontsource-variable/figtree/files
T=blocks/style/fonts
run() { uv run --with 'fonttools[woff]' tools/space-font.py "$@"; }
run $F/figtree-latin-wght-normal.woff2     $T/name-latin.woff2     0.42 "Slate Name"
run $F/figtree-latin-ext-wght-normal.woff2 $T/name-latin-ext.woff2 0.42 "Slate Name"
run $F/figtree-latin-wght-normal.woff2     $T/caps-latin.woff2     0.2  "Slate Caps"
run $F/figtree-latin-ext-wght-normal.woff2 $T/caps-latin-ext.woff2 0.2  "Slate Caps"
```

The SIL Open Font License lets you change a font, as long as the changed font gets a name of its own and keeps the license: that's why they are called Slate Name and Slate Caps, and why `OFL.txt` sits next to them.

The browser tests check that every design's headings reach the PDF as words. If a new design trips that check, use a font made this way, or real capitals instead of `font-variant-caps: small-caps` in a font without small capitals.

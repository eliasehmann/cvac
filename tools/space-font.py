"""Widen every glyph of a font, so tracked capitals stay readable as words in a PDF.

CSS letter-spacing above roughly 0.08em makes PDF readers see "J O N A S".
Usage: uv run --with 'fonttools[woff]' tools/space-font.py in.woff2 out.woff2 0.42 "Family Name"
"""
import sys
from fontTools.ttLib import TTFont

src, out, em, family = sys.argv[1:]
font = TTFont(src)
extra = round(float(em) * font["head"].unitsPerEm)
font["hmtx"].metrics = {g: (w + extra if w else 0, l) for g, (w, l) in font["hmtx"].metrics.items()}
font["hhea"].advanceWidthMax += extra
for tag in ("GPOS",):  # no kerning needed at this spacing
    if tag in font: del font[tag]
for n in list(font["name"].names):  # modified fonts need their own name under the OFL
    if n.nameID in (1, 16): n.string = family
    elif n.nameID in (4,): n.string = family
    elif n.nameID in (6, 25): n.string = family.replace(" ", "")
font.flavor = "woff2"
font.save(out)

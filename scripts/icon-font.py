"""One-off asset build. Pass the original Simple Icons catalog JSON on stdin.
Requires fonttools and brotli only when replacing the checked-in WOFF2 files."""
import json, sys
from pathlib import Path
from fontTools.fontBuilder import FontBuilder
from fontTools.pens.ttGlyphPen import TTGlyphPen
from fontTools.pens.cu2quPen import Cu2QuPen
from fontTools.pens.transformPen import TransformPen
from fontTools.svgLib.path import parse_path

source = json.load(sys.stdin)
meta = {}
out = Path("src/brands")
out.mkdir(exist_ok=True)
styles = []
units = 960
for start in range(0,len(source),75):
    first = 0xe000 + start
    glyphs = {".notdef": TTGlyphPen(None).glyph()}
    chars = {}
    for code,(slug,(name,color,path,*extra)) in enumerate(list(source.items())[start:start+75],first):
        pen = TTGlyphPen(None)
        curves = Cu2QuPen(pen,1,reverse_direction=True)
        parse_path(path,TransformPen(curves,(40,0,0,-40,0,units)))
        ident = f"uni{code:04X}"
        glyphs[ident] = pen.glyph()
        chars[code] = ident
        meta[slug] = [name,color,chr(code)]
    font = FontBuilder(units,isTTF=True)
    font.setupGlyphOrder(list(glyphs))
    font.setupCharacterMap(chars)
    font.setupGlyf(glyphs)
    font.setupHorizontalMetrics({n:(units,getattr(g,"xMin",0)) for n,g in glyphs.items()})
    font.setupHorizontalHeader(ascent=units,descent=0)
    font.setupNameTable({"familyName":"Subs Brands","styleName":"Regular"})
    font.setupOS2(sTypoAscender=units,sTypoDescender=0,usWinAscent=units,usWinDescent=0)
    font.setupPost(keepGlyphNames=False)
    font.font.flavor = "woff2"
    font.save(out / f"{start}.woff2")
    styles.append(f'@font-face {{font-family:SubsBrands;src:url(./{start}.woff2) format("woff2");unicode-range:U+{first:X}-{max(chars):X};font-display:block}}')
(out/"fonts.css").write_text("\n".join(styles)+"\n")
Path("src/catalog.json").write_text(json.dumps(meta,ensure_ascii=False,separators=(",",":")))

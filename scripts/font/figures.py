#!/usr/bin/env python3
"""
The digits that go with Borot: Montserrat's figures, scaled to sit with the Hebrew letters.

Montserrat is under the SIL Open Font License, so these stay in their own files next to its license
(public/fonts/OFL-Montserrat.txt) and are not merged into Borot. CSS joins the two with unicode-range.

    curl -LO "https://raw.githubusercontent.com/google/fonts/main/ofl/montserrat/Montserrat%5Bwght%5D.ttf"
    python3 scripts/font/figures.py <that file>     # writes public/fonts/numbers-{400,600,800}.woff2
"""
import sys
from pathlib import Path
from fontTools.subset import Options, Subsetter
from fontTools.ttLib import TTFont
from fontTools.ttLib.scaleUpem import scale_upem
from fontTools.varLib.instancer import instantiateVariableFont

OUT = Path(__file__).resolve().parents[2] / 'public' / 'fonts'
SIZE = .925     # figures stand a touch taller than the letters
for name, wght in ((400, 545), (600, 720), (800, 890)):
    f = instantiateVariableFont(TTFont(sys.argv[1]), {'wght': wght})
    o = Options()
    o.layout_features = ['kern', 'tnum', 'lnum']
    o.hinting = False
    s = Subsetter(o)
    s.populate(text='0123456789%')
    s.subset(f)
    scale_upem(f, round(f['head'].unitsPerEm * SIZE))
    f['head'].unitsPerEm = 1000
    f['hhea'].ascent, f['hhea'].descent, f['hhea'].lineGap = 930, -250, 0
    o2 = f['OS/2']
    o2.sTypoAscender, o2.sTypoDescender, o2.sTypoLineGap, o2.usWinAscent, o2.usWinDescent = 930, -250, 0, 930, 250
    for r in f['name'].names:
        if r.nameID in (1, 3, 4, 6, 16):
            r.string = f'BorotNumbers-{name}'
    f.flavor = 'woff2'
    f.save(OUT / f'numbers-{name}.woff2')
    print(name, (OUT / f'numbers-{name}.woff2').stat().st_size, 'bytes')

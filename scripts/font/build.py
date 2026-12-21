#!/usr/bin/env python3
"""
Borot, the typeface of "אל בורות המים".

The Hebrew letters live in letters.json: corner points, corner radii and side bearings, measured from
the reference the app's owner supplied (their mother's typeface, used with her permission). ExtraBold is that drawing.
Regular and SemiBold are thinned from the same outlines, so the family shares one skeleton.
Digits and punctuation are drawn here to the same height and stem. Latin falls back to the system stack.

    pip install fonttools brotli shapely
    python3 scripts/font/build.py          # writes public/fonts/borot-{400,600,800}.woff2
"""
import sys
from pathlib import Path
import json
import math
from shapely.geometry import LineString, Polygon, MultiPolygon, Point, box
from shapely.ops import unary_union
from shapely import affinity
from fontTools.fontBuilder import FontBuilder
from fontTools.pens.cu2quPen import Cu2QuPen
from fontTools.pens.ttGlyphPen import TTGlyphPen
from fontTools.feaLib.builder import addOpenTypeFeaturesFromString

ROOT = Path(__file__).resolve().parents[2]
SRC = json.loads((Path(__file__).parent / 'letters.json').read_text())
H = SRC['height']      # Hebrew letter height
BLACK = 214            # stem of the reference drawing
Q = 14       # segments per quarter circle


def P(*pts):
    return Polygon(pts)


def rr(x0, y0, x1, y1, tl=0, tr=0, br=0, bl=0):
    """Rectangle with its own radius on each corner."""
    s = box(x0, y0, x1, y1)
    for r, cx, cy, sx, sy in ((tl, x0, y1, 1, -1), (tr, x1, y1, -1, -1), (br, x1, y0, -1, 1), (bl, x0, y0, 1, 1)):
        r = min(r, (x1 - x0) / 2, (y1 - y0) / 2)
        if r <= 0:
            continue
        sq = box(min(cx, cx + sx * r), min(cy, cy + sy * r), max(cx, cx + sx * r), max(cy, cy + sy * r))
        s = s.difference(sq).union(sq.intersection(Point(cx + sx * r, cy + sy * r).buffer(r, quad_segs=Q)))
    return s


def line(pts, t, join='mitre'):
    """A stroke of even thickness with flat ends."""
    return LineString(pts).buffer(t / 2, cap_style='flat', join_style=join, mitre_limit=4, quad_segs=Q)


def arc(cx, cy, rx, ry, a0, a1, n=48):
    return [(cx + rx * math.cos(math.radians(a0 + (a1 - a0) * i / n)), cy + ry * math.sin(math.radians(a0 + (a1 - a0) * i / n))) for i in range(n + 1)]


def U(*a):
    return unary_union([x for x in a if x is not None])


def outline(path):
    """Corner points → [('L', p) | ('C', p0, c1, c2, p3)]. A rounded corner carries two tangent lengths and two handle ratios."""
    out = []
    for i, p in enumerate(path):
        x, y = p[:2]
        if len(p) == 2:
            out.append(('L', (x, y)))
            continue
        a, b, k1, k2 = p[2:]
        (px, py), (nx, ny) = path[i - 1][:2], path[(i + 1) % len(path)][:2]
        la, lb = math.hypot(px - x, py - y), math.hypot(nx - x, ny - y)
        a, b = min(a, la), min(b, lb)
        at = lambda qx, qy, l, d: (x + (qx - x) * d / l, y + (qy - y) * d / l)
        out.append(('C', at(px, py, la, a), at(px, py, la, a * (1 - k1)), at(nx, ny, lb, b * (1 - k2)), at(nx, ny, lb, b)))
    return out


def flat(path, n=24):
    pts = []
    for s in outline(path):
        if s[0] == 'L':
            pts.append(s[1])
        else:
            for j in range(n + 1):
                t = j / n
                w = ((1 - t) ** 3, 3 * t * (1 - t) ** 2, 3 * t * t * (1 - t), t ** 3)
                pts.append(tuple(sum(w[m] * s[m + 1][d] for m in range(4)) for d in (0, 1)))
    return Polygon(pts).buffer(0)


JOINT = {'א': (250, 647, 311), 'מ': (0, 268, 370), 'צ': (200, 582, 370), 'ץ': (300, 569, 246)}


def letter(c, face):
    """A reference letter, thinned to the face's weight."""
    L = SRC['letters'][c]
    d, k = face.inset, face.k
    if 'dot' in L:
        cy, r = L['dot']
        r = (r - d * .95) * k
        return Point(r, r - (r * .08 if d == 0 else 8)).buffer(r, quad_segs=24)
    parts = [flat(p) for p in L['paths']]
    if len(parts) > 1 and parts[0].contains(parts[1]):
        parts = [parts[0].difference(parts[1])]
    if d == 0:
        return U(*parts)
    if c in JOINT:      # thinning opens the notch of these letters; keep the arm tied to the body
        x0, x1, y = JOINT[c]
        parts = [p.buffer(-d, join_style='mitre', mitre_limit=8).union(box(x0 + (d if x0 == 0 else 0), y + d, x1 - d, y + d + (202 - 2 * d) * (1.25 if c == 'מ' else .92))).buffer(d, join_style='mitre', mitre_limit=8) for p in parts]
    thin = [affinity.affine_transform(p.buffer(-d, join_style='mitre', mitre_limit=8), (k, 0, 0, k, -d * k, -d * k)) for p in parts]
    if len(thin) > 1:   # he, qof: the loose leg keeps its distance from the bar instead of shrinking away
        x0, y0, x1, y1 = thin[1].bounds
        top = H - face.h - (412 - max(p[1] for p in L['paths'][1])) * (.92 + d / 300)
        thin[1] = box(x0, y0, x1, top)
    return U(*thin)


class Face:
    def __init__(self, inset, side, soft):
        # inset: how much is shaved off every edge of the reference, side: side bearing of the digits
        k = H / (H - 2 * inset)
        self.inset, self.k, self.side, self.soft = inset, k, side, soft
        self.v, self.h = (BLACK - 2 * inset) * k, (202 - 2 * inset) * k

    def ring(self, x0, y0, x1, y1, tl=0, tr=0, br=0, bl=0, v=None, h=None):
        v, h = v or self.v, h or self.h
        i = lambda r: max(0, r - (v + h) / 2 * .82)
        return rr(x0, y0, x1, y1, tl, tr, br, bl).difference(rr(x0 + v, y0 + h, x1 - v, y1 - h, i(tl), i(tr), i(br), i(bl)))

    def glyphs(self):
        v, h = self.v, self.h
        m = self.inset / 58         # heavy digits need a touch less ink than letters to look the same
        v, h = v * (.85 + .1 * m), h * (.80 + .15 * m)
        g = {}
        # ---------- digits, drawn to the Hebrew height ----------
        D = 352 + v * 1.0
        o = 200 + v * .35
        g['0'] = self.ring(0, 0, D + 14, H, o, o, o, o, v=v, h=h)
        w1 = v + 92
        g['1'] = U(box(w1 - v, 0, w1, H), P((w1 - v * .5, H), (w1 - v, H), (0, H - 104), (0, H - 104 - h * 1.04), (w1 - v * .5, H - h * .55)))
        t = (v + h) / 2 * (1.03 - v * .00100)        # round figures use one even stroke
        cx, rx = D / 2, (D - t) / 2
        ell = lambda cy, ry, k=1: Polygon(arc(cx, cy, rx * k, ry, 0, 360, 96)).exterior.buffer(t / 2, quad_segs=Q)
        ry2 = H * .285 - t * .22      # lower bowl
        cy2 = t / 2 + ry2
        yt = H - t / 2
        ry1 = (yt - (cy2 + ry2)) / 2  # upper bowl
        cy1 = yt - ry1
        g['2'] = U(line(arc(cx, yt - H * .235, rx, H * .235, 172, -28) + [(t * .62, t * .62)], t, 'round').intersection(box(0, t * .4, D, H)), box(0, 0, D, h))
        g['3'] = U(line(arc(cx * .96, cy1, rx * .93, ry1, 152, -90) + [(cx * .62, cy1 - ry1)], t, 'round'), line([(cx * .62, cy2 + ry2)] + arc(cx, cy2, rx, ry2, 90, -156), t, 'round'))
        g['4'] = U(box(D - v * 1.24, 0, D - v * .24, H), box(0, H * .19, D + 22, H * .19 + h * .92), P((D - v * 1.24, H), (D - v * .3, H), (v * .98, H * .19 + h * .5), (0, H * .19 + h * .5), (0, H * .19 + h * .92)))
        ry5 = H * .315 - t * .18
        cy5 = t / 2 + ry5
        m5 = cy5 + ry5
        x5 = D * .05
        g['5'] = U(line([(x5, m5)] + arc(cx, cy5, rx, ry5, 90, -156), t, 'round'), box(x5, m5 - t / 2, x5 + t, H), box(x5, H - h, D - 14, H))
        six = U(ell(cy5, ry5), line(arc(cx, cy5, rx, yt - cy5, 180, 52), t, 'round'))
        g['6'] = six
        g['9'] = affinity.rotate(six, 180, origin=(D / 2, H / 2))
        g['7'] = P((0, H), (D - 6, H), (D - 6, H - h), (v * 1.36, 0), (v * .26, 0), (D - 6 - v * 1.16, H - h), (0, H - h))
        g['8'] = U(ell(cy2, ry2), ell(cy1, ry1, .93))

        # ---------- punctuation ----------
        q = v * 1.02
        dot = Point(q / 2, q / 2).buffer(q / 2, quad_segs=Q)
        T_ = lambda s, x=0, y=0: affinity.translate(s, x, y)
        comma = P((q * .22, q), (q * 1.08, q), (q * .52, -q * .62), (-q * .10, -q * .62))
        g[':'] = U(dot, T_(dot, 0, H * .66 - q * .4))
        g[';'] = U(comma, T_(dot, 0, H * .66 - q * .4))
        g['…'] = U(dot, T_(dot, q + 70), T_(dot, 2 * (q + 70)))
        g['!'] = U(dot, P((-q * .04, H), (q * 1.04, H), (q * .88, q + 58), (q * .12, q + 58)))
        g['?'] = U(line(arc(cx * .9, yt - H * .2, rx * .9, H * .2, 172, -62) + [(cx * .86, q + 58 + h * .5), (cx * .86, q + 58)], t, 'round'), T_(dot, cx * .86 - q * .5))
        hy = h * .82
        ym = H * .5
        g['-'] = box(0, ym - hy / 2, 200, ym + hy / 2)
        g['–'] = box(0, ym - hy / 2, 330, ym + hy / 2)
        g['—'] = box(0, ym - hy / 2, 560, ym + hy / 2)
        g['־'] = box(0, H - hy, 200, H)
        tick = P((0, H + 40), (v * .92, H + 40), (v * .52, H * .60), (v * .06, H * .60))
        g['׳'] = tick
        g['״'] = U(tick, T_(tick, v * .92 + 46))
        up_ = P((0, H + 40), (v * .84, H + 40), (v * .70, H * .62), (v * .14, H * .62))
        g["'"] = up_
        g['"'] = U(up_, T_(up_, v * .84 + 46))
        par = line(arc(0, H * .42, 400, 620, 138, 222), v * .7)
        par = T_(par, -par.bounds[0])
        g['('] = par
        g[')'] = affinity.scale(par, -1, 1, origin=(par.bounds[2] / 2, 0))
        g['/'] = P((0, -80), (v * .92, -80), (300 + v * .5, H + 60), (300 - v * .42, H + 60))
        pl = 330 + v * .35
        g['+'] = U(box(0, ym - h * .43, pl, ym + h * .43), box(pl / 2 - h * .43, ym - pl / 2, pl / 2 + h * .43, ym + pl / 2))
        g['×'] = affinity.rotate(g['+'], 45, origin=(pl / 2, ym))
        g['÷'] = U(box(0, ym - h * .4, pl, ym + h * .4), T_(dot, pl / 2 - q / 2, ym + h * .4 + 48), T_(dot, pl / 2 - q / 2, ym - h * .4 - 48 - q))
        g['='] = U(box(0, ym + 32, pl, ym + 32 + h * .8), box(0, ym - 32 - h * .8, pl, ym - 32))
        g['·'] = T_(Point(q * .46, 0).buffer(q * .46, quad_segs=Q), 0, ym)
        g['•'] = T_(Point(q * .7, 0).buffer(q * .7, quad_segs=Q), 0, ym)
        pv = v * .62 + 14
        o1 = self.ring(0, H * .46, 225 + v * .5, H, 112 + v * .2, 112 + v * .2, 112 + v * .2, 112 + v * .2, v=pv, h=pv * .92)
        pwid = 225 + v * .5
        g['%'] = U(o1, T_(o1, pwid + 120, -H * .46), P((pwid * .30, 0), (pwid * .30 + pv * 1.2, 0), (pwid * 1.7 + 120, H), (pwid * 1.7 + 120 - pv * 1.2, H)))
        g['~'] = P((0, ym - 40), (0, ym + 10), (90, ym + h * .55), (170, ym + h * .5), (290, ym + 8), (330, ym + 20), (380, ym + 70), (380, ym + 15), (290, ym - h * .55), (210, ym - h * .5), (90, ym - 8), (50, ym - 20))
        out = {}
        for c, s in g.items():
            k = self.soft
            s = s.buffer(.01)
            s = s.buffer(-k, quad_segs=8).buffer(k, quad_segs=8)       # soften outer corners
            s = s.buffer(k * .5, quad_segs=6).buffer(-k * .5, quad_segs=6)  # and inner ones
            out[c] = s.simplify(.35)
        for c in SRC['letters']:
            out[c] = letter(c, self)
        return out


def name_of(c):
    return 'uni%04X' % ord(c)


def curves(paths, dx, pen):
    q = Cu2QuPen(pen, .6)
    area = lambda p: sum(p[i - 1][0] * p[i][1] - p[i][0] * p[i - 1][1] for i in range(len(p)))
    for i, path in enumerate(paths):
        hole = i > 0 and flat(paths[0]).contains(flat(path))
        rev = (area(path) > 0) != hole
        segs = outline(path)
        if rev:
            segs = [(s[0], *s[1:][::-1]) for s in segs[::-1]]
        segs = [(s[0], *[(round(x + dx), round(y)) for x, y in s[1:]]) for s in segs]
        q.moveTo(segs[0][1])
        for j, s in enumerate(segs):
            if j:
                q.lineTo(s[1])
            if s[0] == 'C':
                q.curveTo(*s[2:])
        q.closePath()


def build(weight, style, face, out):
    gl = face.glyphs()
    order = ['.notdef', 'space', 'uni00A0'] + [name_of(c) for c in gl]
    glyf, adv, shift = {}, {}, {}
    pen = TTGlyphPen(None)
    for x0, y0, x1, y1, rev in ((40, 0, 440, H, 0), (100, 60, 380, H - 60, 1)):
        p = [(x0, y0), (x0, y1), (x1, y1), (x1, y0)]
        p = p[::-1] if rev else p
        pen.moveTo(p[0]); [pen.lineTo(a) for a in p[1:]]; pen.closePath()
    glyf['.notdef'] = pen.glyph(); adv['.notdef'] = 480
    for s in ('space', 'uni00A0'):
        glyf[s] = TTGlyphPen(None).glyph(); adv[s] = SRC['space'] + round(face.inset * .3)
    digits = [gl[c] for c in '023456789']
    fig = max(s.bounds[2] - s.bounds[0] for s in digits) + 2 * face.side
    for c, s in gl.items():
        x0, _, x1, _ = s.bounds
        ref = SRC['letters'].get(c)
        air = face.inset * .30    # lighter letters stand a little further apart
        lsb, rsb = (ref['lsb'] + air, ref['rsb'] + air) if ref else (face.side, face.side)
        a = x1 - x0 + lsb + rsb
        dx = lsb - x0
        n = name_of(c)
        pen = TTGlyphPen(None)
        s = affinity.translate(s, dx, 0)
        if ref and 'paths' in ref and not face.inset:
            curves(ref['paths'], dx, pen)   # the reference weight keeps true curves
        else:
            for poly in (s.geoms if isinstance(s, MultiPolygon) else [s]):
                if poly.area < 60:
                    continue
                for i, ring in enumerate([poly.exterior, *poly.interiors]):
                    pts = [(round(x), round(y)) for x, y in ring.coords[:-1]]
                    pts = [p for j, p in enumerate(pts) if p != pts[j - 1]]
                    area = sum(pts[j - 1][0] * p[1] - p[0] * pts[j - 1][1] for j, p in enumerate(pts))
                    if (area > 0) == (i == 0):
                        pts.reverse()  # outer clockwise, holes counter-clockwise
                    pen.moveTo(pts[0]); [pen.lineTo(p) for p in pts[1:]]; pen.closePath()
        glyf[n] = pen.glyph(); adv[n] = round(a)

    # The reference spaces its letters with side bearings alone; only these pairs are pulled together.
    kern = [f'  pos {name_of(a)} {name_of(b)} <{k} 0 {k} 0>;' for (a, b), k in SRC['kern'].items()]
    for a in 'דךץרףן':
        kern += [f'  pos {name_of(a)} {name_of(b)} <{k} 0 {k} 0>;' for b, k in (('.', -60), (',', -40)) if a in 'דר' and a + b not in SRC['kern']]
    tnum = []
    fb = FontBuilder(1000, isTTF=True)
    # tabular figures live as alternates with one shared width
    alts = {}
    for c in '0123456789':
        n = name_of(c)
        t = n + '.tf'
        from fontTools.ttLib.tables import _g_l_y_f
        import copy
        G = copy.deepcopy(glyf[n])
        d = round((fig - adv[n]) / 2)
        G.coordinates.translate((d, 0))
        glyf[t] = G; adv[t] = round(fig); order.append(t)
        tnum.append(f'  sub {n} by {t};')
        alts[c] = t
    fb.setupGlyphOrder(order)
    cmap = {32: 'space', 0xA0: 'uni00A0', **{ord(c): name_of(c) for c in gl}}
    cmap.update({0x2019: name_of("'"), 0x2018: name_of("'"), 0x201D: name_of('"'), 0x201C: name_of('"'), 0x2011: name_of('-'), 0x2212: name_of('–')})
    fb.setupCharacterMap(cmap)
    fb.setupGlyf(glyf)
    gt = fb.font['glyf']
    fb.setupHorizontalMetrics({n: (adv[n], gt[n].xMin if gt[n].numberOfContours else 0) for n in order})
    fb.setupHorizontalHeader(ascent=930, descent=-250)
    fb.setupNameTable({'familyName': 'Borot', 'styleName': style, 'fullName': f'Borot {style}', 'psName': f'Borot-{style}', 'version': 'Version 1.000',
                       'copyright': 'Made for the app El Borot Hamayim, after a typeface used with its designer\'s permission.'})
    fb.setupOS2(sTypoAscender=930, sTypoDescender=-250, sTypoLineGap=0, usWinAscent=930, usWinDescent=250, usWeightClass=weight, sxHeight=H, sCapHeight=H)
    fb.setupPost()
    fea = 'languagesystem DFLT dflt;\nlanguagesystem hebr dflt;\nlanguagesystem latn dflt;\nfeature tnum {\n' + '\n'.join(tnum) + '\n} tnum;\n'
    fea += 'feature kern {\n lookup K { lookupflag RightToLeft;\n' + '\n'.join(kern) + '\n } K;\n} kern;\n'
    addOpenTypeFeaturesFromString(fb.font, fea)
    fb.font.flavor = 'woff2'
    fb.font.save(out / f'borot-{weight}.woff2')
    print(weight, len(gl), 'glyphs', len(kern), 'pairs', (out / f'borot-{weight}.woff2').stat().st_size, 'bytes')


if __name__ == '__main__':
    out = Path(sys.argv[1]) if len(sys.argv) > 1 else ROOT / 'public' / 'fonts'
    out.mkdir(parents=True, exist_ok=True)
    build(400, 'Regular', Face(inset=58, side=46, soft=2), out)
    build(600, 'SemiBold', Face(inset=36, side=40, soft=2), out)
    build(800, 'ExtraBold', Face(inset=0, side=30, soft=2), out)

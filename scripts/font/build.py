#!/usr/bin/env python3
"""
Borot, the typeface of "אל בורות המים".

The Hebrew letters live in letters.json: corner points, corner radii and side bearings, measured from
the reference the app's owner supplied (their mother's typeface, used with her permission). ExtraBold is that drawing.
Regular and SemiBold are thinned from the same outlines, so the family shares one skeleton.
Punctuation is drawn here to the same height and stem. Digits are Montserrat's (SIL Open Font License), cut to size
into their own files by figures.py. Latin falls back to the system stack.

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


def inset(path, d):
    """Move every edge of an outline inwards by d, keeping corners as true curves."""
    n = len(path)
    turn = lambda i: cross(path[i - 1], path[i], path[(i + 1) % n])
    cross = lambda p, q, r: (q[0] - p[0]) * (r[1] - q[1]) - (q[1] - p[1]) * (r[0] - q[0])
    ccw = sum(path[i - 1][0] * path[i][1] - path[i][0] * path[i - 1][1] for i in range(n)) > 0
    sign = 1 if ccw else -1
    edges = []
    for i in range(n):
        (x0, y0), (x1, y1) = path[i][:2], path[(i + 1) % n][:2]
        L = math.hypot(x1 - x0, y1 - y0)
        ux, uy = (x1 - x0) / L, (y1 - y0) / L
        edges.append((x0 - uy * d * sign, y0 + ux * d * sign, ux, uy))
    out = []
    for i in range(n):
        x0, y0, ux, uy = edges[i - 1]
        x1, y1, vx, vy = edges[i]
        det = ux * vy - uy * vx
        t = ((x1 - x0) * vy - (y1 - y0) * vx) / det
        q = (x0 + ux * t, y0 + uy * t)
        if len(path[i]) > 2:
            a, b, k1, k2 = path[i][2:]
            g = d * math.tan(math.acos(max(-1, min(1, ux * vx + uy * vy))) / 2) * (1 if turn(i) * sign > 0 else -1)
            q += (max(4, a - g), max(4, b - g), k1, k2)
        out.append(q)
    return out


def scaled(path, k, dx, dy):
    return [(p[0] * k + dx, p[1] * k + dy, *(v * k for v in p[2:4]), *p[4:]) for p in path]


# Letters whose notches close up in the heavy drawing. Shaving that drawing leaves chips and steps, so their light
# version is drawn on its own and the weights between are interpolated. Same points, same order, as `HEAVY`.
LIGHT = {
    'א': [(0, 613), (140, 613), (331, 396), (530, 396), (530, 613), (651, 613), (651, 290), (425, 290), (680, 0), (530, 0), (121, 464), (121, 0), (0, 0)],
    'מ': [(0, 613), (221, 613), (221, 497), (330, 628, 90, 130, .57, .60), (738, 628, 285, 300, .56, .66), (738, 0), (428, 0), (428, 106), (617, 106), (617, 522, 190, 185, .56, .56), (221, 522, 175, 190, .56, .56), (221, 0), (100, 0), (100, 507), (0, 507)],
    'צ': [(0, 613), (140, 613), (256, 456), (454, 456), (454, 613), (575, 613), (575, 350), (335, 350), (535, 80), (535, 0), (30, 0), (30, 106), (376, 106)],
    'ץ': [(0, 613), (137, 613), (259, 368), (459, 368), (497, 613), (620, 613), (565, 262), (353, 262), (353, -105), (232, -105), (232, 149)],
}
AT = {'א': 2, 'צ': 2, 'ץ': 2}       # the heavy notch is one point; the light one is two


def paths(c, face):
    """The outlines of one letter at the face's weight, as corner points."""
    L, d, k = SRC['letters'][c], face.inset, face.k
    if d == 0:
        return L['paths']
    if c in LIGHT:
        heavy, t = [tuple(p) for p in L['paths'][0]], d / 58
        if c in AT:
            heavy.insert(AT[c] + 1, heavy[AT[c]][:2])
        mix = []
        for h, l in zip(heavy, LIGHT[c], strict=True):
            h, l = (tuple(p) + ((0, 0, .5, .5) if len(p) == 2 else ()) for p in (h, l))
            q = tuple(a + (b - a) * t for a, b in zip(h, l))
            mix.append(q if q[2] + q[3] > 3 else q[:2])
        return [mix]
    hole = len(L['paths']) > 1 and flat(L['paths'][0]).contains(flat(L['paths'][1]))
    thin = [scaled(inset(p, -d if hole and i else d), k, -d * k, -d * k) for i, p in enumerate(L['paths'])]
    if len(thin) > 1 and not hole:   # he, qof: the loose leg keeps its distance from the bar instead of shrinking away
        xs, ys = [p[0] for p in thin[1]], [p[1] for p in thin[1]]
        top = H - face.h - (412 - max(p[1] for p in L['paths'][1])) * (.92 + d / 300)
        thin[1] = [(min(xs), top), (max(xs), top), (max(xs), min(ys)), (min(xs), min(ys))]
    return thin


def letter(c, face):
    L = SRC['letters'][c]
    d, k = face.inset, face.k
    if 'dot' in L:
        r = (L['dot'][1] - d * .95) * k
        return Point(r, r - (r * .08 if d == 0 else 8)).buffer(r, quad_segs=24)
    parts = [flat(p) for p in paths(c, face)]
    if len(parts) > 1 and parts[0].contains(parts[1]):
        parts = [parts[0].difference(parts[1])]
    return U(*parts)


class Face:
    def __init__(self, inset, side, soft):
        # inset: how much is shaved off every edge of the reference, side: side bearing of the punctuation
        k = H / (H - 2 * inset)
        self.inset, self.k, self.side, self.soft = inset, k, side, soft
        self.v, self.h = (BLACK - 2 * inset) * k, (202 - 2 * inset) * k

    def ring(self, x0, y0, x1, y1, tl=0, tr=0, br=0, bl=0, v=None, h=None):
        v, h = v or self.v, h or self.h
        i = lambda r: max(0, r - (v + h) / 2 * .82)
        return rr(x0, y0, x1, y1, tl, tr, br, bl).difference(rr(x0 + v, y0 + h, x1 - v, y1 - h, i(tl), i(tr), i(br), i(bl)))

    def glyphs(self):
        v, h = self.v, self.h
        m = self.inset / 58         # heavy punctuation needs a touch less ink than letters to look the same
        v, h = v * (.85 + .1 * m), h * (.80 + .15 * m)
        g = {}
        D = 352 + v
        t = (v + h) / 2 * (1.03 - v * .00100)
        cx = D / 2
        rx = (D - t) / 2
        yt = H - t / 2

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
        if ref and 'paths' in ref:
            curves(paths(c, face), dx, pen)   # letters keep true curves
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
    fb = FontBuilder(1000, isTTF=True)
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
    fea = 'languagesystem DFLT dflt;\nlanguagesystem hebr dflt;\nlanguagesystem latn dflt;\n'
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

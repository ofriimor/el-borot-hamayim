"""What a day route offers and what to beware of, from the OpenStreetMap features around its line.

usage: traits.py <folder of OSM extracts (json)>   writes data/compiled/traits.json

w  water on the way: springs, pools, running streams (names, or 1 when the place has no name)
v  viewpoints and peaks on the way          h  historic places on the way
f  share of the line inside a forest        s  1 by the sea
c  caves on the way                         r  share of the line in or right beside a stream bed (flood risk)
"""
import json, os, sys, math
from multiprocessing import Pool

ROOT = os.path.join(os.path.dirname(os.path.abspath(__file__)), "..", "..", "data", "compiled")
KX, KY = 95.0, 111.0  # km per degree around latitude 31.5
OLD = {"archaeological_site", "ruins", "castle", "fort", "monument", "aqueduct", "tomb", "building", "city_gate", "church", "monastery", "mosque", "mill", "wreck", "battlefield", "citywalls", "tower", "bridge", "railway_station", "yes"}

# Names that say nothing to someone who has not been there.
VAGUE = {"פשוט מקום", "תצפית", "נקודת תצפית", "נקודת נוף", "מערה", "גבעה", "מעיין", "בריכה", "מצפור", "מצפה"}


def kind(t):
    if t.get("natural") == "spring" or t.get("waterway") == "waterfall":
        return "w" if t.get("intermittent") != "yes" and t.get("seasonal") not in ("yes", "winter") else None
    if t.get("natural") == "water" and t.get("water") not in ("reservoir", "wastewater", "basin", "canal", "ditch") and t.get("intermittent") != "yes" and t.get("seasonal") in (None, "no") and t.get("access") != "private":
        return "w"
    if t.get("tourism") == "viewpoint" or t.get("natural") == "peak":
        return "v"
    if t.get("natural") == "cave_entrance":
        return "c"
    if t.get("natural") in ("coastline", "beach"):
        return "s"
    if t.get("waterway") in ("stream", "river", "wadi"):
        return "r"
    if t.get("landuse") == "forest" or t.get("natural") == "wood":
        return "f"
    if t.get("historic") in OLD:
        return "h"


def load(path):
    E = json.load(open(path))["elements"]
    N = {e["id"]: (e["lon"] * KX, e["lat"] * KY) for e in E if e["type"] == "node"}
    out = {}
    for e in E:
        t = e.get("tags")
        k = t and kind(t)
        if not k:
            continue
        p = [N[e["id"]]] if e["type"] == "node" else [N[n] for n in e.get("nodes", []) if n in N]
        if p:
            wet = k == "r" and (t["waterway"] == "river" or t.get("intermittent") == "no") and t.get("intermittent") != "yes"
            out[e["type"][0] + str(e["id"])] = (k, t.get("name:he") or t.get("name"), p, wet)
    return out


def main(folder):
    from shapely import STRtree
    from shapely.geometry import LineString, MultiLineString, Point, Polygon

    F = {}
    with Pool(4) as pool:
        for d in pool.imap_unordered(load, [os.path.join(folder, f) for f in sorted(os.listdir(folder))], 8):
            for i, x in d.items():
                if i not in F or len(x[2]) > len(F[i][2]):
                    F[i] = x
    feats = []
    for i in sorted(F):
        k, name, p, wet = F[i]
        closed = len(p) > 3 and p[0] == p[-1]
        g = Point(p[0]) if len(p) == 1 else Polygon(p).buffer(0) if closed and k in "fwh" else LineString(p)
        if not g.is_empty and not (k == "f" and not closed):
            feats.append((k, name, g, wet))
    tree = STRtree([f[2] for f in feats])
    geo = json.load(open(ROOT + "/geo.json"))
    NEAR = dict(w=0.1, v=0.12, h=0.12, c=0.1, s=0.2, r=0.03, f=0)
    out = {}
    for l in json.load(open(ROOT + "/trails.json"))["local"]:
        line = MultiLineString([[(x * KX, y * KY) for x, y, *_ in s] for s in geo[str(l["id"])]["lines"] if len(s) > 1])
        got = {k: {} for k in "wvhc"}
        sea, beds, woods = 0, [], []
        for n in tree.query(line.buffer(0.2)):
            k, name, g, wet = feats[n]
            if k == "s":
                sea = sea or int(g.distance(line) <= NEAR["s"])
            elif k == "f":
                woods.append(g)
            elif k == "r":
                beds.append(g.buffer(NEAR["r"]))
                if wet and line.intersection(g.buffer(0.06)).length > 0.25:
                    got["w"][name or 1] = 1
            elif g.distance(line) <= NEAR[k]:
                got[k][name or 1] = 1
        rec = {}
        for k in got:
            names = [x for x in got[k] if x != 1 and x not in VAGUE and any("א" <= c <= "ת" for c in x)]
            if got[k]:
                rec[k] = names[:6] or 1
        share = lambda gs: round(line.intersection(__import__("shapely").union_all(gs)).length / line.length, 2) if gs else 0
        for k, v in (("f", share(woods)), ("r", share(beds)), ("s", sea)):
            if v:
                rec[k] = v
        out[str(l["id"])] = rec
    json.dump(out, open(ROOT + "/traits.json", "w"), ensure_ascii=False, separators=(",", ":"))
    print(len(out), {k: sum(k in r for r in out.values()) for k in "wvhcfrs"})


main(sys.argv[1])

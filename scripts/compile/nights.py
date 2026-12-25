"""Where one can sleep near the end of each segment of a long trail, from OpenStreetMap (ODbL).

Only what is mapped as a place to camp or stay, by name, within 2 km of the point. Written to data/compiled/nights.json,
by segment id; "0" after the trail id is the start of the trail.
Run: python3 scripts/compile/nights.py
"""
import json, math, sys, time, urllib.error, urllib.request
from concurrent.futures import ThreadPoolExecutor

R = 2.0
STAY = {"camp_site": "camp", "wilderness_hut": "camp", "hostel": "stay", "guest_house": "stay", "hotel": "stay", "chalet": "stay", "motel": "stay"}


def km(a, b):
    k = math.cos(math.radians(a[1])) * 111.32
    return math.hypot((a[0] - b[0]) * k, (a[1] - b[1]) * 110.6)


def box(x0, y0, x1, y1, depth=0):
    u = f"https://api.openstreetmap.org/api/0.6/map.json?bbox={x0:.5f},{y0:.5f},{x1:.5f},{y1:.5f}"
    for n in range(4):
        try:
            return json.loads(urllib.request.urlopen(urllib.request.Request(u, headers={"User-Agent": "hiking-site-builder/1.0"}), timeout=40).read())["elements"]
        except urllib.error.HTTPError as e:
            if e.code == 400 and depth < 3:  # too many points in the box: quarter it
                mx, my = (x0 + x1) / 2, (y0 + y1) / 2
                parts = [box(*q, depth + 1) for q in ((x0, y0, mx, my), (mx, y0, x1, my), (x0, my, mx, y1), (mx, my, x1, y1))]
                return None if None in parts else [e for q in parts for e in q]
            err = e
        except Exception as e:
            err = e
        time.sleep(2 + 3 * n)
    print("failed", x0, y0, err, file=sys.stderr)
    return None


def fetch(p):
    dx, dy = R / (math.cos(math.radians(p[1])) * 111.32), R / 110.6
    return box(p[0] - dx, p[1] - dy, p[0] + dx, p[1] + dy)


def near(p):
    el = fetch(p)
    if el is None:
        return None
    at = {e["id"]: (e["lon"], e["lat"]) for e in el if e["type"] == "node"}
    out = []
    for e in el:
        t = e.get("tags") or {}
        kind = STAY.get(t.get("tourism"))
        if not kind or t.get("access") in ("private", "no") or any(k.startswith(("disused", "abandoned")) for k in t):
            continue
        name = t.get("name:he") or t.get("name")
        if not name or not any("\u05d0" <= c <= "\u05ea" for c in name):
            continue
        pts = [at[e["id"]]] if e["type"] == "node" else [at[n] for n in e.get("nodes", []) if n in at]
        if not pts:
            continue
        c = (sum(x for x, _ in pts) / len(pts), sum(y for _, y in pts) / len(pts))
        d = km(p, c)
        if d <= R:
            out.append({"n": name.strip(), "k": kind, "d": round(d, 1), "p": [round(c[0], 5), round(c[1], 5)], **({"w": 1} if t.get("drinking_water") == "yes" else {})})
    best = {}
    for x in sorted(out, key=lambda x: x["d"]):
        best.setdefault(x["n"], x)
    v = list(best.values())
    return [x for x in v if x["k"] == "camp"][:3] + [x for x in v if x["k"] == "stay"][:2]


if __name__ == "__main__":
    F = "data/compiled/nights.json"
    try:
        have = json.load(open(F))
    except FileNotFoundError:
        have = {}
    pts = {}
    for t in json.load(open("data/compiled/trails.json"))["trails"]:
        s = t["segments"]
        if len(s) < 2:
            continue
        pts[t["id"] + "-0"] = s[0]["lines"][0][0]
        for x in s:
            pts[x["id"]] = x["lines"][-1][-1]
    todo = [k for k in pts if k not in have]
    if len(sys.argv) > 1:
        todo = todo[: int(sys.argv[1])]
    t0 = time.time()
    with ThreadPoolExecutor(4) as ex:
        for k, v in zip(todo, ex.map(lambda k: near(pts[k]) if time.time() - t0 < 85 else None, todo)):
            if v is not None:
                have[k] = v
    json.dump(dict(sorted(have.items())), open(F, "w"), ensure_ascii=False, separators=(",", ":"))
    print(len(have), "of", len(pts))

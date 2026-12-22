"""Says where a route crosses the Green Line (the 1949 armistice line) or runs along it.

Measured against the armistice line as mapped in OpenStreetMap (relation 1803010), at full detail:
  Israel Trail 22   crosses near Latrun for 0.41 km, up to 170 m beyond the line
  Israel Trail 23   starts beside the line; about 0.1 km is up to 11 m beyond it
  Israel Trail 29   1.9 km within 50 m of the line before Meitar; 30 m of path is up to 11 m beyond it
  Nahal Arugot      nearest point 21 m from the line, on the Israeli side
Everything else is at least 180 m away. Run after segments.py."""
import json, os
F = os.path.join(os.path.dirname(os.path.abspath(__file__)), '../../data/compiled/trails.json')
D = json.load(open(F))
B = {
    'israel-national-trail-s22': ('המקטע עובר ביהודה ושומרון', 'בסוף המקטע, ליד לטרון, כ־400 מ׳ עוברים מעבר לקו הירוק, עד 170 מ׳ ממנו.'),
    'israel-national-trail-s23': ('המקטע מתחיל צמוד לקו הירוק', 'בק״מ הראשון, ליד לטרון, השביל צמוד לקו הירוק. כ־100 מ׳ ממנו עוברים ביהודה ושומרון, כ־10 מ׳ מעבר לקו.'),
    'israel-national-trail-s29': ('המקטע עובר צמוד לקו הירוק', 'לפני מיתר, כ־2 ק״מ עוברים עד 50 מ׳ מהקו הירוק. כ־30 מ׳ מהם עוברים ביהודה ושומרון, כ־10 מ׳ מעבר לקו.'),
    'israel-national-trail': ('השביל עובר ביהודה ושומרון בקטע קצר', 'ליד לטרון כ־500 מ׳ עוברים מעבר לקו הירוק, עד 170 מ׳ ממנו (מקטעים 22 ו־23). לפני מיתר השביל צמוד לקו הירוק (מקטע 29).'),
    'h401': ('המסלול עובר ליד הקו הירוק', 'בנקודה הקרובה ביותר המסלול במרחק של כ־20 מ׳ מהקו הירוק, ולא חוצה אותו.'),
}
n = 0
def put(o, k, key):
    global n
    if k in B: o[key] = dict(title=B[k][0], text=B[k][1]); n += 1
for t in D['trails']:
    put(t, t['id'], 'border')
    for s in t['segments']: put(s, s['id'], 'border')
for l in D['local']: put(l, str(l['id']), 'bd')
assert n == len(B), n
open(F, 'w').write(json.dumps(D, ensure_ascii=False, separators=(',', ':')))

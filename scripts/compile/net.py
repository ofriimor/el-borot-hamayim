import json,math
from shapely.geometry import LineString,Polygon,MultiPolygon,Point
from shapely.ops import polygonize,unary_union,linemerge
D='work/'
R={int(k):v for k,v in json.load(open(D+'hiking.json')).items()}
W={int(k):v for k,v in json.load(open(D+'ways.json')).items()}
N={int(k):v for k,v in json.load(open(D+'nodes.json')).items()}
B=json.load(open(D+'bounds.json'))
def poly(b):
    ls=[LineString([N[n][:2] for n in W[i]['n'] if n in N]) for t,i,r in B[b]['m'] if t=='w' and i in W and len(W[i]['n'])>1]
    return unary_union(list(polygonize(unary_union(ls))))
JS=poly('1803010');GZ=poly('1473938');IL=poly('1473946')
def hv(p,q):
    k=math.cos((p[1]+q[1])/2*math.pi/180);return math.hypot((q[0]-p[0])*k,q[1]-p[1])*111.195
def lkm(c): return sum(hv(a,b) for a,b in zip(c,c[1:]))
def coords(i): return [tuple(N[n][:2]) for n in W[i]['n'] if n in N]

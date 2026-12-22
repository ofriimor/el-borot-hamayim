from net import *
out=[]
for P in(JS,GZ):
    for g in(P.geoms if hasattr(P,'geoms') else [P]):
        s=g.simplify(.0008);
        if s.area>1e-4:out.append([[round(x,4),round(y,4)] for x,y in s.exterior.coords])
json.dump(out,open('../../data/compiled/areas.json','w'),separators=(',',':'));print([len(o) for o in out])

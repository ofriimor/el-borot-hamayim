import io,contextlib,json,pickle,re
with contextlib.redirect_stdout(io.StringIO()):
    from core import *
    import core
from scipy.spatial import cKDTree
import shapely
from shapely import wkb,STRtree,prepare
from shapely.geometry import LineString,Point
JS,GZ=core.JS,core.GZ
prepare(JS);prepare(GZ)
RP='../../';A=json.load(open(RP+'data/compiled/trails.json'));GE=json.load(open(RP+'data/compiled/geo.json'));H={str(l['id']) for l in A['local']}
HB=re.compile('[א-ת]')
def hn(x):
    n=x['names'] or {};c=dict(n.get('common') or []);v=c.get('he') or n.get('primary') or ''
    return v.strip() if HB.search(v) and not re.search('[؀-ۿ]',v) else None
def ov(t):return pickle.load(open(f'../ov/{t}.pkl','rb'))
def geo_(o):return wkb.loads(o['geometry'])
S=[(hn(o),geo_(o)) for o in ov('water') if o['class'] in('stream','river') and hn(o)]
S=[(re.split(r'\s*[/(]',n)[0].strip(),g) for n,g in S if g.geom_type.endswith('LineString')]
ST_=STRtree([g for _,g in S])
POI=[]
def addp(o,kind):
    n=hn(o)
    if n:g=geo_(o).centroid;POI.append((g.x,g.y,n,kind))
for o in ov('land'):
    if o['class'] in('peak','hill','cave_entrance'):addp(o,o['class'].replace('hill','peak'))
for o in ov('water'):
    if o['class'] in('spring','waterfall','hot_spring','pond'):addp(o,o['class'].replace('hot_spring','spring'))
VIL=[]
for o in ov('infrastructure'):
    if o['class'] in('viewpoint','camp_site','picnic_site'):addp(o,o['class'])
for o in ov('land_use'):
    if o['class']=='residential' and hn(o):VIL.append((hn(o),geo_(o)))
    if o['class']=='camp_site':addp(o,'camp_site')
RES=[(hn(o),geo_(o),o['class']) for o in ov('land_use') if o['class'] in('nature_reserve','national_park') and hn(o)]
MIL=[(hn(o) or '',geo_(o)) for o in ov('land_use') if o['class']=='military' or o['subtype']=='military']
MT=STRtree([g for _,g in MIL]);VT=STRtree([g for _,g in VIL])
PK=[(geo_(o).centroid.x,geo_(o).centroid.y) for o in ov('infrastructure') if o['class']=='parking'];PKT=cKDTree([(x*.85,y) for x,y in PK])
PT=cKDTree([(p[0]*.85,p[1]) for p in POI])
CV=cKDTree([(x*.85,y) for l in A['local'] for L in GE[str(l['id'])]['lines'] for x,y in dens(L,.05)])
def cov(c,d=.05):return float((CV.query([(x*.85,y) for x,y in dens(c,.05)])[0]*111.2<d).mean())
def pois(p,r):return sorted((round(hv(p,POI[i][:2]),2),POI[i][2],POI[i][3]) for i in PT.query_ball_point((p[0]*.85,p[1]),r/111.2) if hv(p,POI[i][:2])<r)
def wadis(c):
    D=dens(c,.05);C=Counter()
    for p in D:
        q=Point(p);b=[(S[i][1].distance(q)*105,S[i][0]) for i in ST_.query(q.buffer(.0006))]
        b=[x for x in b if x[0]<.055]
        if b:C[min(b)[1]]+=1
    return [(n,round(k/len(D),2)) for n,k in C.most_common(3)]
def vil(p,r=.5):
    q=Point(p);b=sorted((VIL[i][1].distance(q)*105,VIL[i][0]) for i in VT.query(q.buffer(r/90)));return b[0][1] if b and b[0][0]<r else None
def mil(c):
    l=LineString(c);return [MIL[i][0] for i in MT.query(l) if MIL[i][1].intersects(l)]
def ins(c):
    x=0
    for P in(JS,GZ):
        g=LineString(c).intersection(P);x+=sum(lkm(list(z.coords)) for z in getattr(g,'geoms',[g]) if z.geom_type=='LineString' and not z.is_empty)
    return x
if __name__=='__main__':
    print('streams',len(S),'poi',len(POI),'mil',len(MIL));C=Counter();O=[]
    for r in R:
        t=R[r]['t']
        if str(r) in H or t.get('route') not in('hiking','foot'):continue
        ch=[c for c in chains(ways_of(r)) if len(cc(c))>1]
        if not ch:continue
        L=sorted((cc(c) for c in ch),key=lkm,reverse=True);c=L[0]
        if not(34<c[0][0]<36 and 29.4<c[0][1]<33.4):continue
        C['isr']+=1;km=sum(map(lkm,L))
        if lkm(c)<.93*km:C['broken']+=1;c=L[0]
        k=lkm(c)
        if k>26:C['long']+=1;continue
        if ins(c)>.0 :C['js']+=1;continue
        if JS.boundary.distance(LineString(c))*105<.15 or GZ.distance(LineString(c))*105<1:C['near']+=1;continue
        h=hgt([c]);m=mins(k,h['gain']) if h else 0
        if m<30 or k<1.6:C['short']+=1;continue
        v=cov(c)
        if v>.6:C['covered']+=1;continue
        O.append(dict(r=r,n=t.get('name'),c=c,km=k,h=h,cov=round(v,2),w=wadis(c),a=pois(c[0],.3)[:3],b=pois(c[-1],.3)[:3],va=vil(c[0]),vb=vil(c[-1]),mid=[],mil=mil(c),col=symcol(t),loop=hv(c[0],c[-1])<.12,op=t.get('operator')))
        seen=set()
        for p in dens(c,.1):
            for d,n,kd in pois(p,.13):
                if n not in seen:seen.add(n);O[-1]['mid'].append((n,kd))
    print(C,len(O));pickle.dump(O,open('auto.pkl','wb'))
    for o in O[::9]:print(o['r'],o['n'],o['col'],round(o['km'],1),'+%d'%o['h']['gain'],o['cov'],o['w'],o['a'][:1],o['va'],'→',o['b'][:1],o['vb'],[x[0] for x in o['mid']][:5],o['mil'][:2],'L' if o['loop'] else '')

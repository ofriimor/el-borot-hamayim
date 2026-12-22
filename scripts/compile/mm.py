"""Follow a published hike along the mapped paths. The line that is kept is always OpenStreetMap's own geometry."""
from core import *
import networkx as nx,re,html
from scipy.spatial import cKDTree
OKH=re.compile('path|footway|track|steps|residential|service|unclassified|pedestrian|cycleway|tertiary|living|bridleway|secondary|road|primary')
SPW={r:{w for w,_ in ways_of(r)} for r in(282071,568661)}
def colour_path(seq,pub=()):
    """The simplest true reading of the marks: fewest changes, a mark only where it is painted, short junction overlaps absorbed."""
    S=['red','blue','green','black','int','golan',None];INF=1e9
    def cost(s,x,L):
        if x is None:return L*3 if s else 0
        if x not in s:return L*(1.6 if not s else 3)
        return L*(.02 if x in pub else .12 if x in('int','golan') else .05 if not pub else .2)
    D_=[{x:cost(seq[0][0],x,seq[0][1]) for x in S}];B=[]
    for s,L in seq[1:]:
        n={};b={}
        for x in S:
            y=min(S,key=lambda y:D_[-1][y]+(0 if y==x else .28));n[x]=D_[-1][y]+(0 if y==x else .28)+cost(s,x,L);b[x]=y
        D_.append(n);B.append(b)
    x=min(S,key=lambda y:D_[-1][y]);o=[x]
    for b in reversed(B):x=b[x];o.append(x)
    o=o[::-1];r=[]
    for x,(s,L) in zip(o,seq):
        if r and r[-1][0]==x:r[-1][1]+=L
        else:r.append([x,L])
    return r
def track(i): return [(float(b),float(a)) for a,b in re.findall(r'<trkpt lat="([\d.]+)" lon="([\d.]+)"',open(f'nk/{i}.gpx').read())]
def page(i):
    h=open(f'nk/{i}.html',encoding='utf8',errors='replace').read();t=html.unescape(re.sub(r'<[^>]+>','\n',re.sub(r'<(script|style)[\s\S]*?</\1>','',h)));t=re.sub(r'\s*\n\s*','\n',t)
    f=lambda k:(re.search(k+r'\n([^\n]+)',t) or [None,None])[1]
    d=t[t.find('תיאור המסלול'):t.find('נקודות עניין קרובות')] if 'נקודות עניין קרובות' in t else t[t.find('תיאור המסלול'):][:3000]
    feats=t[t.find('מאפיינים'):][:300].split('\n')[1:9]
    return dict(km=f('מרחק'),up=f('עליה מצטברת'),dur=f('משך הטיול'),dif=f('רמת קושי'),sea=f('עונה מומלצת'),start=f('נקודת התחלה'),col=f('צבע'),rev=f('אפשרי מהסוף להתחלה'),feat=feats,txt=d)
def load(i):
    j=json.load(open(f'bb/{i}.json'));N={};W={};Rl=[]
    for e in j['elements']:
        if e['type']=='node':N[e['id']]=(e['lon'],e['lat'],e.get('tags') or {})
        elif e['type']=='way':W[e['id']]=(e['nodes'],e.get('tags') or {})
        else:Rl.append(e)
    col=defaultdict(set)
    for e in Rl:
        c=symcol(e.get('tags') or {})
        if c and (e.get('tags') or {}).get('route') in('hiking','foot'):
            for m in e['members']:
                if m['type']=='way':col[m['ref']].add(c)
    return N,W,col,Rl
def match(i,step=.3):
    T=track(i);N,W,col,RL=load(i)
    la=T[0][1];k=math.cos(la*math.pi/180)*111195;xy=lambda p:(p[0]*k,p[1]*111195)
    D_=dens(T,.012);tr=cKDTree([xy(p) for p in D_])
    G=nx.Graph()
    for w,(ns,t) in W.items():
        if not OKH.search(t.get('highway','')) :continue
        marked=bool(col.get(w)) or t.get('colour')
        for a,b in zip(ns,ns[1:]):
            if a not in N or b not in N or a==b:continue
            A,B=xy(N[a]),xy(N[b]);L=math.hypot(A[0]-B[0],A[1]-B[1]);n=max(2,int(L/15)+1)
            d=np.mean(tr.query([(A[0]+(B[0]-A[0])*q,A[1]+(B[1]-A[1])*q) for q in np.linspace(0,1,n)])[0])
            c=(L+.1)*(1+(d/9)**2)*(1 if marked else 1.12)
            if not G.has_edge(a,b) or G[a][b]['c']>c:G.add_edge(a,b,c=c,L=L,w=w,d=d)
    ids=[n for n in G];kt=cKDTree([xy(N[n]) for n in ids])
    # way-points along the published walk
    cum=0;last=-9;P=[];tot=lkm(T)
    for a,b in zip([D_[0]]+D_,D_):
        cum+=hv(a,b)
        if cum-last>=step or b is D_[-1]:
            d,q=kt.query(xy(b))
            if d<28 or not P or b is D_[-1]:P.append(ids[q]);last=cum
    path=[P[0]]
    for a,b in zip(P,P[1:]):
        if a==b:continue
        try:path+=nx.shortest_path(G,a,b,weight='c')[1:]
        except Exception:return None
    # cut the little stubs a way-point leaves when it snapped to a side path
    ch=True
    while ch:
        ch=False;j=1
        while j<len(path)-1:
            r=1
            while j-r>=0 and j+r<len(path) and path[j-r]==path[j+r]:r+=1
            r-=1
            if r>0 and sum(G[path[z]][path[z+1]]['L'] for z in range(j-r,j))<90:
                # keep it if the published walk does go there and back
                path=path[:j-r+1]+path[j+r+1:];ch=True;j=max(1,j-r);continue
            j+=1
    c=[N[n][:2] for n in path];cs=[xy(p) for p in c]
    dc=dens(c,.012);d1=tr.query([xy(p) for p in dc])[0];d2=cKDTree([xy(p) for p in dc]).query([xy(p) for p in D_])[0]
    edges=[(G[a][b]['w'],G[a][b]['L']/1000) for a,b in zip(path,path[1:])]
    pub=page(i)['col'] or ''
    PUB={k for k,h in dict(red='אדום',blue='כחול',green='ירוק',black='שחור').items() if h in pub}
    special={282071:'int',568661:'golan'}
    sp=defaultdict(set)
    for e in RL:
        if e['id'] in special:
            for m in e['members']:
                if m['type']=='way':sp[m['ref']].add(special[e['id']])
    for wid in list(W):
        for t,r in((282071,'int'),(568661,'golan')):
            if wid in SPW[t]:sp[wid].add(r)
    seq=[]
    for w,Lk in edges:
        s=set(col.get(w,()))&FOUR
        if not s:s={z.strip() for z in W[w][1].get('colour','').replace(',',';').split(';')}&FOUR
        s|=sp.get(w,set())
        if seq and seq[-1][0]==s:seq[-1][1]+=Lk
        else:seq.append([s,Lk])
    if os.environ.get("DBG"):print([(sorted(a),round(b,2)) for a,b in seq])
    runs=colour_path(seq,PUB)
    pts=[(N[n][2],N[n][:2]) for n in set(path) if N[n][2]]
    return dict(line=c,km=lkm(c),tkm=tot,on=float((d1<30).mean()),cov=float((d2<40).mean()),worst=float(max(d1.max(),d2.max())),flow=[[a,round(b,2)] for a,b in runs],pub=sorted(PUB),loop=hv(c[0],c[-1])<.12)
if __name__=='__main__':
    import sys,pickle
    from concurrent.futures import ProcessPoolExecutor
    L={o[0]:o for o in json.load(open('nlist.json'))};ids=[int(x[:-4]) for x in os.listdir('nk') if x.endswith('.gpx') and os.path.exists('bb/'+x[:-4]+'.json')]
    with ProcessPoolExecutor() as ex: res=dict(zip(ids,ex.map(match,ids)))
    pickle.dump(res,open('mm.pkl','wb'))
    for i in ids:
        m=res[i];
        if not m:print(i,L[i][1],'no route');continue
        h=hgt([m['line']]);p=page(i)
        print(i,L[i][1],'| pub',L[i][5],p['up'],'| map %.2f gps %.2f +%d/-%d | on %.0f%% cov %.0f%% worst %dm'%(m['km'],m['tkm'],h['gain'],h['loss'],m['on']*100,m['cov']*100,m['worst']),'loop' if m['loop'] else 'line',m['flow'],'|',p['col'])

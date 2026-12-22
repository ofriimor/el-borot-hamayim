"""Second pass: hidden-Markov map matching for walks the first matcher led astray."""
import mm
from mm import *
import heapq
def match2(i,step=.12):
    T=track(i);N,W,col,RL=load(i)
    la=T[0][1];k=math.cos(la*math.pi/180)*111195;xy=lambda p:(p[0]*k,p[1]*111195)
    G={};P={}
    def add(a,b,L,w,m):G.setdefault(a,{});G.setdefault(b,{});G[a][b]=min(G[a].get(b,(9e9,0,0)),(L*m,L,w));G[b][a]=G[a][b]
    for w,(ns,t) in W.items():
        if not OKH.search(t.get('highway','')):continue
        m=1 if col.get(w) or t.get('colour') else 1.03
        for a,b in zip(ns,ns[1:]):
            if a not in N or b not in N or a==b:continue
            A,B=xy(N[a]),xy(N[b]);L=math.hypot(A[0]-B[0],A[1]-B[1]);n=max(1,int(L/25));prev=a;P[a]=A;P[b]=B
            for q in range(1,n):
                z=(w,a,b,q);P[z]=(A[0]+(B[0]-A[0])*q/n,A[1]+(B[1]-A[1])*q/n);add(prev,z,L/n,w,m);prev=z
            add(prev,b,L/n,w,m)
    ids=list(P);kt=cKDTree([P[n] for n in ids])
    D_=dens(T,.01);S=[];cum=0;last=-9
    for a,b in zip([D_[0]]+D_,D_):
        cum+=hv(a,b)
        if cum-last>=step or b is D_[-1]:S.append((cum*1000,xy(b)));last=cum
    C=[]
    for s,p in S:
        r=[(d,q) for d,q in zip(*kt.query(p,40,distance_upper_bound=45)) if q<len(ids)]
        o=[];
        for d,q in sorted(r):   # a few well-spread candidates
            if all(math.hypot(P[ids[q]][0]-P[x][0],P[ids[q]][1]-P[x][1])>9 for _,x in o):o.append((d,ids[q]))
            if len(o)>=8:break
        if o:C.append((s,o))
    if len(C)<3:return None
    def dij(a,targets,lim):
        D={a:0};pr={};h=[(0,0,a)];n=0;left=set(targets);R={}
        while h and left:
            d,_,u=heapq.heappop(h)
            if d>D.get(u,9e9):continue
            if u in left:left.discard(u);R[u]=d
            if d>lim:break
            for v,(c,L,w) in G[u].items():
                e=d+c
                if e<D.get(v,9e9):D[v]=e;pr[v]=u;n+=1;heapq.heappush(h,(e,n,v))
        return R,pr
    V={n:(d/12)**2 for d,n in C[0][1]};back=[{}]
    for (s0,o0),(s1,o1) in zip(C,C[1:]):
        ds=s1-s0;nV={};bk={};t=[n for _,n in o1]
        for a in V:
            R,pr=dij(a,t,ds*3+250)
            for d,b in o1:
                if b not in R:continue
                c=V[a]+(d/12)**2+abs(R[b]-ds)/14
                if c<nV.get(b,9e18):
                    pth=[b]
                    while pth[-1]!=a:pth.append(pr[pth[-1]])
                    nV[b]=c;bk[b]=(a,pth[::-1])
        if not nV:return None
        V=nV;back.append(bk)
    e=min(V,key=V.get);segs=[]
    for bk in back[:0:-1]:
        a,p=bk[e];segs.append(p);e=a
    path=[segs[-1][0]]
    for p in segs[::-1]:path+=p[1:]
    # remove snapping stubs
    j=1
    while j<len(path)-1:
        r=0
        while j-r-1>=0 and j+r+1<len(path) and path[j-r-1]==path[j+r+1]:r+=1
        if r and sum(G[path[z]][path[z+1]][1] for z in range(j-r,j))<70:path=path[:j-r+1]+path[j+r+1:];j=max(1,j-r);continue
        j+=1
    q=[(P[n][0]/k,P[n][1]/111195) for n in path];real=[]
    edges=[(G[a][b][2],G[a][b][1]/1000) for a,b in zip(path,path[1:])]
    c=[N[n][:2] if n in N else x for n,x in zip(path,q)]
    tr=cKDTree([xy(p) for p in D_]);dc=dens(c,.012);d1=tr.query([xy(p) for p in dc])[0];d2=cKDTree([xy(p) for p in dc]).query([xy(p) for p in D_])[0]
    pub=page(i)['col'] or '';PUB={a for a,h in dict(red='אדום',blue='כחול',green='ירוק',black='שחור').items() if h in pub}
    sp=defaultdict(set);SPC={282071:'int',568661:'golan'}
    for e in RL:
        if e['id'] in SPC:
            for m in e['members']:
                if m['type']=='way':sp[m['ref']].add(SPC[e['id']])
    for w in W:
        for t,r in((282071,'int'),(568661,'golan')):
            if w in SPW[t]:sp[w].add(r)
    seq=[]
    for w,L in edges:
        s=set(col.get(w,()))&FOUR
        if not s:s={z.strip() for z in W[w][1].get('colour','').replace(',',';').split(';')}&FOUR
        s|=sp.get(w,set())
        if seq and seq[-1][0]==s:seq[-1][1]+=L
        else:seq.append([s,L])
    return dict(line=c,km=lkm(c),tkm=lkm(T),on=float((d1<30).mean()),cov=float((d2<40).mean()),worst=float(max(d1.max(),d2.max())),flow=[[a,round(b,2)] for a,b in colour_path(seq,PUB)],pub=sorted(PUB),loop=hv(c[0],c[-1])<.12)
def score(m):return -9 if not isinstance(m,dict) else min(m['on'],m['cov'])-abs(m['km']/m['tkm']-1)
def go(i):
    try:return i,match2(i)
    except Exception as e:return i,repr(e)
if __name__=='__main__':
    import pickle,time
    from concurrent.futures import ProcessPoolExecutor
    R=pickle.load(open('mm2.pkl','rb'));Q=pickle.load(open('m3.pkl','rb')) if os.path.exists('m3.pkl') else {}
    ids=[i for i,m in R.items() if i not in Q and (not isinstance(m,dict) or not(.94<m['km']/m['tkm']<1.07 and m['on']>=.97 and m['cov']>=.96))]
    print(len(ids),flush=True)
    with ProcessPoolExecutor(4) as ex:
        for i,m in ex.map(go,ids):Q[i]=m;print(i,round(score(R[i]),2),'->',round(score(m),2) if isinstance(m,dict) else m,flush=True)
    pickle.dump(Q,open('m3.pkl','wb'));print('DONE')

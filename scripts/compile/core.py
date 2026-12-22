"""Shared: chains, heights, colours."""
from net import *
import numpy as np,glob,os
from collections import Counter,defaultdict
IS=set(json.load(open(D+'is.json')))
FOUR={'red','blue','green','black'}
VOC=FOUR|{'orange','purple','yellow','white','brown'}
_t={}
def tile(la,lo):
    k=(la,lo)
    if k not in _t:
        f=[x for x in glob.glob(D+'dem/*') if f'N{la:02d}E{lo:03d}' in x]
        raw=open(f[0],'rb').read()
        if f[0].endswith('gz'):
            import gzip;raw=gzip.decompress(raw)
        _t[k]=np.frombuffer(raw,'>i2').reshape(3601,3601).astype(float)
    return _t[k]
def height(p):
    lo,la=p;a=math.floor(la);o=math.floor(lo);T=tile(a,o);x=(lo-o)*3600;y=(a+1-la)*3600
    i=min(3599,int(x));j=min(3599,int(y));fx=x-i;fy=y-j
    return (T[j,i]*(1-fx)+T[j,i+1]*fx)*(1-fy)+(T[j+1,i]*(1-fx)+T[j+1,i+1]*fx)*fy
def dens(c,step=.03):
    o=[c[0]]
    for a,b in zip(c,c[1:]):
        n=max(1,round(hv(a,b)/step));o+=[(a[0]+(b[0]-a[0])*k/n,a[1]+(b[1]-a[1])*k/n) for k in range(1,n+1)]
    return o
def gl(h,th=5):
    g=l=0;ref=h[0]
    for v in h[1:]:
        if v-ref>=th:g+=v-ref;ref=v
        elif ref-v>=th:l+=ref-v;ref=v
    return g,l
def hgt(lines,n=64):
    G=Ls=0;al=[]
    for c in lines:
        if len(c)<2:continue
        h=np.array([height(p) for p in dens(c)]);k=3
        pad=np.concatenate([[h[0]]*0,h]);s=np.array([h[max(0,i-k):i+k+1].mean() for i in range(len(h))])
        a,b=gl(s);G+=a;Ls+=b;al+=list(s)
    if len(al)<4:return None
    m=min(n,len(al));return dict(gain=round(G),loss=round(Ls),min=round(min(al)),max=round(max(al)),p=[round(al[round(i*(len(al)-1)/(m-1))]) for i in range(m)])
# colours painted on each way
wc=defaultdict(set)
def symcol(t):
    s=t.get('osmc:symbol');c=s.split(':')[0] if s else t.get('colour')
    return c if c in VOC else None
for r in R:
    c=symcol(R[r]['t'])
    if not c:continue
    for t,i,_ in R[r]['m']:
        if t=='w':wc[i].add(c)
def waycols(i):
    c=set(wc.get(i,()))&FOUR
    if not c:
        x=W[i]['t'].get('colour','').lower()
        for z in x.replace(',',';').split(';'):
            if z.strip() in FOUR:c.add(z.strip())
    return c
def ways_of(r,depth=0,seen=()):
    o=[]
    for t,i,role in R[r]['m']:
        if t=='w' and i in W and len(W[i]['n'])>1: o.append((i,role))
        elif t=='r' and i in R and i not in seen and depth<4:o+=ways_of(i,depth+1,seen+(r,))
    return o
def chains(ws):
    """Walk the ways in mapped order; returns [[(way,nodes oriented)]] one list per connected walk."""
    seen=set();L=[]
    for i,role in ws:
        if i in seen: continue
        seen.add(i);L.append(i)
    rest=L[:];out=[]
    while rest:
        i=rest.pop(0);n=W[i]['n']
        if rest:
            nx=set(W[rest[0]]['n'][::len(W[rest[0]]['n'])-1])
            if n[0] in nx and n[-1] not in nx:n=n[::-1]
        cur=[(i,n)]
        while True:
            e=cur[-1][1][-1];hit=None
            for k,j in enumerate(rest):
                m=W[j]['n']
                if m[0]==e:hit=(k,j,m);break
                if m[-1]==e:hit=(k,j,m[::-1]);break
            if not hit:
                s=cur[0][1][0]
                for k,j in enumerate(rest):
                    m=W[j]['n']
                    if m[-1]==s:hit=(k,j,m);break
                    if m[0]==s:hit=(k,j,m[::-1]);break
                if not hit:break
                rest.pop(hit[0]);cur.insert(0,(hit[1],hit[2]));continue
            rest.pop(hit[0]);cur.append((hit[1],hit[2]))
        out.append(cur)
    # join chains that begin or end in the middle of another way is left as is (spurs)
    return out
def cc(ch):
    o=[]
    for _,ns in ch:
        c=[tuple(N[n][:2]) for n in ns if n in N];o+=c[1:] if o and c and o[-1]==c[0] else c
    return o
def flow(ch,own=None,minrun=.12):
    """Ordered colours along the walk: [[colour|None, km]]"""
    runs=[]
    for i,ns in ch:
        cs=waycols(i);k=lkm([tuple(N[n][:2]) for n in ns if n in N])
        prev=runs[-1][0] if runs else None
        c=prev if prev in cs else (sorted(cs)[0] if cs else (own if own in FOUR else None))
        if len(cs)>1 and prev not in cs: runs.append([c,k,cs])
        elif runs and runs[-1][0]==c:runs[-1][1]+=k
        else:runs.append([c,k,cs])
    runs=[[a,b] for a,b,_ in runs]
    ch_=True
    while ch_ and len(runs)>1:
        ch_=False
        j=min(range(len(runs)),key=lambda q:runs[q][1])
        if runs[j][1]<minrun:
            k=runs.pop(j)[1];t=j-1 if j>0 else 0
            runs[t][1]+=k;ch_=True
        m=[]
        for a,b in runs:
            if m and m[-1][0]==a:m[-1][1]+=b;ch_=True
            else:m.append([a,b])
        runs=m
    return [[a,round(b,2)] for a,b in runs]
def rdp(c,tol):
    if len(c)<3:return c
    k=math.cos(c[0][1]*math.pi/180);keep=[0,len(c)-1];st=[(0,len(c)-1)]
    P=np.array([(x*k,y) for x,y in c])*111195
    while st:
        a,b=st.pop()
        if b-a<2:continue
        d=P[b]-P[a];L=np.hypot(*d);q=P[a+1:b]-P[a]
        ds=np.abs(d[0]*q[:,1]-d[1]*q[:,0])/L if L>0 else np.hypot(q[:,0],q[:,1])
        j=int(ds.argmax())
        if ds[j]>tol:st+=[(a,a+1+j),(a+1+j,b)];keep.append(a+1+j)
    return [c[i] for i in sorted(set(keep))]
def mins(km,g):return km/4*60+(g or 0)/10

from net4 import *
_c={}
def win(k):
    if k not in _c:_c[k]=junc(k)
    return _c[k]
def build(k,pts,reuse=3):
    N,WW,g,J,P,pk=win(k);ns=[]
    for p in pts:
        if isinstance(p,int):ns.append(J[p])
        else:
            q=(P[int(p[1:])][:2] if isinstance(p,str) else p);ns.append(min(g.nodes,key=lambda n:hv(N[n],q)))
    used=set();o=[ns[0]]
    for a,b in zip(ns,ns[1:]):
        p=nx.shortest_path(g,a,b,lambda u,v,d:d['w']*(reuse if frozenset((u,v)) in used else 1))
        used|={frozenset(e) for e in zip(p,p[1:])};o+=p[1:]
    seq=[];ty=Counter();mk=0
    for a,b in zip(o,o[1:]):
        d=g[a][b];s=set(d['c'])&(FOUR|{'int','golan'})
        if seq and seq[-1][0]==s:seq[-1][1]+=d['k']
        else:seq.append([s,d['k']])
        ty[d['hw']+('*' if d['pv'] else '')]+=d['k'];mk+=d['k']*bool(s)
    c=[N[n][:2] for n in o];T=lkm(c)
    return dict(line=c,km=T,flow=[[a,round(b,2)] for a,b in colour_path(seq)],raw=[(''.join(sorted(x[0] for x in a)) or '-',round(b,2)) for a,b in seq],ty={x:round(v/T,2) for x,v in ty.most_common(5)},mk=round(mk/T,2),loop=hv(c[0],c[-1])<.12)
SPEC={'jorem':('jorem',[22,18,15,14,13,12,'P8',22]),'rubin':('palm',[1,2,3,2,1]),'karkom':('karkom',[2,1,5,7,4,2]),'vardit':('vardit',[8,'P0',7,8]),
'bokek':('bokek',[6,5,7]),'bokekup':('bokek',[6,5,3,'P3',8]),'ofir':('kursi',['P4',5,11,10,'P4']),'barkan':('barkan',[8,11,12,20,19,21,2,6,8]),'dunes':('nitzanim',[3,'P4',4,3]),'nitz2':('nitzanim',[5,0,1,2,5]),
'havarim':('masada',[8,12,10,8]),'siege':('masada',[7,2,'P5',5,11,9]),'elazar':('masada',[9,11,9]),'sodom':('perazim',[18,10,8]),'kemah':('perazim',[12,'P0',4,14,13,12]),'kemah2':('perazim',[12,'P0',9,12]),
'saul':('maayan',[5,7,12,17,16,8,7,5]),'yizrael':('maayan',[0,'P9',2]),'einhod':('shokef',[16,15,17,20,18,17,15,16]),'dorn':('dor',[1,0,'P16','P25']),'cliff':('sharonb',[5,3,15,12,9,5]),'arsuf':('sharonb',[26,27,29,33,34,28,26]),
'pura':('pura',[7,6,10,5,3,4,7]),'kamon':('kamon',[12,3,4,7,9,13,16,12]),'hittin':('hittin',[23,26,27,31,15,13,'P20']),'rosh':('achziv',['P5',4,2]),'monfort':('keziv',[12,14,12]),'tzaf':('tzafit',[10,'P3',8]),'york':('yorkeam',[3,1,4,3]),'mamsh':('mamshit',[1,2,1]),'aloney':('aloney',[5,4,5]),'har':('eitan',[37,39,48,37])}
if __name__=='__main__':
    for n,(k,p) in SPEC.items():
        try:m=build(k,p)
        except Exception as e:print(n,'ERR',repr(e)[:80]);continue
        h=hgt([m['line']]);print(n,round(m['km'],2),'+%d-%d'%(h['gain'],h['loss']),round(mins(m['km'],h['gain'])),'L' if m['loop'] else '','mk',m['mk'],m['ty'],m['raw'][:9],'JS%.1f'%ins(m['line']),sim(m)[:1])

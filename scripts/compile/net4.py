import io,contextlib,json,math,sys;AV=sys.argv[1:]
with contextlib.redirect_stdout(io.StringIO()):
    from sel4 import *
from win import W as WIN
CC=dict(red='#d22',blue='#06c',green='#080',black='#111',orange='#f80',purple='#90c')
GOOD={'natural':('spring','peak','cave_entrance','waterhole','cliff'),'tourism':('viewpoint','attraction','camp_site','picnic_site','information'),'historic':None,'waterway':('waterfall',),'place':('village','town','hamlet'),'amenity':('parking',),'highway':('bus_stop',)}
def loadw(k):
    E=json.load(open(f'bb/w_{k}.json'))['elements'];N={e['id']:(e['lon'],e['lat'],e.get('tags') or {}) for e in E if e['type']=='node'}
    WW={e['id']:e for e in E if e['type']=='way'};col=defaultdict(set)
    for e in E:
        if e['type']=='relation' and (e.get('tags') or {}).get('route') in('hiking','foot'):
            c=symcol(e['tags'])
            if e['id'] in(282071,568661):c='int' if e['id']==282071 else 'golan'
            if c:
                for m in e['members']:
                    if m['type']=='way':col[m['ref']].add(c)
    g=nx.Graph()
    for i,e in WW.items():
        t=e.get('tags') or {}
        if not t.get('highway') or t['highway'] in('motorway','trunk','motorway_link','trunk_link','construction','proposed') or t.get('access') in('private','no') or t.get('foot') in('no','private'):continue
        c=set(col.get(i,()))|({z.strip() for z in t.get('colour','').replace(',',';').split(';')}&FOUR if t.get('colour') else set())
        for a,b in zip(e['nodes'],e['nodes'][1:]):
            if a in N and b in N:
                L=hv(N[a],N[b]);hw=t['highway'];f=1 if c else 1.35 if hw in('path','footway','track','steps') else 2.2
                g.add_edge(a,b,w=L*f,k=L,way=i,hw=hw,c=c,pv=t.get('surface') in('asphalt','paved','concrete'))
    return N,WW,g
def junc(k):
    N,WW,g=loadw(k);M=nx.Graph([(a,b,d) for a,b,d in g.edges(data=True) if d['c']])
    J=[]
    for n in M:
        cs=[frozenset(M[n][m]['c']) for m in M[n]]
        if M.degree(n)!=2 or len(set(cs))>1:J.append(n)
    x,y,r=WIN[k];J=[n for n in J if abs(N[n][0]-x)*95.5<r*1.25 and abs(N[n][1]-y)*111<r*1.25]
    o=[]
    for n in sorted(J,key=lambda n:(-N[n][1],N[n][0])):
        if all(hv(N[n],N[m])>.07 for m in o):o.append(n)
    P=[(v[0],v[1],v[2]) for v in N.values() if v[2].get('name') and any(q in v[2] and (GOOD[q] is None or v[2][q] in GOOD[q]) for q in GOOD) and v[2].get('highway')!='bus_stop' and abs(v[0]-x)*95.5<r*1.1 and abs(v[1]-y)*111<r*1.1]
    pk=[(v[0],v[1]) for v in N.values() if v[2].get('amenity')=='parking']+[(N[e['nodes'][0]][0],N[e['nodes'][0]][1]) for e in WW.values() if (e.get('tags') or {}).get('amenity')=='parking' and e['nodes'][0] in N]
    return N,WW,g,o,P,pk
if __name__=='__main__':
    import matplotlib;matplotlib.use('Agg');import matplotlib.pyplot as plt
    ks=AV
    ks=[k for k in ks]
    fig,ax=plt.subplots(2,2,figsize=(20,20));ax=ax.ravel()
    for a,k in zip(ax,ks):
        N,WW,g,J,P,pk=junc(k);x,y,r=WIN[k]
        print('##',k)
        for u,v,d in g.edges(data=True):
            c=[z for z in d['c'] if z in CC or z in('int','golan')]
            xs=[N[u][0],N[v][0]];ys=[N[u][1],N[v][1]]
            if not c:a.plot(xs,ys,color='#ccc',lw=.6 if d['hw'] in('path','track','footway') else 1.6,zorder=1)
            else:
                q=[z for z in c if z in FOUR] or c;a.plot(xs,ys,color=CC.get(q[0],'#f80'),lw=2.6,zorder=3)
                if 'int' in c:a.plot(xs,ys,color='#f80',lw=.9,zorder=4)
        for l in A['local']:
            b=l['bbox']
            if b[0]<x+r/95 and b[2]>x-r/95 and b[1]<y+r/111 and b[3]>y-r/111:
                for L in GE[str(l['id'])]['lines']:a.plot([p[0] for p in L],[p[1] for p in L],color='#fd0',lw=8,alpha=.35,zorder=2)
        for i,n in enumerate(J):a.text(N[n][0],N[n][1],str(i),fontsize=11,color='#a0a',weight='bold',zorder=9,clip_on=True)
        for i,p in enumerate(P[:70]):
            a.text(p[0],p[1],'P%d'%i,fontsize=9,color='#630',zorder=8,clip_on=True);print(f"P{i} {p[2]['name']}",end=' · ')
        print()
        for p in pk:a.plot(p[0],p[1],'s',color='#09f',ms=4,zorder=5)
        a.set_xlim(x-r/95.5,x+r/95.5);a.set_ylim(y-r/111,y+r/111);a.set_aspect(1/math.cos(y*math.pi/180));a.set_title(k);a.set_xticks([]);a.set_yticks([])
    plt.tight_layout();plt.savefig('shots/'+ks[0]+'.png',dpi=72)

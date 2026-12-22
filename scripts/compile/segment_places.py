from ctx import *
import urllib.error
K1={'natural':{'spring','peak','cave_entrance','beach','cliff','arch','rock'},'waterway':{'waterfall'},'tourism':{'viewpoint','camp_site','museum','attraction'},'historic':None,'amenity':{'drinking_water','parking'},'place':{'village','town','city','hamlet','suburb','neighbourhood'},'highway':{'bus_stop'}}
def pick(j):
    N={e['id']:(e['lon'],e['lat']) for e in j['elements'] if e['type']=='node'};o=[]
    for e in j['elements']:
        t=e.get('tags') or {}
        if t.get('access') in('private','no'):continue
        k=next((a for a in K1 if a in t and (K1[a] is None or t[a] in K1[a])),None) or ('natural' if t.get('water')=='waterhole' or t.get('natural')=='waterhole' else None)
        if k and e['type']!='relation':
            if e['type']=='node':p=N[e['id']]
            else:
                q=[N[n] for n in e['nodes'] if n in N];
                if not q:continue
                p=(sum(x[0] for x in q)/len(q),sum(x[1] for x in q)/len(q))
            o.append([k,t.get(k) or 'waterhole',t.get('name:he') or t.get('name') or '',round(p[0],6),round(p[1],6),{x:t[x] for x in('intermittent','seasonal','fee','drinking_water','ruins','site_type','description','operator','opening_hours','disused') if x in t}])
        if t.get('highway') in MAJ and e['type']=='way':
            q=[N[n] for n in e['nodes'] if n in N]
            o.append(['road',t.get('highway'),t.get('ref') or '',0,0,[[round(a,5),round(b,5)] for a,b in q]])
    return o
def get(x,y,s,d=0):
    try:return pick(json.loads(urllib.request.urlopen(urllib.request.Request(f'https://api.openstreetmap.org/api/0.6/map.json?bbox={x:.5f},{y:.5f},{x+s:.5f},{y+s:.5f}',headers={'User-Agent':'hiking-site-builder/1.0'}),timeout=60).read()))
    except urllib.error.HTTPError as e:
        if e.code==400 and d<4:
            h=s/2;return [z for a in(0,1) for b in(0,1) for z in get(x+a*h,y+b*h,h,d+1)]
        raise
def tile(t):
    f=f'poi/{t[0]}_{t[1]}.json'
    if os.path.exists(f):return 0
    for i in range(5):
        try:r=get(t[0]*.03,t[1]*.03,.03);json.dump(r,open(f,'w'),ensure_ascii=False);return 1
        except Exception as e:time.sleep(4*(i+1));er=e
    print('fail',t,er,flush=True);return 0
S=set()
for k,cs in O.items():
    for l in cs:
        for p,q in zip(l,l[1:]+l[-1:]):
            n=max(1,int(hv(p,q)/.5)+1)
            for z in range(n):
                x=p[0]+(q[0]-p[0])*z/n;y=p[1]+(q[1]-p[1])*z/n
                for dx in(-.002,.002):
                    for dy in(-.002,.002):S.add((int((x+dx)/.03),int((y+dy)/.03)))
print(len(S),flush=True)
with ThreadPoolExecutor(5) as e:n=sum(e.map(tile,sorted(S)))
print('done',n,len(os.listdir('poi')))

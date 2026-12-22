import pickle,json,re
exec(open('final.py').read().split("geo={};loc=[]")[0])
from names2 import *
S=pickle.load(open('sel.pkl','rb'));RP='/home/user/el-borot-hamayim/'
D=json.load(open(RP+'data/compiled/trails.json'));G=json.load(open(RP+'data/compiled/geo.json'));CK=json.load(open(RP+'data/compiled/checked.json'))
D['local']=[l for l in D['local'] if not l.get('_n')]
from scipy.spatial import cKDTree
def cover(a,b,d=.03):
    t=cKDTree([(x*.85,y) for L in b for x,y in dens(L,.02)]);P=[(x*.85,y) for L in a for x,y in dens(L,.02)];return float((t.query(P)[0]*111.2<d).mean())
GR={'קל':'easy','בינוני':'moderate','מיטיבי לכת':'very-difficult'};SE={'חורף','קיץ','סתיו','אביב'}
q2=lambda s:re.sub(r"(?<=[א-ת])'",'׳',re.sub(r'(?<=[א-ת])"(?=[א-ת])','״',s)).replace("מ' ",'מ׳ ')
new=[];LINE=JS.boundary;near=[]
for i,v in S.items():
    if 'm' not in v or i in DROP:continue
    m,h,p,o=v['m'],v['h'],page(i),LST[i];nm,alt=N2[i]
    f=m['flow'];X={a for a,_ in f}&FOUR;P=set(m['pub']);un=sum(b for a,b in f if a is None);ok=(X==P if P else True) and un<=.35*m['km'] and len(f)<=14
    c=dedup(m['line']);g=[[r5(x) for x in rdp(c,2.5)]];s=(p['sea'] or '').split('|');ft=p['feat']
    loop=m['loop'] or 'מעגלי' in ft and hv(c[0],c[-1])<.6
    sf=S2.get(i)
    if 'לא מסומן' in ft: sf=((sf+' ') if sf else '')+'הדרך לא מסומנת לכל אורכה. נווטו עם מפה.'
    st=q2(p['start']) if p['start'] and 'You are' not in p['start'] and len(p['start'])<60 else None
    st=ST.get(i,st)
    if st:st=re.sub(r'כ- ?(?=\d)','כ־',re.sub(r'(\S)- ',r'\1, ',st))
    d=dict(id=f'h{i}',n=nm,alt=alt,c=r5(c[0]),sk='start',e=None if loop else r5(c[-1]),km=round(m['km'],2),gaps=0,rt=1 if loop else 0,shape=[[r5(x) for x in rdp(c,25)]],bbox=bb(g),gain=h['gain'],reg=regionOf(bb(g)),hgt=h,fl=f if ok else None,df=GR.get(p['dif']),
      se=[x for x in s if x in SE] if len(s)<4 else ['כל השנה'],st=st,sf=sf,wt=1 if any('אפשרות כניסה למים' in x for x in ft) else 0,dog=0 if any('לא מתאים לכלבים' in x for x in ft) else 1 if any('מתאים לכלבים' in x for x in ft) else None)
    z=min(LINE.distance(Point(x))*111000 for x in dens(c,.02));k=inside([c])
    if z<250 or k:near.append((d['id'],nm,round(z),round(k,3)))
    CK['sources'][d['id']]=dict(name=nm,checkedAgainst=f'https://www.nakeb.co.il/hike/{i}',publishedKm=float(o[5]),measuredKm=d['km'])
    G[d['id']]=dict(lines=g,km=d['km'],bbox=d['bbox']);new.append(d)
al=D['local']+new;L={str(l['id']):G[str(l['id'])]['lines'] for l in al}
names={}
for l in al:names.setdefault(l['n'],[]).append(l['id'])
print('dup names',{k:v for k,v in names.items() if len(v)>1})
ids={l['id'] for l in new}
for l in al:
    o=[]
    for k in al:
        if k is l or (l['id'] not in ids and k['id'] not in ids) or not(k['bbox'][0]<l['bbox'][2] and k['bbox'][2]>l['bbox'][0] and k['bbox'][1]<l['bbox'][3] and k['bbox'][3]>l['bbox'][1]):continue
        a=cover(L[str(l['id'])],L[str(k['id'])]);s=a*l['km']
        if a>.88 and l['id'] in ids:
            b=cover(L[str(k['id'])],L[str(l['id'])])
            if b>.85:print('SAME',l['id'],l['n'],l['km'],'|',k['id'],k['n'],k['km'],round(a,2),round(b,2))
        if s>=.4*min(l['km'],k['km']) and s>.8:o.append((s,k))
    if o:l['var']=(list(l.get('var') or [])+[f"osm-{k['id']}" for s,k in sorted(o,key=lambda x:-x[0])])[:3]
for l in new:
    for k in [k for k,v in l.items() if v is None or v==[]]:l.pop(k)
D['local']=al
print('near',near);print(len(new),len(al),Counter(l['reg'] for l in new),Counter(l.get('df') for l in new),'flow',sum('fl' in l for l in new),'st',[l['id'] for l in new if 'st' not in l])
print([(l['n'],l['reg']) for l in new])
json.dump(new,open('new.json','w'),ensure_ascii=False)
import sys
if len(sys.argv)>1:
    w=lambda f,o,**k:open(RP+f,'w').write(json.dumps(o,ensure_ascii=False,**k))
    CK['removed']+=[dict(name=LST[i][1],km=float(LST[i][5]),why=w_) for i,w_ in DROP.items()]
    w('data/compiled/trails.json',D,separators=(',',':'));w('data/compiled/geo.json',G,separators=(',',':'));w('data/compiled/checked.json',CK,indent=1)

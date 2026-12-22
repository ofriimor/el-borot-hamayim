from mm import *
from notes import *
import pickle
res=pickle.load(open('mm.pkl','rb'));LST={o[0]:o for o in json.load(open('nlist.json'))}
A=json.load(open('../../public/data/trails.json'));T={int(k):v for k,v in json.load(open('tot.json')).items()}
from shapely import prepare
prepare(JS);prepare(GZ)
CN=dict(red=['#FFFFFF','#DA525D','#FFFFFF'],blue=['#FFFFFF','#3E7CB1','#FFFFFF'],green=['#FFFFFF','#4E8A3E','#FFFFFF'],black=['#FFFFFF','#2A2F31','#FFFFFF'])
def regionOf(b):
    lon,lat=(b[0]+b[2])/2,(b[1]+b[3])/2
    if lat>32.7 and lon>35.62 or lat>33.15 and lon>35.57:return 'golan'
    if 32.53<lat<32.86 and 34.9<lon<35.13:return 'galilee'  # Carmel
    if lat>32.75:return 'galilee'
    if lat>32.3 and lon>=35.05:return 'valleys'
    if lat>31.0 and lon>35.2 and lat<31.75:return 'deadsea'
    if lat>31.85 and lon<35.05:return 'shfela' if lon>34.87 and lat<32.0 else 'coast'
    if lat>31.6 and lon>=35.0:return 'jerusalem'
    if lat>31.15:return 'shfela'
    if lon>35.1 and lat<30.75 or lat<30.05:return 'arava'
    return 'negev'
r5=lambda p:[round(p[0],5),round(p[1],5)]
def bb(L):
    x=[p[0] for l in L for p in l];y=[p[1] for l in L for p in l];return [round(min(x),5),round(min(y),5),round(max(x),5),round(max(y),5)]
def dedup(c):
    o=[c[0]]
    for p in c[1:]:
        if p!=o[-1]:o.append(p)
    return o
def inside(L):return sum(lkm(list(g.coords)) for l in L if len(l)>1 for P in(JS,GZ) for g in [LineString(l).intersection(P)] for g in getattr(g,'geoms',[g]) if g.geom_type=='LineString' and not g.is_empty)
geo={};loc=[];log=[]
MM={k:v for k,v in dict(a=1).items()}
for l in A['local']:
    r=l['id'];ws=ways_of(r);ch=chains(ws);ch=[c for c in ch if len(cc(c))>1]
    main=max(ch,key=lambda c:lkm(cc(c)));mk=cc(main)
    # specks far from the walk are mapping leftovers
    ch=[c for c in ch if c is main or lkm(cc(c))>.15 or min(hv(p,q) for p in cc(c)[::4] for q in mk[::4])<.15]
    # a loop with a tail, or a figure of eight, is still one walk: mapped order, longest first line
    L=[cc(c) for c in ch];km=sum(map(lkm,L));h=hgt(L);m=mins(km,h['gain'])
    if T[r][1]>.05 or inside(L)>.05:log.append(('js',l['n'],round(km,2)));continue
    if m<29.5 or km<1.2:log.append(('short',l['n'],round(km,2),round(m)));continue
    own=symcol(R[r]['t']);loop=len(L)==1 and hv(L[0][0],L[0][-1])<.12
    f=None
    if len(L)==1 and km<=30:
        seq=[]
        for i,ns in ch[0]:
            s=waycols(i)
            for t,x in((282071,'int'),(568661,'golan')):
                if i in SPW[t]:s=s|{x}
            if own in FOUR and not s:s={own}
            k=lkm([tuple(N[n][:2]) for n in ns if n in N])
            if seq and seq[-1][0]==s:seq[-1][1]+=k
            else:seq.append([s,k])
        f=[[a,round(b,2)] for a,b in colour_path(seq,{own} if own in FOUR else ())]
        if sum(b for a,b in f if a is None)>.35*km or len(f)>14:f=None
    G=[[r5(p) for p in rdp(dedup(x),2.5)] for x in L]
    l=dict(l);l.pop('en',None);l['km']=round(km,2);l['gain']=h['gain'];l['hgt']=h;l['shape']=[[r5(p) for p in rdp(dedup(x),25)] for x in L];l['bbox']=bb(G);l['rt']=1 if loop else 0;l['gaps']=len(L)-1
    st=mk[0]
    if l.get('sk')=='access' and hv(tuple(l['c']),st)>.15 and not loop: l['sk']='start'
    if loop: l['c']=r5(st) if l.get('sk')!='access' else l['c'];l['sk']=l.get('sk') if l.get('sk')=='access' else 'onroute';l['e']=None
    else: l['c']=r5(st);l['sk']='start';l['e']=r5(max((p for c in L for p in(c[0],c[-1])),key=lambda p:hv(p,st)))
    l['fl']=f;l['reg']=regionOf(l['bbox']);loc.append((l,L));geo[str(r)]=dict(lines=G,km=l['km'],bbox=l['bbox'])
print(Counter(x[0] for x in log),len(loc))
REN={20976845:'שביל היער בטכניון',20976848:'לב הקמפוס, הטכניון',14723569:'שביל האנדרטה'}
from scipy.spatial import cKDTree
def cover(a,b,d=.03):
    t=cKDTree([(x*.85,y) for L in b for x,y in dens(L,.02)]);P=[(x*.85,y) for L in a for x,y in dens(L,.02)];return float((t.query(P)[0]*111.2<d).mean())
GR={'קל':'easy','בינוני':'moderate','מיטיבי לכת':'very-difficult'}
SE={'חורף':'חורף','קיץ':'קיץ','סתיו':'סתיו','אביב':'אביב'}
new=[]
for i,m in res.items():
    o=LST[i]
    if not m:log.append(('nomatch',o[1]));continue
    q=m['km']/m['tkm'];p=page(i)
    if not(.94<q<1.07 and m['on']>=.97 and m['cov']>=.96):log.append(('nomatch',o[1],round(q,2)));continue
    if inside([m['line']])>.05:log.append(('js',o[1],round(inside([m['line']]),2)));continue
    if i in NAME and NAME[i] is None:continue
    h=hgt([m['line']]);
    if mins(m['km'],h['gain'])<29.5:log.append(('short',o[1]));continue
    nm,alt=NAME.get(i,(o[1],[]));f=m['flow'];S={a for a,_ in f}&FOUR;P=set(m['pub'])
    ok=(S==P) if P else sum(b for a,b in f if a is None)<=.35*m['km']
    if ok and sum(b for a,b in f if a is None)>.5*m['km']:ok=False
    if len(f)>14:ok=False
    c=dedup(m['line']);G=[[r5(x) for x in rdp(c,2.5)]];s=(p['sea'] or '').split('|');ft=p['feat']
    d=dict(id=f'h{i}',n=nm,alt=alt,c=r5(c[0]),sk='start',e=None if m['loop'] or 'מעגלי' in ft and hv(c[0],c[-1])<.6 else r5(c[-1]),d=None,w=None,km=round(m['km'],2),gaps=0,rt=1 if m['loop'] or 'מעגלי' in ft and hv(c[0],c[-1])<.6 else 0,mk=None,photo=None,shape=[[r5(x) for x in rdp(c,25)]],bbox=bb(G),gain=h['gain'],reg=regionOf(bb(G)),hgt=h,fl=f if ok else None,
      df=GR.get(p['dif']),se=[x for x in s if x in SE] if len(s)<4 else ['כל השנה'],st=p['start'] if p['start'] and 'You are' not in p['start'] and len(p['start'])<45 else None,sf=SAFE.get(i),wt=1 if any('אפשרות כניסה למים' in x for x in ft) else 0,dog=0 if any('לא מתאים לכלבים' in x for x in ft) else 1 if any('מתאים לכלבים' in x for x in ft) else None,src=f'https://www.nakeb.co.il/hike/{i}')
    if len(S)==1 and ok: d['mk']=None
    # the same walk is already here under its own record: keep that record (people may have logged it) and enrich it
    twin=None
    for l,L in loc:
        if abs(l['km']-d['km'])/d['km']<.12 and cover([c],L)>.9 and cover(L,[c])>.9:twin=l;break
    if twin:
        log.append(('twin',nm,twin['n']))
        for k in('df','se','st','sf','wt','dog','src'):twin[k]=d[k]
        twin['alt']=list(dict.fromkeys((twin.get('alt') or [])+[nm]+alt))
        if d['fl'] and not twin.get('fl'):twin['fl']=d['fl']
        continue
    geo[d['id']]=dict(lines=G,km=d['km'],bbox=d['bbox']);new.append((d,[c]))
al=loc+new
for l,_ in al:
    if l['id'] in REN:l['alt']=list(dict.fromkeys((l.get('alt') or [])+[l['n']]));l['n']=REN[l['id']]
NOT={2142320:'private test',4179429:'private itinerary',15066345:'private itinerary',15350065:'vehicle road',1293248:'vehicle road'}
for l,_ in al:
    if l['id'] in NOT:log.append(('notrail',l['n'],l['km'],NOT[l['id']]))
al=[x for x in al if x[0]['id'] not in NOT]
OWN={1281833:'דרך על שם ראש ממשלת קנדה ג׳ון דיפנבייקר, לאורך רכס המשלטים.',1282706:'הדרך העוקפת שבה עברו כוחות ואספקה לירושלים הנצורה במלחמת העצמאות.',1348956:'דרך נוף ביער הנשיא, ולאורכה מוצבים פסלים.',1397878:'שביל נוף סביב פסגת הר איתן.',1534064:'קניון ברמת ברק שבערבה, עם מפלים ונקיקים. אחרי שיטפון נשארים בו גבי מים.',1695377:'שביל לאורך מעיינות, עם נוף לעמק שורק.',2204587:'מסלול קצר לאורך חלק מנחל ראש פינה.',2504605:'נחל אכזב בשמורת נחל שורק, ממערב להר גיורא. נקרא על שם עצי הקטלב שגדלים בו.',2747463:'דרך נוף לאורך נחל הבשור, עם נקודות עצירה בדרך.',14234104:'השביל מקיף את מושב אמירים, משער הכניסה למצפה מנחם וחזרה, ובדרך כמה תצפיות.',15977050:'שביל סלול שמקיף את יער שמשית.',17248646:'שביל כמעט מישורי, רובו מוצל, עם נוף לתבור. בדרך שולחנות וספסלים.',17465162:'השביל מקיף את קיבוץ דליה, ומשפחות הקיבוץ מטפחות אותו.',21225151:'מתחילים ליד בית העלמין של עין השופט, עוברים בזהורה עד נחל גחר וחוזרים.',15681832:'השביל מקיף את רעננה, ומחולק ל־8 מקטעים.',6436605:'השביל מקיף את בית החולים הדסה עין כרם.'}
for l,_ in al:
    l.pop('d',None);l.pop('w',None)
    if l['id'] in OWN:l['d']=OWN[l['id']]
    if l['id']==6130576:l['sf']='צריך תיאום ביטחוני לפני היציאה.'
# two routes never share one name
by=defaultdict(list)
for l,_ in al:by[l['n']].append(l)
for n,g in by.items():
    if len(g)<2:continue
    a,b=sorted(g,key=lambda l:l['km'])
    if a['rt']!=b['rt']:
        x=a if a['rt'] else b;x['alt']=[n]+(x.get('alt') or []);x['n']=n+', מסלול מעגלי'
    else:
        dy=(a['c'][1]-b['c'][1]);dx=(a['c'][0]-b['c'][0])*.85
        if max(abs(dx),abs(dy))>.03 and abs(dy)>abs(dx):w=('צפון','דרום') if dy>0 else ('דרום','צפון')
        elif abs(dx)>.03:w=('מזרח','מערב') if dx>0 else ('מערב','מזרח')
        else:w=('המסלול הקצר','המסלול הארוך')
        for l,z in((a,w[0]),(b,w[1])):l['alt']=[n]+(l.get('alt') or []);l['n']=n+', '+z
print([ (l['n'],l['km']) for g in by.values() if len(g)>1 for l in g])
print(Counter(l['reg'] for l,_ in al));print([(l['n'],l['reg']) for l,_ in al if l['reg'] in('deadsea','arava','coast')])
# other ways to walk the same place: loop <-> one way
for l,L in al:
    o=[]
    for k,K_ in al:
        if k is l or not(k['bbox'][0]<l['bbox'][2] and k['bbox'][2]>l['bbox'][0] and k['bbox'][1]<l['bbox'][3] and k['bbox'][3]>l['bbox'][1]):continue
        s=max(cover(L,K_)*l['km'],0)
        if s>=.4*min(l['km'],k['km']) and s>.8:o.append((s,k))
    l['var']=[f"osm-{k['id']}" for s,k in sorted(o,key=lambda x:-x[0])[:3]] or None
for x in log:
    if x[0] not in('short',):print(x)
print('new',len(new),'all',len(al),'with flow',sum(bool(l['fl']) for l,_ in al),'var',sum(bool(l['var']) for l,_ in al))
for l,_ in new:print(l['id'],l['n'],l['km'],l['gain'],l['df'],l['reg'],'loop' if l['rt'] else 'line',l['fl'],l['st'],l['var'])
json.dump(dict(local=[l for l,_ in al],geo=geo,log=log),open('final.json','w'),ensure_ascii=False)
# ---- into the repository
RP='../../'
PH=json.load(open(RP+'data/photos.json'))
prov={}
for l,_ in al:
    s=l.pop('src',None)
    if s:
        i=int(s.split('/')[-1]);prov[str(l['id'])]=dict(name=l['n'],checkedAgainst=s,publishedKm=float(LST[i][5]),measuredKm=l['km'])
    if str(l['id']) in PH:l['photo']=PH[str(l['id'])]
    for k in [k for k,v in l.items() if v is None or v==[] or k in('col','img','dup') and not v]:l.pop(k)
G2={}
long=[]
for t in A['trails']:
    if t['id']=='osm-11123868':continue
    t=dict(t);r=t['osm']['id'];t['osm']={k:v for k,v in t['osm'].items() if k!='tags'};t['sources']=[]
    if t['id']=='jerusalem-trail':pass
    long.append(t)
T={t['id']:t for t in long}
t=T['yam-le-yam']  # published from Achziv to the Kinneret; the mapped line runs the other way
t['lines']=[l[::-1] for l in t['lines'][::-1]];t['start'],t['end']=t['end'],t['start']
h=t['hgt']=dict(t['hgt']);h['p']=h['p'][::-1];h['gain'],h['loss']=h['loss'],h['gain'];t['gainEstimate']=h['gain']
for s_ in t['segments']:
    s_['lines']=t['lines']
t=T['jerusalem-trail'];t['startKind']='access'
for i in('gospel-trail','osm-2193374','osm-19769351'):T[i]['end']=None
T['gospel-trail']['official'].update(circular=False);T['osm-6148296']['official'].update(circular=True);T['osm-3734116']['official'].update(circular=True);T['osm-6991124']['official'].update(circular=True)
for t in long:
    for k in('wiki','description','segmentsNote'):t[k]=None
    for k in('distanceNote','segmentsNote','elevationNote'):t['official'].pop(k,None)
PART={'gospel-trail':(62,None),'osm-17752845':(240,'שביל הים עדיין נפתח בהדרגה, ורק חלק מהמקטעים מסומנים.'),'osm-6991124':(42,None),'osm-19769351':(120,'שביל בית הכרם עדיין לא נפתח כולו.'),'sovev-kinneret':(65,'השביל עדיין לא רצוף סביב כל הכנרת.')}
for t in long:
    if t['id'] in PART:
        of,n=PART[t['id']];t['partial']=dict(mapped=round(t['computedKm']),of=of,**({'note':n} if n else {}))
os.makedirs(RP+'data/compiled',exist_ok=True)
D0=dict(compact=1)
w=lambda f,o:open(RP+f,'w').write(json.dumps(o,ensure_ascii=False,separators=(',',':')))
w('data/compiled/trails.json',dict(demo=False,version='2026-12-22',report=dict(ok=True,generatedAt='2026-12-22'),trails=long,local=[l for l,_ in al]))
w('data/compiled/geo.json',geo)
open(RP+'data/compiled/checked.json','w').write(json.dumps(dict(sources=prov,removed=[dict(name=x[1],km=x[2] if len(x)>2 else None,why={'short':'under half an hour of walking','js':'inside Judea and Samaria'}[x[0]]) for x in log if x[0] in('short','js')]+[dict(name=x[1],km=x[2],why=x[3]) for x in log if x[0]=='notrail']+[dict(name='שביל גולני',km=1156,why='runs partly inside Judea and Samaria, and long parts are not mapped')]),ensure_ascii=False,indent=1))

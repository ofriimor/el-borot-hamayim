"""Fourth round: marked trails that the map holds without a name, named after what they pass; circular walks joined from marked trails."""
import io,contextlib,sys
AVV=sys.argv[1:];sys.argv=['x']
with contextlib.redirect_stdout(io.StringIO()):
    from sel5 import *
    exec(open('final.py').read().split("geo={};loc=[]")[0])
    from rt4 import *
    from m2 import *
import core
from core import *
JS,GZ=core.JS,core.GZ
from shapely.geometry import Polygon
D=json.load(open(RP+'data/compiled/trails.json'));GEO=json.load(open(RP+'data/compiled/geo.json'));CK=json.load(open(RP+'data/compiled/checked.json'))
MKS={'black':('שחור','#2A2F31'),'green':('ירוק','#4E8A3E'),'red':('אדום','#DA525D'),'blue':('כחול','#3E7CB1')}
DRY='קחו הרבה מים.';FLOOD='אין לצאת כשיש חשש לשיטפון.';FIRE='לפי המפה, המסלול עובר בשטח אימונים של צה״ל. בודקים לפני שיוצאים, ולא נכנסים לשטח אש בלי תיאום ואישור מראש, גם בשבת ובחג.'
END='הקצה השני רחוק מכביש: חוזרים באותה דרך או ממשיכים בשביל אחר.';CAR='נדרש רכב בנקודת הסיום או חזרה באותה דרך.'
out=[];why=Counter();bad=[]
def fire(c):
    l=LineString(c);return [MILB[i][0] for i in MBT.query(l) if MILB[i][1].intersects(l) and l.intersection(MILB[i][1]).length*105>.05]
def add(id,n,alt,line,loop,fl,src,pub=None,df=None,se=None,st=None,sf='',wt=None,dog=None,endroad=True,col=None):
    c=dedup(line);l=LineString(c);h=hgt([c]);km=round(lkm(c),2)
    if loop and hv(c[0],c[-1])>.01:loop=hv(c[0],c[-1])<.6
    assert not ins(c),n
    if km*15+h['gain']/10<29.5:why['short']+=1;return
    if loop:
        P=dens(c,.03);q=cKDTree([(x*.85,y) for x,y in P]);k=len(P)
        re_=sum(any(abs(i-j)>12 and k-abs(i-j)>12 for j in q.query_ball_point((P[i][0]*.85,P[i][1]),.012/111.2)) for i in range(k))/k
        if re_>.6:loop=False;sf=(sf+' הולכים עד הסוף וחוזרים באותה דרך.').strip();print('BACK',n,round(re_,2))
        elif re_>.25:print('part',n,round(re_,2))
    m=fire(c)
    if 'danger_area' in m or any(x not in('training_area','range',None) for x in m):why['mil']+=1;return bad.append((n,m))
    g=[[r5(x) for x in rdp(c,2.5)]];reg=regionOf(bb(g));w=sum(s for _,s in wadis(c));t=[x for x in [sf.strip()] if x]
    if not loop and hv(c[0],c[-1])>.12:
        if not endroad:t.append(END)
        elif 'רכב' not in sf:t.append(CAR)
    if m:t.append(FIRE)
    if w>.25 and 'שיטפון' not in sf:t.append(FLOOD)
    if reg in('negev','arava','deadsea') and 'מים' not in sf:t.append(DRY)
    fl=[[a,round(b,2)] for a,b in fl] if fl else None
    if fl:
        fl=[[a if a in FOUR else None,b] for a,b in fl]
        z=[]
        for a,b in fl:
            if z and z[-1][0]==a:z[-1][1]=round(z[-1][1]+b,2)
            else:z.append([a,b])
        fl=z;s=sum(b for _,b in fl);fl=[[a,round(b*km/s,2)] for a,b in fl]
        if sum(b for a,b in fl if a is None)>.35*km or len(fl)>14:fl=None
    d=dict(id=id,n=n,alt=alt,c=r5(c[0]),sk='start',e=None if loop or hv(c[0],c[-1])<.12 else r5(c[-1]),km=km,gaps=0,rt=1 if loop else 0,mk=dict(s=['#FFFFFF',MKS[col][1],'#FFFFFF'],he=f'לבן-{MKS[col][0]}-לבן') if col in MKS else None,shape=[[r5(x) for x in rdp(c,25)]],bbox=bb(g),gain=h['gain'],reg=reg,hgt=h,fl=fl,df=df,se=se,st=st,sf=' '.join(t) or None,wt=wt,dog=dog)
    for k in[k for k,v in d.items() if v is None or v==[]]:d.pop(k)
    out.append(d);GEO[str(id)]=dict(lines=g,km=km,bbox=d['bbox']);CK['sources'][str(id)]=dict(name=n,checkedAgainst=src,publishedKm=pub,measuredKm=km);return d
W3=['סתיו','חורף','אביב'];ALL=['כל השנה']
# the wadi, as the circle it is walked
m=build('jorem',[22,18,15,14,13,12,'P8',22]);old=next(l for l in D['local'] if l['id']==7127257);D['local'].remove(old)
add(7127257,"ואדי אל ג'ורם",['ואדי ג׳ורם','ואדי ג׳ורום','ואדי אל ג׳ורום','נחל ג׳ורם','ואדי אל ג׳ורם ממנחמיה','מצפה אלות'],m['line'],True,m['flow'],'https://www.openstreetmap.org/relation/7127257',7.5,None,['חורף','אביב'],'מנחמיה','עולים בוואדי ויורדים בשביל האדום. בוואדי יש סולמות ויתדות, והסלע חלק אחרי גשם. קחו בחשבון 4 עד 6 שעות. '+FLOOD)
CU=dict(karkom=('הר כרכום',['הר כרכום, מסלול מעגלי','כרכום'],W3,None),vardit=('קניון ורדית',['נחל ורדית','קניון ורדית מעגלי'],W3,None),bokek=('נחל בוקק ועין נואית',['נחל בוקק','עין נואית','עין בוקק'],W3,None),
ofir=('מצפה אופיר ומצפה בני דויטש',['מצפה אופיר','מצפה בני דויטש'],None,None),dunes=('חולות ניצנים',['דיונות ניצנים','שמורת חולות ניצנים','פארק ניצנים'],W3,None),havarim=('חווארי מצדה',['חוורי מצדה','חווארים מצדה'],W3,2.5),
elazar=('סביב מצדה, בדרך המצור',['סובב מצדה','דרך המצור','מצדה','מחנות המצור הרומי'],W3,None),saul=('הר שאול וכתף שאול',['הר שאול','כתף שאול','גלבוע'],None,None),
yizrael=('תל יזרעאל ועין יזרעאל',['תל יזרעאל','עין יזרעאל'],None,None),cliff=('שמורת חוף השרון',['מצוק געש','חוף השרון','מצוק הכורכר'],None,None),pura=('שמורת פורה',['פורה','כלניות בפורה'],['חורף','אביב'],None),kamon=('הר כמון, מסלול מעגלי',['הר כמון'],None,None),
rosh=('מאכזיב לראש הנקרה',['טיילת ראש הנקרה','חוף אכזיב'],None,None),mamsh=('סובב ממשית',['ממשית','ממפיס','גן לאומי ממשית'],W3,2.5))
for k,(n,alt,se,pub) in CU.items():
    w,p=SPEC[k];m=build(w,p);line=m['line'];fl=m['flow']
    if k=='vardit':m=build('vardit',[(35.0286161,30.347593),8,'P0',7,8,(35.0286161,30.347593)]);line,fl=m['line'],m['flow']
    a,b=road(line[0])[0],road(line[-1])[0]
    if b<a-.1 and not m['loop']:line=line[::-1];fl=fl[::-1];a,b=b,a
    if m['loop'] or k=='vardit':
        nm='' 
    ld=round(a,2);far='תחילת המסלול רחוקה מכביש סלול, ומגיעים אליה בדרך עפר. ' if a>.8 else '';x=add('r_'+k,n,alt,line,m['loop'] or k=='vardit',fl,'https://www.openstreetmap.org/',pub,se=se,endroad=b<.6,sf=far+('הכניסה לגן הלאומי בתשלום.' if k=='mamsh' else 'אל תיכנסו למערת הקמח לפני שבדקתם ברשות הטבע והגנים שהיא פתוחה.' if k=='kemah2' else ''))
    print(k,n,x and x['km'],'road',ld,round(b,2),x and x.get('sf'),x and x.get('fl'))
sn=build('masada',[(35.3622343,31.312098),(35.3596832,31.314359),(35.354925,31.3166081),(35.3547316,31.3165319)])['line'];ws=[sn]
x=add('r_nahash','שביל הנחש למצדה',['שביל הנחש','מצדה'],[tuple(p) for p in sn],False,None,'https://www.openstreetmap.org/way/97602598',None,None,W3,'הכניסה המזרחית למצדה',sf='הכניסה לגן הלאומי בתשלום. בדקו שעות כניסה לפני שיוצאים. חוזרים באותה דרך או ברכבל. אין צל, צאו מוקדם וקחו הרבה מים.');print(x['km'],x['gain'],x['sf'])
S4=pickle.load(open('sel4.pkl','rb'))
NK={16:('קרן עין גב',['קרן עין גב, ממצפה אופיר'],None),246:('חוצה פלגי דן',['פלגי הדן','קיבוץ דן'],'הולכים בתוך המים.'),108:('נחל גלים',['נחל גלים, מהאוניברסיטה לטירת כרמל'],None),276:('מנחל שלף לבת שלמה',['נחל שלף','בת שלמה'],None),319:('מעלה צרויה, מעלה איסיים ונחל ערוגות',['מעלה צרויה','מעלה איסיים'],'יום ארוך ותלול. הכניסה לשמורה בתשלום. בדקו שעות כניסה לפני שיוצאים.'),
176:('נחל צפית, מסלול קצר',['נחל צפית'],None),218:('נחל דימונה',['נחל דימונה, מסלול מעגלי'],None),261:('נחל פרס, מסלול קצר',['נחל פרס'],None),170:('עין סהרונים ופרסת נקרות',['עין סהרונים','פרסת נקרות'],None),178:('גב ימין',['גבי ימין','מישור ימין'],None),
222:('הר אמיר ועמודי עמרם',['הר אמיר','עמודי עמרם'],None),200:('הר רמון',[],None),202:('משפת המכתש למנסרה',['המנסרה','מצפה רמון'],None),213:('נחל חצץ וההר הקטום',['נחל חצץ','ההר הקטום'],None)}
GR={'קל':'easy','בינוני':'moderate','מיטיבי לכת':'very-difficult'}
for i,(n,alt,sf) in NK.items():
    m=S4[i]['m'];p=page(i);s=(p['sea'] or '').split('|');ft=p['feat'];P_=set(m['pub']);X={a for a,_ in m['flow']}&FOUR
    st=p['start'];st=None if not st or len(st)>=60 or 'שת״פ' in st else re.sub(r'כ- ?(?=\d)','כ־',q2(st)).replace(' - ','–').replace('- ',', ').replace('מז׳','מזרחית').replace('171 5.5','171, 5.5').replace('שדה-בוקר','שדה בוקר').replace(', פסל סביבתי',', ליד הפסל הסביבתי').replace('ק״מ דרומית','כק״מ דרומית')
    sf=sf or ''
    if 'לא מסומן' in ft:sf=(sf+' הדרך לא מסומנת לכל אורכה. נווטו עם מפה.').strip()
    pub=float(p['km'].split()[0]);ok=abs(pub-m['tkm'])<.07*pub
    x=add(f'h{i}',n,alt,m['line'],m['loop'],m['flow'] if not P_ or X==P_ else None,f'https://www.nakeb.co.il/hike/{i}',pub,GR.get(p['dif']) if ok else None,[y for y in s if y in('חורף','סתיו','אביב','קיץ')] if len(s)<4 else ALL,st,sf,1 if any('אפשרות כניסה למים' in y for y in ft) else 0,0 if any('לא מתאים לכלבים' in y for y in ft) else 1 if any('מתאים לכלבים' in y for y in ft) else None,road(m['line'][-1])[0]<.6)
    print(i,x and (x['n'],x['km'],x.get('st'),x.get('sf'),x.get('fl')))
K=json.load(open('../tl/kk2.json'));Rk=pickle.load(open('kk.pkl','rb'))
for i,n,alt,st,sf in((40,'נחל נטוף ביער בן שמן',['נחל נטוף','מצפה מודיעין','יער בן שמן'],'מצפה מודיעין',''),(55,'מצפור בר יהודה בכרמל',['מצפור בר יהודה'],None,'')):
    m=Rk[90000+i];k=K[i];x=add(f'k9{i:03d}',n,alt,m['line'],m['loop'],m['flow'],k['url'],float(re.search(r'[\d.]+',k['m']['km'])[0]),'easy',ALL if 'כל' in k['m']['sea'] else None,st,sf,endroad=road(m['line'][-1])[0]<.6);print(i,x and (x['n'],x['km'],x.get('sf')))
# unnamed marked trails
DROP={19769351,3929960,4253344,12605943,3724596,4138838,2810497,18331964,18318188,4738531,15350065,15582430,13855821,7361367,12605944 if 0 else 0}
REN={10025281:'ממערת הקולונל לתצפית הר סדום',2437004:'תצפית הכפתור בהר סדום',3263315:'נחל אלכסנדר, ממצפור ויקר למפלון',1356552:'מצפה אלות',7128415:'מעיינות אבליים',10736319:'מצפה עשהאל',6529489:'מצפור מושקו רום',14212018:'מצפה הוד',6173545:'הר אדיר',3640193:'הר כפיר',5275320:'נחל חווארים עליון'}
OK=pickle.load(open('sel5.pkl','rb'))
def key(s):return re.sub(r'^(הר|נחל|עין|מצפה|מצפור|תצפית|מערת|בריכות|חניון לילה) ','',s)
N0=core.N
DROP|={int(t['id'][4:]) for t in D['trails'] if t['id'].startswith('osm-') and t['id'][4:].isdigit()}
have={t['nameHe'] for t in D['trails']}|{l['n'] for l in D['local']}|{l['n'] for l in out}
acc=cKDTree([(x*.85,y) for l in D['local']+out for L in GEO[str(l['id'])]['lines'] for x,y in dens(L,.05)]);loc=[]
def cv(c,t):return float((t.query([(x*.85,y) for x,y in dens(c,.05)])[0]*111.2<.05).mean())
for o in sorted(OK,key=lambda o:o['km']):
    r=o['r'];n=REN.get(r,o['name'])
    if r in DROP:why['name']+=1;continue
    if not o['endroad'] and o['km']>9:why['far']+=1;continue
    if cv(o['c'],acc)>.55:why['cov']+=1;continue
    if loc and max(cv(o['c'],t) for t in loc)>.55:why['cov2']+=1;continue
    ty=Counter();tot=0;ng=0
    for w in ways_of(r):
        w=w[0];t=W[w]['t'];k=lkm([N0[q][:2] for q in W[w]['n'] if q in N0]) if w in W else 0
        ty[t.get('highway')]+=k;tot+=k
        if t.get('access') in('no','private','military') or t.get('foot') in('no','private'):ng+=k
    pv=sum(ty[x] for x in('trunk','primary','secondary','tertiary','unclassified','residential','service'))/(tot or 1)
    if pv>.3:why['road']+=1;continue
    if ng>.05:why['private']+=1;bad.append((n,'private',round(ng,2)));continue
    q=re.match(r'(\S+ \S+(?: \S+)?) ו(.+)$',n)
    if q and key(q[1])==key(q[2]):n=q[1]
    n=re.sub(r'^(נחל \S+) ל(?=חניון|עין|בריכת|מפל|מרפסת|ראש)',r'\1, עד ',n)
    if n in have or 'חניון לילה' in n and n.startswith('מחניון') and 0:why['dup']+=1;continue
    have.add(n);al_=[x[1] for x in o['P'] if W8[x[2]]>=2 and not re.search('גלעד קאן|יציאה|אלקסנדר|ביטמן|הגשר|בגין',x[1]) and x[1] not in n][:3]+[w for w,s in o['w'] if s>=.3 and w not in n][:1]
    if add(r,n,[q2(x) for x in dict.fromkeys(al_)],o['c'],o['loop'],[[o['col'],o['km']]] if o['col'] in MKS else None,f'https://www.openstreetmap.org/relation/{r}',endroad=o['endroad'],col=o['col']):loc.append(cKDTree([(x*.85,y) for x,y in dens(o['c'],.05)]))
print(why,bad,len(out),tot)
exec(open('new3.py').read().split("from scipy.spatial import cKDTree\n")[1].split("ids={l['id']")[0])
def cover(a,b):
    return _c(a,T(b))
_t={}
def T(l):
    k=str(l['id'])
    if k not in _t:_t[k]=cKDTree([(x*.85,y) for L in GEO[k]['lines'] for x,y in dens(L,.02)])
    return _t[k]
def _c(a,t):return float((t.query([(x*.85,y) for L in GEO[str(a['id'])]['lines'] for x,y in dens(L,.02)])[0]*111.2<.03).mean())
ids={l['id'] for l in out};al=D['local']+out;nn=Counter(l['n'] for l in al);print('DUP',[k for k,v in nn.items() if v>1])
for l in al:
    o=[]
    for k in al:
        if k is l or(l['id'] not in ids and k['id'] not in ids) or not(k['bbox'][0]<l['bbox'][2] and k['bbox'][2]>l['bbox'][0] and k['bbox'][1]<l['bbox'][3] and k['bbox'][3]>l['bbox'][1]):continue
        s=cover(l,k)*l['km']
        if s>.8*min(l['km'],k['km']) and l['id'] in ids and cover(l,k)>.8 and cover(k,l)>.8:print('SAME?',l['id'],l['n'],l['km'],'|',k['id'],k['n'],k['km'])
        if s>=.4*min(l['km'],k['km']) and s>.8:o.append((s,k))
    if o:l['var']=list(dict.fromkeys(list(l.get('var') or [])+[f"osm-{k['id']}" for s,k in sorted(o,key=lambda x:-x[0])]))[:3]

o_=[]
for l in D['local']:
    m=[x for L in GEO[str(l['id'])]['lines'] if len(L)>1 for x in fire(L)]
    if m and not re.search('שטח אש|צה״ל|ביטחוני',l.get('sf') or '') and m!=[None]:
        l['sf']=((l.get('sf') or '')+' '+FIRE).strip() if sum(LineString(L).intersection(MILB[i][1]).length*105 for L in GEO[str(l['id'])]['lines'] if len(L)>1 for i in MBT.query(LineString(L)))>.2 else l.get('sf')
        if not l['sf']:l.pop('sf')
        o_.append((l['id'],l['n'],l['km'],m,round(sum(lkm(list(z.coords)) for L in GEO[str(l['id'])]['lines'] if len(L)>1 for i in MBT.query(LineString(L)) for q in [LineString(L).intersection(MILB[i][1])] for z in getattr(q,'geoms',[q]) if z.geom_type=='LineString' and not z.is_empty),2)))
print('OLDFIRE',len(o_));[print(x) for x in o_]
D['local']=al;D['version']='2026-12-26';print(len(out),len(al),Counter(l['reg'] for l in out))
pickle.dump((out,D,GEO,CK),open('more.pkl','wb'))
if AVV:
    w=lambda f,o,**k:open(RP+f,'w').write(json.dumps(o,ensure_ascii=False,**k))
    CK['removed']=[r for r in CK['removed'] if r['name'] not in {l['n'] for l in out}]
    w('data/compiled/trails.json',D,separators=(',',':'));w('data/compiled/geo.json',GEO,separators=(',',':'));w('data/compiled/checked.json',CK,indent=1)

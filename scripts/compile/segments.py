"""Divides the long trails into segments a person can walk in a day, and measures each one.

Every segment is cut from the trail's own mapped line. Where a division was published it is used:
  Israel National Trail  the Society for the Protection of Nature's 56 segments (names, order, grades)
  Golan Trail            the trail's official segments (already in trails.json; their lines and ids stay)
  Ramon circuit          the eight published segments and their grades
  Sea to sea, Sanhedrin  the published days / sections
Elsewhere the trail is cut about a day apart, at a place a car can reach where there is one.
A published grade is kept only when the cut segment is as long as the published one (within 15%);
otherwise the app grades it from its own length and climb, like any day route.
Lengths and heights are measured here. What is on the way comes from the map, not from a text."""
import sys,json,os,re,glob,pickle
from core import *
RP=os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))+'/';SG=os.environ.get('SEG','../seg/')
E,M,H,V='easy','moderate','difficult','very-difficult'
O={}
def chain(k,r):
    if k not in O:O[k]=[cc(c) for c in chains(ways_of(r))]
    return O[k]
# (name, km along the mapped chains, published km, published grade, water in the published table)
INT=[('אנדרטת גולני בחרמון',0,12,M,1),('נחל הבניאס',11.7,24,E,1),('כפר גלעדי',36.6,21,E,1),('מצודת כ״ח',56.0,15,M,0),('דישון',70.2,19,M,1),('ברעם',79.8,15,M,1),('מירון',98.2,14,M,1),('נחל עמוד תחתון',110.7,18,H,1),('מגדל',121.2,15,H,1),('מושבת כנרת',144.44,25,E,1),('כפר קיש',165.75,23,H,1),('נוף הגליל',188.4,14,E,1),('מחלף המוביל',203.5,25,E,1),('יגור',229.4,17,M,1),('נחל אורן',247.3,15,E,1),('כרם מהר״ל',261.28,21,E,1),('בית חנניה',284.4,30,E,1),('חוף בית ינאי',316.2,19,E,1),('יקום',335.25,21,E,1),('שפך הירקון, תל אביב',356.4,28,E,1),('תל אפק',384.4,25,E,1),('מצפה מודיעין',410.3,19,E,1),('לטרון',428.4,28,M,1),('צובה',454.2,27,M,1),('צור הדסה',479.6,23,E,1),('עמק האלה',502.31,17,E,1),('בית גוברין',519.7,22,E,1),('תל קשת',541.35,26,E,0),('דבירה',567.8,16,E,1),('מיתר',583.8,22,M,1),('הר עמשא',606.2,21,E,1),('ערד',627.8,16,M,1),('ברכת צפירה',644.1,10,E,None),('מצדה',654.6,14,M,0),('עין בוקק',670.3,21,M,1),('מישור עמיעז',690.4,20,M,0),('נחל תמר',709.9,24,H,0),('מצפור המכתש הקטן',734.7,19,H,1),('מפעל אורון',754.7,19,V,1),('נחל עפרן',773.5,13,E,0),('חוד עקב',786.3,23,M,0),('נחל חווה',808.3,28,M,0),('מצפה רמון',835.1,22,H,1),('נחל גוונים',857.8,20,M,0),('גב חולית',875.9,19,M,0),('ספיר',895.6,16,E,1),('צוקים',910.5,17,M,1),('נחל ברק',924.9,29,H,None),('צומת ציחור',953.9,16,E,0),('צומת שיזפון',980.42,21,M,1),('שחרות',1000.8,18,H,1),('באר מילחן',1017.5,12,M,1),('פארק תמנע',1029.3,12,M,1),('נחל רחם, ליד באר אורה',1043.2,15,M,1),('קניון שחורת',1055.7,13,M,1),('הר יהורם',1066.2,14,H,1),('חוף אלמוג, אילת',1079.48,None,None,None)]
def run(names,ch=0,rev=False):
    """Consecutive boundaries on one chain -> [(from, to, [(chain,a,b)], publishedKm, grade)]"""
    return [(a[0],b[0],[(ch,a[1],b[1])],a[2] if len(a)>2 else None,a[3] if len(a)>3 else None) for a,b in zip(names,names[1:])]
END=1e9
SPEC={
 'yam-le-yam':(run([('חוף אכזיב',0),('מבצר אבירים',19.8),('חורבת חממה',38.9),('נחל עמוד עליון',52.5),('חוף גינוסר',END)])),
 'sovev-kinneret':[('חוף אמנון','טבריה',[(0,0,END)]),('טבריה','סכר דגניה',[(8,END,0),(7,0,END),(6,0,END),(5,0,END),(4,END,0),(3,END,0),(1,END,0)]),('סכר דגניה','חוף סוסיתא',[(2,END,14.8)]),('חוף סוסיתא','בקעת בית צידה',[(2,14.8,0)])],
 'jerusalem-trail':run([('הדסה עין כרם',0),('תיאטרון ירושלים',10.9),('כיכר ספרא',21.9),('מוצא',32.5),('הדסה עין כרם',END)]),
 'gospel-trail':[('הר הקפיצה, נצרת','מצפור הר תבור',[(0,0,END),(2,END,0),(6,0,9.0)]),('מצפור הר תבור','מחלף גולני',[(6,9.0,END)]),('מחלף גולני','ארבל',[(7,0,END),(9,0,END),(11,0,END)])],
 'osm-364191':run([('נצרת',0),('כפר כנא',14.1),('לביא',27.2),('ארבל',44.6),('כפר נחום',END)]),
 'osm-2193374':[('נחל דישון','כביש הצפון, ליד סאסא',[(0,END,0),(1,0,3.14)]),('כביש הצפון, ליד סאסא','חורפיש',[(1,3.14,END)]),('חורפיש','פקיעין',[(3,0,END)]),('פקיעין','כפר ורדים',[(4,END,0)])],
 'osm-3734116':run([('מרכז זיו',0),('מצפור סטלה מאריס',11.0),('נחל שיח',20.0),('רחוב מוצקין',30.6),('הר אלון',40.7),('מרכז זיו',END)]),
 'osm-6148296':[(a[0],b[0],L,a[1],a[2]) for (a,b,L) in [(('מצפה רמון',14.4,E),('חניון נחל ניצנה',),[(0,0,14.5)]),(('חניון נחל ניצנה',20.2,M),('בורות לוץ',),[(0,14.5,END)]),(('בורות לוץ',13.4,M),('חניון הר עידו',),[(1,0,END),(2,0,9.55)]),(('חניון הר עידו',14.9,V),('מפער פיטם',),[(2,9.55,24.05)]),(('מפער פיטם',14.4,V),('חניון נקרות מערב',),[(2,24.05,38.5)]),(('חניון נקרות מערב',14.1,V),('בארות',),[(2,38.5,END),(3,0,2.75)]),(('בארות',9.6,V),('חניון הר ארדון',),[(3,2.75,12.6)]),(('חניון הר ארדון',24.5,V),('מצפה רמון',),[(3,12.6,END)])]],
 'osm-6991124':[('תל באר שבע','שדרות צה״ל, צפון באר שבע',[(0,0,END)]),('תל באר שבע','פארק נחל באר שבע',[(1,0,END)]),('כביש 2357','כביש 25',[(2,0,END)])],
 'osm-7121629':run([('מצפור הגלבוע',0),('בית שאן, הכניסה המערבית',14.06),('כוכב הירדן',30.3),('חורבת סירין',42.5),('מנחמיה',53.1),('נווה אור',68.2),('כביש 90, צפון בית שאן',83.18),('כפר רופין',97.96),('טירת צבי',114.7),('עין נזם',124.4),('בית שאן',END)]),
 'osm-10816954':[(b,a,L) for a,b,L in [('טבריה','ארבל',[(0,13.4,0)]),('ארבל','לביא',[(0,28.5,13.4)]),('לביא','ציפורי',[(0,54.0,28.5)]),('ציפורי','יודפת',[(0,67.5,54.0)]),('יודפת','אושא',[(0,88.4,67.5)]),('אושא','בית שערים',[(0,END,88.4)])]][::-1],
 'osm-11518999':run([('הירקון, הוד השרון',0),('כפר סבא',12.1),('חרות',25.3),('קדימה־צורן',35.7),('פארק הטלוויזיה',48.6),('חוף בית ינאי',END)]),
 'osm-15787317':run([('צומת מגידו',0),('עין השופט',15.7),('רמת השופט',33.1),('רמות מנשה, המערב',41.15),('גלעד',52.6),('צומת מגידו',END)]),
 'osm-17752845':run([('ראש הנקרה',0),('נהריה',11.5),('עכו',END)])+run([('חוף הכרמל, חיפה',0),('עתלית',13.9),('חוף דור',26.4),('קיסריה',END)],1),
 'osm-19769351':[('כרמיאל','כמון',[(0,0,END),(1,0,10.59)]),('כמון','סלמה',[(1,10.59,END)]),('חמדון','בקעת בית נטופה',[(2,0,END)])],
}
def cut(l,a,b):
    c=[0]
    for p,q in zip(l,l[1:]):c.append(c[-1]+hv(p,q))
    L=c[-1];a=min(a,L);b=min(b,L);rev=a>b
    if rev:a,b=b,a
    def at(x):
        i=max(0,min(len(c)-2,__import__('bisect').bisect_right(c,x)-1));t=(x-c[i])/(c[i+1]-c[i]) if c[i+1]>c[i] else 0
        return (l[i][0]+(l[i+1][0]-l[i][0])*t,l[i][1]+(l[i+1][1]-l[i][1])*t)
    o=[at(a)]+[l[i] for i in range(len(l)) if a+.0005<c[i]<b-.0005]+[at(b)]
    return o[::-1] if rev else o
def join(ls,g=.12):
    o=[]
    for l in ls:
        if lkm(l)<.05:continue
        if o and hv(o[-1][-1],l[0])<g:o[-1]=o[-1]+l
        else:o.append(l)
    return o
r5=lambda p:[round(p[0],5),round(p[1],5)]
def ded(c):
    o=[c[0]]
    for p in c[1:]:
        if p!=o[-1]:o.append(p)
    return o
def bb(L):
    x=[p[0] for l in L for p in l];y=[p[1] for l in L for p in l];return [round(min(x),5),round(min(y),5),round(max(x),5),round(max(y),5)]
def regionOf(b):
    lon,lat=(b[0]+b[2])/2,(b[1]+b[3])/2
    if lat>32.7 and lon>35.62 or lat>33.15 and lon>35.57:return 'golan'
    if 32.53<lat<32.86 and 34.9<lon<35.13:return 'galilee'
    if lat>32.75:return 'galilee'
    if lat>32.3 and lon>=35.05:return 'valleys'
    if lat>31.0 and lon>35.2 and lat<31.75:return 'deadsea'
    if lat>31.85 and lon<35.05:return 'shfela' if lon>34.87 and lat<32.0 else 'coast'
    if lat>31.6 and lon>=35.0:return 'jerusalem'
    if lat>31.15:return 'shfela'
    if lon>35.1 and lat<30.75 or lat<30.05:return 'arava'
    return 'negev'
# ---- what is on the way
P=[]
for f in glob.glob(SG+'poi/*.json'):P+=json.load(open(f))
P=[p for p in P if p[0]!='road'];PX=np.array([[p[3],p[4]] for p in P])
KIND={('natural','spring'):('spring',.12,4),('natural','waterhole'):('pool',.15,4),('waterway','waterfall'):('fall',.12,4),('natural','peak'):('peak',.12,3),('natural','cave_entrance'):('cave',.08,2),('natural','beach'):('beach',.2,2),('tourism','viewpoint'):('view',.1,4),('tourism','camp_site'):('camp',.35,5),('tourism','museum'):('museum',.12,2),('historic','archaeological_site'):('site',.15,3),('historic','castle'):('site',.25,5),('historic','fort'):('site',.2,4),('historic','ruins'):('site',.08,1),('historic','aqueduct'):('site',.08,2),('historic','monastery'):('site',.2,3)}
HE=re.compile('[א-ת]{2}')
def pois(L):
    D=[];s=0
    for l in L:
        d=dens(l,.02);k=[0]
        for a,b in zip(d,d[1:]):k.append(k[-1]+hv(a,b))
        D+=[(x,y,s+z) for (x,y),z in zip(d,k)];s+=k[-1]
    A=np.array(D);b=(A[:,0].min()-.005,A[:,1].min()-.005,A[:,0].max()+.005,A[:,1].max()+.005)
    I=np.where((PX[:,0]>b[0])&(PX[:,0]<b[2])&(PX[:,1]>b[1])&(PX[:,1]<b[3]))[0];K=math.cos(math.radians(A[0,1]));o=[];w=[];pk=[]
    for i in I:
        p=P[i];r=np.hypot((A[:,0]-p[3])*K,A[:,1]-p[4])*111.195;j=int(r.argmin());d=float(r[j]);km=round(float(A[j,2]),1);t=p[5] if isinstance(p[5],dict) else {}
        if p[1]=='drinking_water' and d<.1 and t.get('disused')!='yes':w.append(km)
        z=KIND.get((p[0],p[1]));n=re.sub(r'\s+',' ',p[2]).strip().replace('"','״').replace("'",'׳').replace('מצודת כח','מצודת כ״ח')
        if not z or d>z[1] or not HE.search(n) or len(n)>34 or re.search(r'\d{3}|לא רשמי|פרטי|שביל ישראל|אבן דרך|^(מערה|מעיין|תצפית|חורבה|קבר|בית בד|מערת קבורה)$|טחנת קמח$|פילבוקס|בונקר|^(מבנה פינתי|פתח גיחה|קו K|חווה|סביל|חפירות|רוגם|סדקים|כבשן סיד|גת|טחנה|התיאטרון|מאגר מים|מפלון|ספלולים|תצפית הספסל|רחבת מאורו אוסטרליץ|מגדל שמירה ממלוכי)$|גשר מעל|צינורות הזנת|זולה|הפינה של|קאפו|נתני.ה|כלבים|קרוואנים|מוזיאון גוש|על התפר|הדרכים א',n):continue
        if z[0]=='camp' and not re.search('חניון|קמפינג|אתר לילה|לילה|חוף',n):continue
        o.append((z[2]-d*4,z[0],n,km))
    o.sort(reverse=True);keep=[]
    for s_,k,n,km in o:
        if len(keep)>=9:break
        if any(n==m or n in m or m in n for _,m,_ in keep) or any(abs(km-x)<.25 for _,_,x in keep):continue
        keep.append((k,n,km))
    tap=[]
    for x in sorted(w):
        if not tap or x-tap[-1]>1.5:tap.append(x)
    if len(tap)<=5:
        for x in tap:keep.append(('water','',x))
    keep.sort(key=lambda x:x[2]);return [list(x) for x in keep],len(tap)
D=json.load(open(RP+'data/compiled/trails.json'));G=json.load(open(RP+'data/compiled/geo.json'));T={t['id']:t for t in D['trails']};REP=[]
for t in T.values():
    for s in t['segments']:s['nameHe']=s['nameHe'].replace('"','״')
T['jerusalem-trail']['official'].update(circular=True,start='הדסה עין כרם');T['jerusalem-trail']['end']=None

OLD={k:v for k,v in G.items() if not str(k).startswith('seg-')};G=OLD
def make(t,n,name,L,off=None,gr=None,keepid=None,a=None,b=None,water=None):
    L=[ded(l) for l in L];km=sum(map(lkm,L));h=hgt(L);w,taps=pois(L);w=[x for x in w if not(x[0]=='camp' and x[2]<.2 and a and x[1].replace('חניון לילה ','') in a)];ok=off and abs(km-off)/off<.15
    sid=keepid or f"{t['id']}-s{n}";G['seg-'+sid]=dict(lines=[[r5(p) for p in rdp(l,2.5)] for l in L],km=round(km,2),bbox=bb(L))
    s=dict(id=sid,n=n,nameHe=name,difficulty=gr if (ok or keepid) else None,difficultyNote=None,officialKm=None,computedKm=round(km,2),lines=[ded([r5(p) for p in rdp(l,12)]) for l in L],bbox=bb(L),geometrySource='split-at-boundaries',kmQuality='geometry',hgt=h,region=regionOf(bb(L)) if t['region']=='national' else t['region'],taps=taps,from_=a,to=b,way=w)
    s['from']=s.pop('from_');
    note=[]
    if t['id']=='israel-national-trail' and L[0][0][1]<31.35 or t['id']=='osm-6148296':note.append('במדבר לא מטיילים בקיץ, ולא יורדים לנחלים כשצפוי גשם.')
    if water==0 and not taps:note.append('אין מים לאורך המקטע, לוקחים הכול מההתחלה.')
    if note:s['safety']=' '.join(note)
    REP.append((t['nameHe'],n,name,round(km,1),off,gr if ok or keepid else ('~' if gr else ''),h['gain'],h['loss'],s['region'],len(L),taps,w));return s
m=lambda n:'מ'+n
nm=lambda a,b:f'{m(a)} ל{b[1:] if b.startswith("ה") and False else b}'
for k,t in T.items():
    if k=='golan-trail':
        l=chain(k,t['osm']['id'])[0][::-1];c=[0]
        for p,q in zip(l,l[1:]):c.append(c[-1]+hv(p,q))
        S=[]
        def pos(p):
            j=min(range(len(l)),key=lambda i:hv(l[i],p));return c[j],hv(l[j],p)
        cuts=[0]+[pos(s['lines'][0][0])[0] for s in t['segments'][1:]]+[c[-1]]
        for s,x,y in zip(t['segments'],cuts,cuts[1:]):
            a,b=re.match(r'מ(?:־|-)?(.+?) ל(.+)$',s['nameHe']).groups();z=make(t,s['n'],s['nameHe'],[cut(l,x,y)],None,s['difficulty'],s['id'],a,b);z['photo']=s.get('photo');S.append(z)
        t['segments']=S
    elif k=='israel-national-trail':
        cs=chain(k,t['osm']['id']);l=cs[0]+cs[1];S=[]
        for n,(a,b) in enumerate(zip(INT,INT[1:]),1):S.append(make(t,n,nm(a[0],b[0]),[cut(l,a[1],b[1])],a[2],a[3],None,a[0],b[0],a[4]))
        t['segments']=S;t['wholeId']=k+'-1'
    elif k in SPEC:
        cs=chain(k,t['osm']['id']);S=[]
        for n,x in enumerate(SPEC[k],1):
            a,b,legs=x[:3];S.append(make(t,n,nm(a,b),join([cut(cs[i],p,q) for i,p,q in legs]),*(x[3:5] if len(x)>3 else (None,None)),None,a,b))
        t['segments']=S;t['wholeId']=k+'-1'
    else:print('left whole:',k,t['nameHe']);continue
    t['lines']=[];t['computedKm']=round(sum(s['computedKm'] for s in t['segments']),1)
    hs=[s['hgt'] for s in t['segments']];p=[v for s in t['segments'] for v in [s['hgt']['p'][round(i*(len(s['hgt']['p'])-1)/7)] for i in range(8)]]
    n=min(160,len(p));t['hgt']=dict(gain=sum(h['gain'] for h in hs),loss=sum(h['loss'] for h in hs),min=min(h['min'] for h in hs),max=max(h['max'] for h in hs),p=[p[round(i*(len(p)-1)/(n-1))] for i in range(n)]);t['gainEstimate']=t['hgt']['gain']
    t['start']=t['segments'][0]['lines'][0][0]
    if not t['official'].get('circular') and t.get('end'):t['end']=t['segments'][-1]['lines'][-1][-1]
    t['bbox']=bb([l for s in t['segments'] for l in s['lines']])
if __name__=='__main__':
    for r in REP:print(*r[:11],'|',' ; '.join(f'{a}:{b}@{c}' for a,b,c in r[11]))
    P=json.load(open(RP+'data/photos.json'))  # chosen by eye from the photos of day routes on the same path
    for t in T.values():
        for s in t['segments']:
            if P.get('seg:'+s['id']):s['photo']=P['seg:'+s['id']]
    if 'write' in sys.argv:
        w=lambda f,o:open(RP+f,'w').write(json.dumps(o,ensure_ascii=False,separators=(',',':')))
        w('data/compiled/trails.json',D);w('data/compiled/geo.json',G);print('written',os.path.getsize(RP+'data/compiled/trails.json'))

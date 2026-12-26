import io,contextlib
with contextlib.redirect_stdout(io.StringIO()):
    from auto import *
import unicodedata
O=pickle.load(open('auto.pkl','rb'))
SG=[x for x in pickle.load(open('../ov/segment.pkl','rb')) if x['class']!='motorway']
SGG=[geo_(x) for x in SG];SGT=STRtree(SGG)
def road(p,r=.8,cls=None):
    q=Point(p);b=sorted((SGG[i].distance(q)*103,i) for i in SGT.query(q.buffer(r/90)) if not cls or SG[i]['class'] in cls);return b[0] if b else (99,None)
clean=lambda s:re.sub(r'\s+',' ',re.sub('[\u0591-\u05c7]',lambda m:'־' if m[0]=='\u05be' else '',s)).strip()
BAD=re.compile(r'ז["״]ל|לזכר|זכר|יד ל|אנדרט|שלט|מפת|חני[יו]?ה|\d|פסל|טנק|בונקר|עמדה|ספרי|בור |ביצורים|מפקדת|נצפה|גינת|ספסל|כניסה|קבר|מגדל שמירה|לא רשמי|מחנה|צבאי|מוצב|תותח|סגור|,|\(|/|-|בי"ס|פינת|שם זמני')
VAG={'פשוט מקום','תצפית','נקודת תצפית','נקודת נוף','מערה','גבעה','מעיין','בריכה','מצפור','מצפה','מפל','מפלון','גב','קלדרה','סדקים','מערות','נוף','פסגה','מצוק'}
W8=dict(spring=3,waterfall=3,peak=3,cave_entrance=2.5,viewpoint=2,pond=2,camp_site=1.2,picnic_site=.6)
MILB=[(dict(x['source_tags'] or []).get('military'),geo_(x)) for x in pickle.load(open('../ov/land_use.pkl','rb')) if x['class']=='military' or x['subtype']=='military']
MBT=STRtree([g for _,g in MILB])
ILB=core.IL.boundary if hasattr(core,'IL') else None
def near_border(l):
    d=ILB.distance(l)*103;return d<1.2 and JS.distance(l)*103>1.5
q2=lambda s:re.sub(r"(?<=[א-ת])'",'׳',re.sub(r'(?<=[א-ת])"(?=[א-ת])','״',s))
def along(c):
    got={};k=0;D=dens(c,.05)
    for i,p in enumerate(D):
        for d,n,kd in pois(p,.12 if True else 0):
            n=clean(n)
            if BAD.search(n) or n in VAG or len(n)<3 or kd not in W8:continue
            if n not in got or d<got[n][0]:got[n]=(d,i*.05,kd)
        if i in(0,len(D)-1):
            for d,n,kd in pois(p,.3):
                n=clean(n)
                if kd=='camp_site' and not BAD.search(n) and n not in got:got[n]=(d,i*.05,kd)
    return sorted((v[1],n,v[2]) for n,v in got.items())
NM={clean(l['n']) for l in A['local']}|{clean(a) for l in A['local'] for a in(l.get('alt') or [])}
def lam(n):return 'ל'+(n[1:] if n.startswith('ה') and not n.startswith(('הר ','הרי ')) else n)
def mk(o):
    c=o['c'];P=along(c);w=[(clean(n),s) for n,s in o['w'] if n.startswith(('נחל','ואדי','עמק'))and not re.search('נחל.*נחל',n)]
    dom=w[0] if w and w[0][1]>=.4 else None
    good=[x for x in P if W8[x[2]]>=1]
    A_=max((x for x in good if x[0]<=.35*o['km']),key=lambda x:W8[x[2]]-x[0]*.6,default=None);B_=max((x for x in good if x[0]>=.65*o['km'] and x!=A_),key=lambda x:W8[x[2]]-(o['km']-x[0])*.6,default=None)
    if dom:
        n=dom[0]
        if A_ and B_ and not o['loop']:return [n,f'{n}, מ{A_[1]} {lam(B_[1])}'],P
        if B_ and not o['loop']:return [n,f'{n} {lam(B_[1])}'],P
        if A_:return [n,f'{n} ו{A_[1]}'],P
        return [n],P
    if A_ and B_ and not o['loop'] and B_[0]-A_[0]>.7:return [f'מ{A_[1]} {lam(B_[1])}'],P
    top=sorted((x for x in good if W8[x[2]]>=2),key=lambda x:-W8[x[2]])
    if len(top)>1:
        a,b=sorted(top[:2]);return [f'{a[1]} ו{b[1]}'],P
    if top:
        if w and w[0][1]>=.15:return [top[0][1],f'{top[0][1]} ו{w[0][0]}'],P
        return [top[0][1]],P
    if w and w[0][1]>=.25 and len(w)>1 and w[1][1]>=.12:return [f'{w[0][0]} ו{w[1][0]}'],P
    return [],P
if __name__=='__main__':
    C=Counter();OK=[];O.sort(key=lambda o:-o['km'])
    for o in O:
        l=LineString(o['c']);mt=[MILB[i][0] for i in MBT.query(l) if MILB[i][1].intersects(l)]
        if any(m not in('training_area','range','danger_area',None) for m in mt):C['base']+=1;continue
        if None in mt and any(m is None for m in mt):C['mil?']+=1;continue
        o['fire']=bool(mt)
        if GZ.distance(l)*105<3 or near_border(l):C['border']+=1;continue
        a,b=road(o['c'][0]),road(o['c'][-1])
        if o['loop']:
            c=o['c'];j=min(range(0,len(c)-1),key=lambda i:road(c[i])[0]);c=c[j:-1]+c[:j+1] if j else c
            if c[0]!=c[-1]:c=c+[c[0]]
            o['c']=c;a=road(c[0]);b=a
        elif b[0]<a[0]-.1 and (b[0]<.3 or a[0]>.6) or a[0]>.6>=b[0]:o['c']=o['c'][::-1];a,b=b,a
        if a[0]>.6:C['remote']+=1;continue
        o['endroad']=b[0]<.6;o['h']=hgt([o['c']]);o['w']=wadis(o['c'])
        ns,P=mk(o)
        if o['n'] and HB.search(o['n']):ns=[clean(o['n'])]+ns
        if not ns:C['noname']+=1;continue
        n=next((x for x in ns if x not in NM),None)
        if not n:C['dup']+=1;continue
        NM.add(n);o['name']=q2(n);o['P']=P;r=road(o['c'][0],.35,{'trunk','primary','secondary','tertiary'})
        o['rd']=None
        if r[1] is not None and r[0]<.35:
            z=[x.get('ref') for x in (SG[r[1]].get('routes') or []) if x.get('ref')];o['rd']=z[0] if z else None
        OK.append(o);C['ok']+=1
    print(C);pickle.dump(OK,open('sel5.pkl','wb'))
    for o in OK:print(o['r'],o['name'],'|',o['col'],round(o['km'],1),'+%d-%d'%(o['h']['gain'],o['h']['loss']),'L' if o['loop'] else '',o['w'][:1],o['rd'],'F' if o['fire'] else '','' if o['endroad'] else 'E!')

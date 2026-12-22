import pickle,json
from m2 import *
from rep import ins
R=pickle.load(open('mm2.pkl','rb'));Q=pickle.load(open('m3.pkl','rb'));LST={o[0]:o for o in json.load(open('nlist.json'))}
A=json.load(open('/home/user/el-borot-hamayim/data/compiled/trails.json'));GE=json.load(open('/home/user/el-borot-hamayim/data/compiled/geo.json'));H={str(l['id']) for l in A['local']}
def cover(a,b,d=.035):
    t=cKDTree([(x*.85,y) for L in b for x,y in dens(L,.02)]);P=[(x*.85,y) for L in a for x,y in dens(L,.02)];return float((t.query(P)[0]*111.2<d).mean())
OUT={};from collections import Counter
C=Counter();rows=[]
for i in R:
    if f'h{i}' in H:C['have']+=1;continue
    m=max((R[i],Q.get(i)),key=score)
    if score(m)==-9:C['nomatch']+=1;rows.append(('nomatch',i,LST[i][1],LST[i][5]));continue
    q=m['km']/m['tkm'];j=ins(m['line'])
    if j>.05:C['js']+=1;continue
    if not(.93<q<1.08 and m['on']>=.95 and m['cov']>=.95 and m['worst']<200):C['bad']+=1;rows.append(('bad',i,LST[i][1],LST[i][5],round(m['km'],1),round(m['on'],2),round(m['cov'],2),round(m['worst'])));continue
    h=hgt([m['line']]);t=mins(m['km'],h['gain'])
    if t<29.5:C['short']+=1;rows.append(('short',i,LST[i][1],LST[i][5]));continue
    b=[min(p[0] for p in m['line']),min(p[1] for p in m['line']),max(p[0] for p in m['line']),max(p[1] for p in m['line'])]
    tw=None
    for l in A['local']:
        x=l['bbox']
        if x[0]>b[2] or x[2]<b[0] or x[1]>b[3] or x[3]<b[1]:continue
        g=GE[str(l['id'])]['lines']
        if abs(l['km']-m['km'])/m['km']<.15 and cover([m['line']],g)>.88 and cover(g,[m['line']])>.88:tw=l;break
    if tw:C['twin']+=1;rows.append(('twin',i,LST[i][1],tw['n'],tw['id']));OUT[i]=dict(twin=tw['id']);continue
    C['NEW']+=1;OUT[i]=dict(m=m,h=h);p=page(i);rows.append(('NEW',i,LST[i][1],round(m['km'],1),h['gain'],LST[i][4],'loop' if m['loop'] else '', p['start'],p['feat']))
print(C)
for r in sorted(rows,key=lambda r:r[0]):print(*r)
pickle.dump(OUT,open('sel.pkl','wb'))

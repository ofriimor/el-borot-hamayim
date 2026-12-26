import pickle,json,io,contextlib
with contextlib.redirect_stdout(io.StringIO()):
    from m2 import *
    from rep import ins
R=pickle.load(open('mm2.pkl','rb'));Q=pickle.load(open('m3.pkl','rb'));KKr=pickle.load(open('kk.pkl','rb'));LST={o[0]:o for o in json.load(open('nlist.json'))};K=json.load(open('../tl/kk2.json'))
RP='../../';A=json.load(open(RP+'data/compiled/trails.json'));GE=json.load(open(RP+'data/compiled/geo.json'));H={str(l['id']) for l in A['local']}
def cover(a,b,d=.035):
    t=cKDTree([(x*.85,y) for L in b for x,y in dens(L,.02)]);P=[(x*.85,y) for L in a for x,y in dens(L,.02)];return float((t.query(P)[0]*111.2<d).mean())
def types(i,line):
    N,W,col,_=load(i);E={}
    rd=lambda p:(round(p[0],6),round(p[1],6))
    for w,(ns,t) in W.items():
        if 'highway' not in t:continue
        for a,b in zip(ns,ns[1:]):
            if a in N and b in N:
                k=frozenset((rd(N[a]),rd(N[b])))
                E[k]=(t['highway'],t.get('surface'),bool(col.get(w) or t.get('colour')))
    c=Counter();mk=0
    for a,b in zip(line,line[1:]):
        e=E.get(frozenset((rd(a),rd(b))),('?',None,False));L=hv(a,b);c[e[0]+('*' if e[1] in('asphalt','paved','concrete') else '')]+=L;mk+=L*e[2]
    T=sum(c.values()) or 1;return {k:round(v/T,2) for k,v in c.most_common(5)},round(mk/T,2)
def sim(m):
    b=[min(p[0] for p in m['line']),min(p[1] for p in m['line']),max(p[0] for p in m['line']),max(p[1] for p in m['line'])];o=[]
    for l in A['local']:
        x=l['bbox']
        if x[0]>b[2] or x[2]<b[0] or x[1]>b[3] or x[3]<b[1]:continue
        g=GE[str(l['id'])]['lines'];a,c=cover([m['line']],g),cover(g,[m['line']])
        if a>.5:o.append((l['n'],l['id'],round(a,2),round(c,2),l['km']))
    return sorted(o,key=lambda x:-x[2])[:2]
if __name__=='__main__':
    OUT={}
    P=[(i,LST[i][1],LST[i][5],max((R[i],Q.get(i)),key=score)) for i in R if f'h{i}' not in H]+[(i,K[i-90000]['title'],(K[i-90000].get('m')or{}).get('km'),m) for i,m in KKr.items() if f'k9{i-90000:03d}' not in H]
    for i,n,pk,m in P:
        if score(m)==-9 or ins(m['line'])>.03:continue
        q=m['km']/m['tkm'];h=hgt([m['line']]);t=mins(m['km'],h['gain'])
        if t<29.5 or not(.88<q<1.1 and m['on']>=.8 and m['cov']>=.84 and m['worst']<330):continue
        s=sim(m);ty,mk=types(i,m['line'])
        if s and s[0][2]>.88 and s[0][3]>.8:continue
        OUT[i]=dict(m=m,h=h)
        print(i,n[:46],'|',pk,'|',round(m['km'],1),round(m['tkm'],1),round(m['on'],2),round(m['cov'],2),round(m['worst']),'L' if m['loop'] else '','+%d'%h['gain'],ty,'mk',mk,s)
    pickle.dump(OUT,open('sel4.pkl','wb'))

# the near ridge: a grassy knoll under the camera, the trail, grass, spring flowers, and the pack
EYE=g('eye',1.3);PD=g('pd',4.4);az=math.radians(AZ);fw=np.array([math.sin(az),math.cos(az)]);rt=np.array([math.cos(az),-math.sin(az)])
def nz(x,y,s,sd):
    r=np.random.default_rng(sd);p=r.uniform(0,6.28,(9,2));k_=r.normal(size=(9,2))*s;return sum(np.sin(x*a[0]+y*a[1]+q[0]) for a,q in zip(k_,p))/3
EDGE=g('edge',6.2)
def kz(u,v):  # u right, v ahead -> height
    r=np.maximum(0,v-EDGE-.5*np.sin(u*.8+1)-.10*u);side=np.maximum(0,np.abs(u)-9)
    return CZ-EYE-.02*v-.055*u-.17*r**1.75-.05*side**1.6+.07*nz(u,v,.9,1)+.022*nz(u,v,3.4,2)
trail=lambda v:g('tx',-.25)+.42*np.sin((v-PD)*.75)-.10*(v-PD)      # centre of the path
U,V_=np.meshgrid(np.arange(-14,14.01,.05),np.arange(.3,17,.05));K_=kz(U,V_);td=np.abs(U-trail(V_));wob=.10*nz(U,V_,3.,7)
tw=np.clip((.40+wob-td)/.16,0,1);K_-=.045*tw
xy=np.array([CX,CY])+U[...,None]*rt+V_[...,None]*fw
kn=mesh('knoll',*grid(xy[...,0],xy[...,1],K_),{'trail':tw})
m=bpy.data.materials.new('soil');n=N(m)
ea=n.mix(n.ramp(n.noise(9.,10,.75),.35,.65),lin('8c7450'),lin('d3bd95'));gr=n.mix(n.noise(4.,8,.7),lin('435426'),lin('748440'))
b=n('ShaderNodeBump',{'Height':n.noise(38.,10,.75),'Strength':.9,'Distance':.02});p=n('ShaderNodeBsdfPrincipled',{'Base Color':n.mix(n.attr('trail'),gr,ea),'Roughness':1.,'Specular IOR Level':.1,'Normal':b.outputs[0]});n('ShaderNodeOutputMaterial',{'Surface':p.outputs[0]});kn.data.materials.append(m)
def blademat(c1,c2,tr=.45):
    m=bpy.data.materials.new('blade');n=N(m);r=n('ShaderNodeObjectInfo').outputs['Random'];h=n.attr('h');c=n.mix(h,n.mix(r,lin(c1),lin(c1)),n.mix(r,lin(c2),lin('b5b461')))
    d=n('ShaderNodeBsdfDiffuse',{'Color':c}).outputs[0];t=n('ShaderNodeBsdfTranslucent',{'Color':c}).outputs[0];s_=n('ShaderNodeMixShader',{0:tr,1:d,2:t}).outputs[0]
    n('ShaderNodeOutputMaterial',{'Surface':s_});return m
def tuft(name,sd,nb,hh,ww,spread,mat):
    r=np.random.default_rng(sd);V=[];F=[];H_=[];o=0;seg=4
    for q in range(nb):
        a,b_=r.uniform(0,6.283,2);c0=np.r_[r.normal(size=2)*spread,0];l=hh*r.uniform(.45,1.1);lean=r.uniform(.12,.75);dr=np.array([math.cos(a),math.sin(a),0]);sd_=np.array([-math.sin(b_),math.cos(b_),0])
        for k_ in range(seg+1):
            t=k_/seg;pt=c0+dr*lean*l*t*t+np.array([0,0,l*(t-.28*lean*t*t)]);w_=ww*(1-t**1.6)+.0002;V+=[pt-sd_*w_,pt+sd_*w_];H_+=[t,t]
        F+=[(o+2*k_,o+2*k_+1,o+2*k_+3,o+2*k_+2) for k_ in range(seg)];o+=2*(seg+1)
    ob=mesh(name,np.array(V),np.array(F),{'h':np.array(H_)});ob.data.materials.append(mat);return ob
def coll(name,obs):
    c=bpy.data.collections.new(name)
    for ob in obs:sc.collection.objects.unlink(ob);c.objects.link(ob)
    return c
gm=blademat('3b5024','8c9c46');gc=coll('grass',[tuft(f'g{q}',q,46,.17,.0024,.045,gm) for q in range(6)])
def place(n_,near=1.1,far_=13.,r=rng):
    v=near+(far_-near)*r.random(n_)**1.35;u=(r.random(n_)-.5)*2*(1.0+v*math.tan(math.radians(FOV/2))*1.25);return u,v
def world(u,v,dz=0.):
    p=np.array([CX,CY])+u[:,None]*rt+v[:,None]*fw;return np.c_[p,kz(u,v)+dz]
u,v=place(g('grass',42000));t_=np.abs(u-trail(v))-.10*nz(u,v,3.,7);PU=g('pu',.0);dp=np.hypot((u-PU)/1.,(v-PD)/.8)
k=(rng.random(len(u))<np.clip((t_-.30)/.25,0,1))&(dp>.24);sc_=(.55+.5*rng.random(len(u))+.30*np.clip(nz(u,v,1.3,4),-.8,1.2))*np.clip((t_-.2)/.5,.35,1)*np.clip(dp/.6,.45,1)
P=world(u,v,-.01)[k];sz=sc_[k];scatter('grass_',P,np.clip(sz,.25,1.7),gc)
# flowers: mustard and white mayweed, on thin stalks
def flower(name,sd,col,ph,pr,nh,cen=None):
    r=np.random.default_rng(sd);V=[];F=[];o=0;Vs=[];Fs=[];os_=0
    for q in range(nh):
        a=r.uniform(0,6.283);top=np.array([math.cos(a)*.05*r.random(),math.sin(a)*.05*r.random(),ph*r.uniform(.72,1.05)])
        for w_ in((.0011,0,0),(0,.0011,0)):
            w_=np.array(w_);Vs+=[-w_,w_,top+w_,top-w_];Fs.append((os_,os_+1,os_+2,os_+3));os_+=4
        for k_ in range(9 if cen else 26):
            if cen:b_=k_/9*6.283;c=top+pr*np.array([math.cos(b_),math.sin(b_),.15])*.62;e1=np.array([math.cos(b_),math.sin(b_),.15])*pr*.45;e2=np.array([-math.sin(b_),math.cos(b_),0])*pr*.2
            else:
                c=top+r.normal(size=3)*[.010,.010,.017];e1=r.normal(size=3);e1*=pr/np.linalg.norm(e1);e2=np.cross(e1,r.normal(size=3));e2*=pr/np.linalg.norm(e2)
            V+=[c-e1,c-e2,c+e1,c+e2];F.append((o,o+1,o+2,o+3));o+=4
    a_=mesh(name,np.array(V+Vs),np.array(F+[tuple(i+o for i in f) for f in Fs]),{'h':np.ones(o+os_)});a_.data.materials.append(col);a_.data.materials.append(gm);a_.data.polygons.foreach_set('material_index',np.r_[np.zeros(len(F),'i4'),np.ones(len(Fs),'i4')]);return a_
def petal(c):
    m=bpy.data.materials.new('petal');n=N(m);d=n('ShaderNodeBsdfDiffuse',{'Color':lin(c)}).outputs[0];t=n('ShaderNodeBsdfTranslucent',{'Color':lin(c)}).outputs[0];n('ShaderNodeOutputMaterial',{'Surface':n('ShaderNodeMixShader',{0:.4,1:d,2:t}).outputs[0]});return m
ye,wh=petal('f0cf2e'),petal('f7f4ea')
fy=coll('fy',[flower(f'y{q}',q,ye,.27,.0052,4) for q in range(4)]);fw_=coll('fw',[flower(f'm{q}',9+q,wh,.17,.015,3,True) for q in range(3)])
for nm,c,cnt,sd,th in(('yel',fy,g('yel',1500),21,.35),('whi',fw_,g('whi',1500),22,.55)):
    r=np.random.default_rng(sd);u,v=place(cnt,1.6,13.,r);t_=np.abs(u-trail(v));dp=np.hypot(u-PU,(v-PD)/.9);k=(t_>.5)&(nz(u,v,1.7,sd)+.5*r.normal(size=len(u))>th)&(v>2.2)&((dp>.85)|(v>PD+.5));scatter(nm,world(u,v,-.01)[k],(.7+.5*r.random(len(u)))[k],c)
# stones by the trail
def stone(q):
    bpy.ops.mesh.primitive_ico_sphere_add(subdivisions=4,radius=1);ob=bpy.context.object;ob.name=f's{q}';r=np.random.default_rng(q);v=np.array([p.co[:] for p in ob.data.vertices]);d=r.normal(size=(9,3));d/=np.linalg.norm(d,axis=1)[:,None]
    for e in d:h=v@e;o=r.uniform(.55,.85);v-=np.maximum(h-o,0)[:,None]*e*.93
    v*=[1,.8,.55];ob.data.vertices.foreach_set('co',v.astype('f4').ravel());ob.data.materials.append(sm);return ob
m=sm=bpy.data.materials.new('stone');n=N(m);co=n('ShaderNodeTexCoord').outputs['Object'];b=n('ShaderNodeBump',{'Height':n.noise(4,10,.75,co),'Strength':.8,'Distance':.02});p=n('ShaderNodeBsdfPrincipled',{'Base Color':n.mix(n.ramp(n.noise(2.5,8,.7,co),.35,.65),lin('5f5a50'),lin('b5aa94')),'Roughness':.95,'Normal':b.outputs[0]});n('ShaderNodeOutputMaterial',{'Surface':p.outputs[0]})
st_=coll('stones',[stone(q) for q in range(5)]);r=np.random.default_rng(8);u,v=place(900,1.2,11,r);t_=np.abs(u-trail(v));k=((t_>.22)&(t_<.75)|(r.random(900)<.05))&(np.hypot(u-PU,v-PD)>.5);scatter('st',world(u,v,-.005)[k],r.lognormal(-3.7,.65,k.sum()),st_)
exec(open(HERE+'/pack.py').read())
q=world(np.array([PU]),np.array([PD]))[0];pk.location=(q[0],q[1],q[2]-.03);pk.scale=(1.08,1.05,.96);pk.rotation_euler=(math.radians(-3),0,-az+math.radians(g('turn',-22.)))
if g('nopack',0):
    for ob in list(pk.children):ob.hide_render=True

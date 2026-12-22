# The scene of the launch screen, rendered with Blender (pip install bpy). See render.sh.
import bpy,sys,os,math,numpy as np
A=dict(a.split('=') for a in sys.argv[1:]);g=lambda k,d:type(d)(A.get(k,d))
W,HH=g('w',600),g('h',400);SPP=g('spp',24);out=A.get('out','work/p.png')
CX,CY,CZ=g('cx',0.),g('cy',0.),g('cz',170.);AZ=g('az',255.);FOV=g('fov',44.);PITCH=g('pitch',-4.);SAZ,SEL=g('saz',200.),g('sel',32.)
bpy.ops.wm.read_factory_settings(use_empty=True);sc=bpy.context.scene
T=np.load('work/t.npz');rng=np.random.default_rng(3)
def mesh(name,V,F,attrs={}):
    me=bpy.data.meshes.new(name);me.vertices.add(len(V));me.vertices.foreach_set('co',V.astype('f4').ravel())
    n=F.shape[1];me.loops.add(F.size);me.loops.foreach_set('vertex_index',F.astype('i4').ravel());me.polygons.add(len(F))
    me.polygons.foreach_set('loop_start',np.arange(0,F.size,n,dtype='i4'));me.polygons.foreach_set('use_smooth',np.ones(len(F),bool))
    for k,v in attrs.items():
        a=me.attributes.new(k,'FLOAT','POINT');a.data.foreach_set('value',v.astype('f4').ravel())
    me.update();ob=bpy.data.objects.new(name,me);sc.collection.objects.link(ob);return ob
def grid(X,Y,Z):
    h,w=X.shape;i=np.arange(h*w).reshape(h,w);F=np.stack([i[:-1,:-1],i[:-1,1:],i[1:,1:],i[1:,:-1]],-1).reshape(-1,4)
    return np.stack([X,Y,Z],-1).reshape(-1,3),F
class N:
    def __init__(s,m):m.use_nodes=True;s.t=m.node_tree;s.n=s.t.nodes;s.n.clear()
    def __call__(s,typ,ins={},**kw):
        n=s.n.new(typ)
        for k,v in kw.items():setattr(n,k,v)
        for k,v in ins.items():
            i=n.inputs[k]
            if hasattr(v,'is_output') :s.t.links.new(v,i)
            else:i.default_value=v
        return n
    def math(s,op,a,b=0.,c=None,clamp=False):
        n=s('ShaderNodeMath',{0:a,1:b,**({2:c} if c is not None else {})},operation=op);n.use_clamp=clamp;return n.outputs[0]
    def ramp(s,f,a,b):return s('ShaderNodeMapRange',{'Value':f,'From Min':a,'From Max':b},interpolation_type='SMOOTHSTEP').outputs[0]
    def mix(s,f,a,b):
        n=s.n.new('ShaderNodeMix');n.data_type='RGBA'
        for i,v in((0,f),(6,a),(7,b)):
            if hasattr(v,'is_output'):s.t.links.new(v,n.inputs[i])
            else:n.inputs[i].default_value=v
        return n.outputs[2]
    def noise(s,scale,det=6,rough=.6,vec=None):
        if vec is None:vec=s('ShaderNodeNewGeometry').outputs['Position']
        return s('ShaderNodeTexNoise',{'Scale':scale,'Detail':det,'Roughness':rough,'Vector':vec}).outputs[0]
    def attr(s,k):return s('ShaderNodeAttribute',attribute_name=k).outputs['Fac']
def lin(h,a=1):
    c=[int(h[i:i+2],16)/255 for i in(0,2,4)];return tuple(((x+.055)/1.055)**2.4 if x>.04045 else x/12.92 for x in c)+(a,)
HAZE=g('haze',15000.)
def finish(n,sh):
    d=n('ShaderNodeCameraData').outputs['View Distance'];f=n.math('SUBTRACT',1.,n.math('EXPONENT',n.math('MULTIPLY',d,-1/HAZE)))
    lp=n('ShaderNodeLightPath').outputs['Is Camera Ray']
    e=n('ShaderNodeEmission',{'Color':lin(A.get('hazec','bcd3e2')),'Strength':g('hazes',1.)}).outputs[0]
    m=n('ShaderNodeMixShader',{0:n.math('MULTIPLY',f,lp),1:sh,2:e});n('ShaderNodeOutputMaterial',{'Surface':m.outputs[0]})
def ground():
    m=bpy.data.materials.new('ground');n=N(m)
    a=n.mix(n.ramp(n.noise(.006,8,.65),.38,.62),lin('4d6a2c'),lin('8c9d48'))
    a=n.mix(n.math('MULTIPLY',n.ramp(n.noise(.05,8,.7),.42,.66),.6),a,lin('476027'))
    a=n.mix(n.math('MULTIPLY',n.ramp(n.noise(.6,6,.75),.4,.7),.45),a,lin('a7b05a'))
    fl=n.math('MULTIPLY',n.ramp(n.noise(.012,5,.6),.56,.68),n.ramp(n.noise(.9,4,.8),.44,.6))
    a=n.mix(n.math('MULTIPLY',fl,.75),a,lin('d2bc3a'))
    st=n.attr('steep');rk=n.ramp(n.math('ADD',st,n.math('MULTIPLY',n.math('SUBTRACT',n.noise(.035,8,.7),.5),.9)),.60,.78)
    rc=n.mix(n.noise(.12,8,.75),lin('8d7857'),lin('d8c4a0'));a=n.mix(rk,a,rc)
    d=n.attr('dist');dn=n.math('ADD',d,n.math('MULTIPLY',n.math('SUBTRACT',n.noise(.05,5),.5),22.))
    a=n.mix(n.math('SUBTRACT',1.,n.ramp(dn,9.,30.)),a,lin('355a24'))
    a=n.mix(n.math('SUBTRACT',1.,n.ramp(dn,3.,8.)),a,lin('c9b993'))
    pt=n.attr('path');a=n.mix(pt,a,lin('d9c6a2'))
    b=n('ShaderNodeBump',{'Height':n.noise(.35,9,.75),'Strength':1.,'Distance':5.})
    p=n('ShaderNodeBsdfPrincipled',{'Base Color':a,'Roughness':.95,'Specular IOR Level':.1,'Normal':b.outputs[0]});finish(n,p.outputs[0]);return m
def water(strn=.05):
    m=bpy.data.materials.new('w');n=N(m)
    b=n('ShaderNodeBump',{'Height':n.noise(.05,6,.6),'Strength':strn,'Distance':4.})
    p=n('ShaderNodeBsdfPrincipled',{'Base Color':lin('33596b'),'Roughness':.12,'Specular IOR Level':.6,'Normal':b.outputs[0]});finish(n,p.outputs[0]);return m
def leaf(c1,c2):
    m=bpy.data.materials.new('leaf');n=N(m);r=n('ShaderNodeObjectInfo').outputs['Random']
    c=n.mix(r,lin(c1),lin(c2));p=n('ShaderNodeBsdfPrincipled',{'Base Color':c,'Roughness':.8,'Specular IOR Level':.2});finish(n,p.outputs[0]);return m
X,Y,Z,D=T['X'],T['Y'],T['Z'],T['dist'];gy,gx=np.gradient(Z,8.);sl=np.hypot(gx,gy)
# a dirt trail on the slopes: follows a contour-like line on each bank
G=ground();wm=water()
path=np.zeros_like(Z)
near=mesh('near',*grid(X,Y,Z),{'steep':sl,'dist':D,'path':path});near.data.materials.append(G)
gyf,gxf=np.gradient(T['Zf'],75.)
far=mesh('far',*grid(T['Xf'],T['Yf'],T['Zf']),{'steep':np.hypot(gxf,gyf)*.8,'dist':np.full(T['Zf'].shape,400.),'path':np.zeros(T['Zf'].shape)});far.data.materials.append(G)
lake=mesh('lake',np.array([[-30000,-19000,-209.],[3000,-19000,-209],[3000,19000,-209],[-30000,19000,-209]]),np.array([[0,1,2,3]]));lake.data.materials.append(wm)
def zat(x,y):
    u=np.clip((x-X[0,0])/8,0,X.shape[1]-1.01);v=np.clip((y-Y[0,0])/8,0,X.shape[0]-1.01);i=u.astype(int);j=v.astype(int);u-=i;v-=j
    f=lambda M:M[j,i]*(1-u)*(1-v)+M[j,i+1]*u*(1-v)+M[j+1,i]*(1-u)*v+M[j+1,i+1]*u*v
    return f(Z),f(sl),f(D)
# stream ribbon
L=T['L'];d=np.gradient(L,axis=0);d/=np.hypot(*d.T)[:,None]+1e-9;nn=np.c_[-d[:,1],d[:,0]];wd=(3.2+1.6*np.sin(np.arange(len(L))/19)+1.2*np.sin(np.arange(len(L))/7))[:,None]
zc=np.minimum.accumulate(zat(*L.T)[0])+1.3;zc=np.maximum(zc,zat(*L.T)[0]+.6)
V=np.stack([np.c_[L-nn*wd,zc],np.c_[L+nn*wd,zc]],1).reshape(-1,3);i=np.arange(len(L)-1)*2
mesh('stream',V,np.stack([i,i+1,i+3,i+2],-1)).data.materials.append(water(.15))
# a farm track along the right bank
dirt=bpy.data.materials.new('dirt');n=N(dirt);p=n('ShaderNodeBsdfPrincipled',{'Base Color':n.mix(n.noise(.3,6),lin('bda67c'),lin('dfcfab')),'Roughness':1.});finish(n,p.outputs[0])
def track(off,a,b,w):
    from scipy.ndimage import gaussian_filter1d as gf
    q=np.arange(len(L))[a:b];o_=off+28*np.sin(q/47)+15*np.sin(q/19+2);Q=L[a:b]+nn[a:b]*o_[:,None];Q=np.c_[gf(Q[:,0],9),gf(Q[:,1],9)];e=np.gradient(Q,axis=0);e/=np.hypot(*e.T)[:,None]+1e-9;k=np.c_[-e[:,1],e[:,0]]*w
    A_,B_=Q-k,Q+k;zz=np.maximum(zat(*A_.T)[0],zat(*B_.T)[0])+.7;V=np.stack([np.c_[A_,zz],np.c_[B_,zz]],1).reshape(-1,3);i=np.arange(len(Q)-1)*2;mesh('track',V,np.stack([i,i+1,i+3,i+2],-1)).data.materials.append(dirt)
track(g('t1',-120.),150,1300,2.2);track(g('t2',150.),470,1000,1.7)
# shrubs
def blob(name,seed,mat,k=7):
    r=np.random.default_rng(seed);VV=[];FF=[];o=0
    for q in range(k):
        bpy.ops.mesh.primitive_ico_sphere_add(subdivisions=3,radius=1);ob=bpy.context.object;v=np.array([p.co[:] for p in ob.data.vertices]);f=np.array([p.vertices[:] for p in ob.data.polygons]);bpy.data.objects.remove(ob)
        v*=r.uniform(.75,1.2,(len(v),1));c=r.normal(size=3)*[.55,.55,.25]+[0,0,.55];VV.append(v*r.uniform(.35,.6)+c);FF.append(f+o);o+=len(v)
    ob=mesh(name,np.concatenate(VV),np.concatenate(FF));ob.data.polygons.foreach_set('use_smooth',np.zeros(len(ob.data.polygons),bool));ob.data.materials.append(mat);return ob
lib=bpy.data.collections.new('lib');lm=leaf('2e4520','5c6f36')
for q in range(5):
    b=blob(f'b{q}',q,lm);sc.collection.objects.unlink(b);lib.objects.link(b)
def scatter(name,P,scale,coll):
    me=bpy.data.meshes.new(name);me.from_pydata(P.tolist(),[],[]);a=me.attributes.new('s','FLOAT','POINT');a.data.foreach_set('value',scale.astype('f4'))
    ob=bpy.data.objects.new(name,me);sc.collection.objects.link(ob);t=bpy.data.node_groups.new(name,'GeometryNodeTree')
    t.interface.new_socket('Geometry',in_out='INPUT',socket_type='NodeSocketGeometry');t.interface.new_socket('Geometry',in_out='OUTPUT',socket_type='NodeSocketGeometry')
    N_=t.nodes.new;i,o,c,ins,at,rv=N_('NodeGroupInput'),N_('NodeGroupOutput'),N_('GeometryNodeCollectionInfo'),N_('GeometryNodeInstanceOnPoints'),N_('GeometryNodeInputNamedAttribute'),N_('FunctionNodeRandomValue')
    c.inputs[0].default_value=coll;c.inputs[1].default_value=True;c.inputs[2].default_value=True;ins.inputs['Pick Instance'].default_value=True
    at.data_type='FLOAT';at.inputs[0].default_value='s';rv.data_type='FLOAT_VECTOR';rv.inputs[0].default_value=(-.12,-.12,0);rv.inputs[1].default_value=(.12,.12,6.283)
    l=t.links.new;l(i.outputs[0],ins.inputs['Points']);l(c.outputs[0],ins.inputs['Instance']);l(at.outputs[0],ins.inputs['Scale']);l(rv.outputs[0],ins.inputs['Rotation']);l(ins.outputs[0],o.inputs[0])
    md=ob.modifiers.new('g','NODES');md.node_group=t;return ob
n=g('bush',620000);x=rng.uniform(-6500,850,n);y=rng.uniform(-2900,2900,n);zz,ss,dd=zat(x,y)
from numpy import exp
cl=np.sin(x/90+np.sin(y/70)*2)*np.sin(y/110+np.sin(x/60)*2);pr=.05+.9*exp(-(dd/38)**2)+.22*np.clip(cl,0,1)**2+.25*np.clip(ss-.35,0,.5);pr[(zz<-205)|(dd<7)]=0
k=rng.random(n)<pr;P=np.c_[x,y,zz-.2][k];sz=rng.lognormal(.12,.5,k.sum())*np.where(dd[k]<45,1.7,1.);print('bushes',len(P))
scatter('bushes',P,sz,lib)
HERE=os.path.dirname(os.path.abspath(__file__));exec(open(HERE+'/ridge.py').read())
# sky and sun
wo=bpy.data.worlds.new('w');sc.world=wo;n=N(wo)
sky=n('ShaderNodeTexSky');types=[e.identifier for e in sky.bl_rna.properties['sky_type'].enum_items];sky.sky_type='MULTIPLE_SCATTERING' if 'MULTIPLE_SCATTERING' in types else types[0]
sky.sun_elevation=math.radians(SEL);sky.sun_rotation=math.radians(SAZ);sky.sun_disc=False;sky.altitude=100
lit=n('ShaderNodeBackground',{'Color':sky.outputs[0],'Strength':g('sky',.12)});n('ShaderNodeOutputWorld',{'Surface':lit.outputs[0]})
su=bpy.data.lights.new('s','SUN');su.energy=g('sun',4.2);su.angle=math.radians(.8);su.color=(1,.93,.82);so=bpy.data.objects.new('s',su);sc.collection.objects.link(so)
from mathutils import Vector
a,e=math.radians(SAZ),math.radians(SEL);so.rotation_euler=Vector((math.sin(a)*math.cos(e),math.cos(a)*math.cos(e),math.sin(e))).to_track_quat('Z','Y').to_euler()
c=bpy.data.cameras.new('c');co=bpy.data.objects.new('c',c);sc.collection.objects.link(co);sc.camera=co;co.location=(CX,CY,CZ);c.clip_end=60000;c.clip_start=.05
c.sensor_fit='HORIZONTAL';c.angle=math.radians(FOV);a,e=math.radians(AZ),math.radians(PITCH);co.rotation_euler=Vector((math.sin(a)*math.cos(e),math.cos(a)*math.cos(e),math.sin(e))).to_track_quat('-Z','Y').to_euler()
if 'bx0' in A:sc.render.use_border=True;sc.render.use_crop_to_border=True;sc.render.border_min_x,sc.render.border_max_x,sc.render.border_min_y,sc.render.border_max_y=g('bx0',0.),g('bx1',1.),g('by0',0.),g('by1',1.)
sc.render.engine='CYCLES';cy=sc.cycles;cy.samples=SPP;cy.use_denoising=True;cy.max_bounces=5;cy.use_adaptive_sampling=True;cy.adaptive_threshold=g('ad',.02)
sc.render.resolution_x,sc.render.resolution_y=W,HH;sc.view_settings.view_transform=A.get('vt','Khronos PBR Neutral');sc.view_settings.look=A.get('look','None');sc.view_settings.exposure=g('exp',0.)
sc.render.film_transparent=True;sc.render.image_settings.color_mode='RGBA';sc.render.image_settings.file_format='PNG';sc.render.filepath=os.path.abspath(out);bpy.ops.render.render(write_still=True)

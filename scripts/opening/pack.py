# The pack of the logo in 3D, centimetres -> metres. Front faces -y, right side +x.
from mathutils import Vector as Ve, Matrix
from mathutils.bvhtree import BVHTree
def cloth(name,col,rough=.85,weave=900.,bump=.35,wr=.011):
    m=bpy.data.materials.new(name);n=N(m);co=n('ShaderNodeTexCoord').outputs['Object']
    c=n.mix(n.math('MULTIPLY',n.ramp(n.noise(14,6,.65,co),.35,.7),.35),lin(col),tuple(x*.72 for x in lin(col)[:3])+(1,))
    ws=[n('ShaderNodeTexWave',{'Vector':co,'Scale':150.,'Distortion':.8,'Detail':1.},bands_direction=d_).outputs[1] for d_ in('DIAGONAL','Z')]
    w=n.math('MULTIPLY',ws[0],ws[1])
    # long soft creases, small crumples, then the weave
    st=n('ShaderNodeMapping',{'Vector':co,'Scale':(1.,1.,2.6)}).outputs[0]
    b0=n('ShaderNodeBump',{'Height':n.noise(5.5,3,.5,st),'Strength':.8,'Distance':wr*2.6}).outputs[0]
    b1=n('ShaderNodeBump',{'Height':n.noise(24,7,.62,st),'Strength':.7,'Distance':wr*.75,'Normal':b0}).outputs[0]
    b=n('ShaderNodeBump',{'Height':w,'Strength':bump*1.6,'Distance':.0012,'Normal':b1})
    c=n.mix(n.math('MULTIPLY',w,.16),c,tuple(x*.45 for x in lin(col)[:3])+(1,))
    p=n('ShaderNodeBsdfPrincipled',{'Base Color':c,'Roughness':rough,'Specular IOR Level':.25,'Sheen Weight':.08,'Normal':b.outputs[0]});n('ShaderNodeOutputMaterial',{'Surface':p.outputs[0]});return m
def plain(name,col,rough,metal=0.):
    m=bpy.data.materials.new(name);n=N(m);p=n('ShaderNodeBsdfPrincipled',{'Base Color':lin(col),'Roughness':rough,'Metallic':metal});n('ShaderNodeOutputMaterial',{'Surface':p.outputs[0]});return m
RED,DRED,OL,CR=cloth('red','cc4a4d'),cloth('dred','a1443a'),cloth('olive','8f9a66'),cloth('cream','e6dabd',.9,wr=.003)
SLATE,STEEL,CAP=plain('sl','2a3f44',.5),plain('steel','f1ece0',.28,.0),plain('cap','9a6a45',.55)
pk=bpy.data.objects.new('pack',None);sc.collection.objects.link(pk);SOL=[]
def put(ob,mat,solid=True):
    ob.data.materials.append(mat);ob.parent=pk
    if solid:SOL.append(ob)
    return ob
def rbox(name,c,s,mat,p=5.,k=36,shape=None,solid=True):
    """rounded box: a cube blown up on a p-norm; shape(u,v,w)->offset lets it sag"""
    t=np.linspace(-1,1,k);V=[];F=[];o=0
    for ax in range(3):
        for sg in(-1,1):
            a,b=np.meshgrid(np.tan(t*math.pi/4),np.tan(t*math.pi/4));q=np.zeros((k,k,3));q[...,ax]=sg;q[...,(ax+1)%3]=a;q[...,(ax+2)%3]=b
            i=np.arange(k*k).reshape(k,k)+o;f=np.stack([i[:-1,:-1],i[:-1,1:],i[1:,1:],i[1:,:-1]],-1).reshape(-1,4);F.append(f if sg>0 else f[:,::-1]);V.append(q.reshape(-1,3));o+=k*k
    V=np.concatenate(V);V/=(np.abs(V)**p).sum(1)[:,None]**(1/p)
    if shape:V=shape(V.copy())
    ob=mesh(name,(V*np.array(s)/2+np.array(c))/100,np.concatenate(F));import bmesh
    bm=bmesh.new();bm.from_mesh(ob.data);bmesh.ops.remove_doubles(bm,verts=bm.verts,dist=1e-5);bmesh.ops.recalc_face_normals(bm,faces=bm.faces);bm.to_mesh(ob.data);bm.free();return put(ob,mat,solid)
def tube(pts,r,mat,name='piping',cyc=False):
    cu=bpy.data.curves.new(name,'CURVE');cu.dimensions='3D';cu.bevel_depth=r/100;cu.bevel_resolution=4;s=cu.splines.new('POLY');s.points.add(len(pts)-1);s.use_cyclic_u=cyc
    for a,b in zip(s.points,pts):a.co=(*[q/100 for q in b],1)
    ob=bpy.data.objects.new(name,cu);sc.collection.objects.link(ob);ob.data.materials.append(mat);ob.parent=pk;return ob
def ribbon(P,side,w,th,mat,name='strap',cap=True):
    """a webbing strap along points P (cm); side = its width direction at each point"""
    P=np.array(P,float);S_=np.array(side,float);S_=np.broadcast_to(S_,P.shape).copy();S_/=np.linalg.norm(S_,axis=1)[:,None]
    T_=np.gradient(P,axis=0);T_/=np.linalg.norm(T_,axis=1)[:,None]+1e-9;n_=np.cross(T_,S_);n_/=np.linalg.norm(n_,axis=1)[:,None]+1e-9
    pr=[(-.5,-.35),(-.47,.35),(-.42,.5),(.42,.5),(.47,.35),(.5,-.35),(.42,-.5),(-.42,-.5)]
    V=np.concatenate([P+S_*w*a+n_*th*b for a,b in pr]);m_=len(P);F=[]
    for q in range(8):
        for i in range(m_-1):F.append((q*m_+i,((q+1)%8)*m_+i,((q+1)%8)*m_+i+1,q*m_+i+1))
    ob=mesh(name,V/100,np.array(F));me=ob.data
    import bmesh;bm=bmesh.new();bm.from_mesh(me);bm.verts.ensure_lookup_table()
    for e_ in(0,m_-1):bm.faces.new([bm.verts[q*m_+e_] for q in range(8)])
    bmesh.ops.recalc_face_normals(bm,faces=bm.faces);bm.to_mesh(me);bm.free();return put(ob,mat,False)
def bvh():
    V=[];F=[];o=0
    for ob in SOL:
        V+=[v.co[:] for v in ob.data.vertices];F+=[[i+o for i in p.vertices] for p in ob.data.polygons];o+=len(ob.data.vertices)
    return BVHTree.FromPolygons(V,F)
def front(B,pts,off=.35,k=26,sm=1.5,d=(0,1,0),o0=(0,-80,0)):
    pts=np.array(pts,float);t=np.linspace(0,len(pts)-1,k);i=np.arange(len(pts));q=np.c_[np.interp(t,i,pts[:,0]),np.interp(t,i,pts[:,1])];R=[]
    for x,z_ in q:
        h=B.ray_cast(Ve((x/100,-.8,z_/100)),Ve((0,1,0)))[0];R.append((x,(h.y*100 if h else 0)-off,z_))
    R=np.array(R)
    from scipy.ndimage import gaussian_filter1d as gf
    R[:,1]=np.minimum(gf(R[:,1],sm,mode='nearest'),R[:,1]+.15);return R
def sagbody(V):
    z_=V[:,2];V[:,0]*=1-.10*np.clip(z_,0,1)**2+.05*np.exp(-((z_+.45)/.35)**2);V[:,1]*=1+.10*np.exp(-((z_+.4)/.45)**2)-.12*np.clip(z_,0,1);V[:,2]+=.0;return V
rbox('body',(0,0,25),(37,23,50),RED,4.6,54,sagbody)
rbox('lid',(0,-.8,47.5),(37,25.5,15),RED,3.4,44,lambda V:np.c_[V[:,0]*(1-.05*np.clip(V[:,2],0,1)),V[:,1],V[:,2]-.22*V[:,0]**2*np.clip(V[:,2],0,1)])
rbox('pocket',(0,-11.5,13.5),(25,10,21),RED,4.,40,lambda V:np.c_[V[:,0]*(1-.05*V[:,2]),V[:,1]*(1-.12*V[:,2]),V[:,2]])
rbox('pflap',(0,-11.9,21.6),(26.5,11,7.5),RED,3.6,36)
rbox('left',(-19.3,0,14),(9,15,21),RED,3.4,34);rbox('lflap',(-19.6,0,23),(9.6,16,6),CR,3.2,30)
rbox('base',(0,0,2.6),(35.2,21.8,5.6),DRED,4.4,36,sagbody)
# bedroll: a cylinder with a spiral at the ends
def roll(r=8.2,Lh=44,c=(0,-1,62.5)):
    a=np.linspace(0,2*math.pi,97)[:-1];xs=np.concatenate([[-1,-.985,-.95],np.linspace(-.9,.9,40),[.95,.985,1]]);V=[];F=[]
    pin=lambda x:1-.09*sum(np.exp(-((x*Lh/2-q)/1.5)**2) for q in(-10.5,10.5))
    for x in xs:
        rr=r*pin(x)*(1 if abs(x)<.94 else (.985 if abs(x)<.97 else .93 if abs(x)<.99 else .86))
        for t in a:V.append((x*Lh/2,rr*math.cos(t)*(1+.012*math.sin(5*t+x*9)),rr*math.sin(t)*(1+.012*math.cos(4*t-x*7))))
    m_=len(a)
    for i in range(len(xs)-1):
        for j in range(m_):F.append((i*m_+j,i*m_+(j+1)%m_,(i+1)*m_+(j+1)%m_,(i+1)*m_+j))
    ob=mesh('roll',(np.array(V)+c)/100,np.array(F));put(ob,OL)
    for sg in(-1,1):
        t=np.linspace(0,4.2*2*math.pi,190);rad=.7+(r*.9-.7)*t/t[-1];xx=sg*(Lh/2-.55)+0*t
        P=np.c_[xx,rad*np.cos(t),rad*np.sin(t)]+c
        ribbon(P,(1,0,0),1.7,1.05,OL,'spiral')
        d_=mesh('disc',(np.array([[sg*(Lh/2-1.2),0,0]]+[[sg*(Lh/2-1.2),r*.88*math.cos(q),r*.88*math.sin(q)] for q in a])+c)/100,np.array([(0,j+1,(j+1)%m_+1) for j in range(m_)]));put(d_,plain('in','3d4a2b',.95),False)
roll()
B=bvh()
for sx in(-1,1):
    x=10.5*sx
    # round the roll and down over the lid
    t=np.linspace(-.35*math.pi,1.25*math.pi,50);ribbon(np.c_[0*t+x,-1-7.9*np.cos(t),62.5+7.9*np.sin(t)],(1,0,0),3.1,.5,CR)
    P=front(B,[(x,56),(x,50),(x*.98,40),(x*.96,32.5)],.35);ribbon(P,(1,0,0),3.1,.5,CR)
    y=B.ray_cast(Ve((x*.97/100,-.8,.375)),Ve((0,1,0)))[0].y*100
    rbox('buckle',(x*.97,y-1.0,37.5),(4.9,1.5,4.6),CR,5,18,None,False);rbox('bslot',(x*.97,y-1.6,37.5),(3.2,.9,1.0),SLATE,5,12,None,False)
    # straps of the pocket
    P=front(B,[(x*.62,26),(x*.66,19),(x*.78,8),(x*.84,2.6)],.35,30);ribbon(P,(1,0,0),2.7,.45,CR)
# seams: piping where the lid and the pocket meet the body
def seam(pts,r=.28,mat=DRED,cyc=False):tube([tuple(p) for p in front(B,pts,.05,60,1.)],r,mat)
seam([(-17.2,40.7),(0,40.4),(17.2,40.7)],.32);seam([(-12.6,18.2),(0,17.9),(12.6,18.2)],.28);seam([(-11.8,8),(0,7.6),(11.8,8)],.22)
tube([(-3.2,-11.8,54.6),(-2.6,-12.6,56.2),(0,-13,57),(2.6,-12.6,56.2),(3.2,-11.8,54.6)],.55,SLATE)
# bottle in its net pocket, right side
bx,by=21.6,-3.5
def lathe(pr,mat,name,seg=56):
    a=np.linspace(0,2*math.pi,seg+1)[:-1];V=[(bx+r*math.cos(t),by+r*math.sin(t),z_) for r,z_ in pr for t in a];F=[(i*seg+j,i*seg+(j+1)%seg,(i+1)*seg+(j+1)%seg,(i+1)*seg+j) for i in range(len(pr)-1) for j in range(seg)]
    return put(mesh(name,np.array(V)/100,np.array(F)),mat,False)
lathe([(0,3),(4.2,3),(4.5,3.6),(4.5,27),(4.3,29),(3.5,31),(2.7,32.2),(2.6,33.6),(0,33.6)],STEEL,'bottle')
lathe([(2.9,33),(3.0,33.2),(3.0,36.6),(2.8,37),(1.3,37.1),(1.2,38.6),(0,38.7)],CAP,'cap')
lathe([(4.65,24.4),(4.75,24.6),(4.75,25.6),(4.65,25.8)],SLATE,'band')
lathe([(0,1),(5.2,1),(5.6,2),(5.7,6),(5.5,6.4)],RED,'cup');lathe([(5.5,17.6),(5.75,17.8),(5.75,19.6),(5.4,19.8)],OL,'hem')
lathe([(5.02,6),(5.05,18)],cloth('netin','56683c'),'netin')
for q in range(12):
    for sg in(-1,1):
        t=np.linspace(0,1,16);an=q/12*2*math.pi+sg*t*1.5;tube(np.c_[bx+5.4*np.cos(an),by+5.4*np.sin(an),6+12*t].tolist(),.16,OL)
# shoulder strap falling on the right side
from scipy.interpolate import make_interp_spline
K=np.array([(15,8,51),(21,8.5,50),(26,7.5,42),(28.2,5,31),(29.5,2,21),(30.5,-1,14.5)],float);t=np.linspace(0,1,len(K));P=make_interp_spline(t,K,3)(np.linspace(0,1,50));ribbon(P,(.25,1,.05),5.6,1.5,RED)
P2=make_interp_spline([0,.5,1],np.array([(30.2,-.4,16.5),(31,-2,10),(31.8,-3.6,4.2)]),2)(np.linspace(0,1,16));ribbon(P2,(.3,1,0),3.2,.5,CR);rbox('b3',(30.4,-1.2,14.6),(2.2,5,2.6),CR,5,16,None,False)

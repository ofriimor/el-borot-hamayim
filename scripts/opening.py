# The view on the launch screen: the Eilat mountains from above Timna, looking south, at first light.
# Real terrain (public terrain tiles, SRTM and others), low sun, and mist that gathers in the valleys.
# python3 scripts/opening.py  → public/brand/opening-phone.webp, opening-wide.webp   (needs numpy and Pillow)
import numpy as np,math,urllib.request,io,os,sys
from concurrent.futures import ThreadPoolExecutor
from PIL import Image,ImageFilter
STEP=1.0011
D=os.environ.get('DEM','/tmp/ebh-dem')+'/'
os.makedirs(D,exist_ok=True);Z=12
def txy(lat,lon):
    n=2**Z;return (lon+180)/360*n,(1-math.asinh(math.tan(math.radians(lat)))/math.pi)/2*n
def tile(a):
    x,y=a;f=f'{D}{Z}_{x}_{y}.png'
    if not os.path.exists(f):
        b=(urllib.request.urlopen(f'https://s3.amazonaws.com/elevation-tiles-prod/terrarium/{Z}/{x}/{y}.png',timeout=30).read());g=f+str(os.getpid());open(g,'wb').write(b);os.replace(g,f)
    p=np.asarray(Image.open(f).convert('RGB')).astype(np.float32);return p[...,0]*256+p[...,1]+p[...,2]/256-32768
def dem(lat,lon,km):
    x,y=txy(lat,lon);t=40075*math.cos(math.radians(lat))/2**Z;r=int(km/t)+1
    X=range(int(x)-r,int(x)+r+1);Y=range(int(y)-r,int(y)+r+1)
    with ThreadPoolExecutor(12) as e: T=list(e.map(tile,[(i,j) for j in Y for i in X]))
    n=len(X);H=np.block([[T[j*n+i] for i in range(n)] for j in range(len(Y))])
    return H,((x-X[0])*256,(y-Y[0])*256),t*1000/256
def smooth(H,s):
    k=np.exp(-np.arange(-6,7)**2/(2*s*s));k/=k.sum()
    H=np.apply_along_axis(lambda v:np.convolve(np.pad(v,6,'edge'),k,'valid'),0,H);return np.apply_along_axis(lambda v:np.convolve(np.pad(v,6,'edge'),k,'valid'),1,H).astype(np.float32)
def samp(A,x,y):
    x=np.clip(x,0,A.shape[1]-2.01);y=np.clip(y,0,A.shape[0]-2.01);i=x.astype(int);j=y.astype(int);u=x-i;v=y-j
    u=u*u*(3-2*u)*.3+u*.7;v=v*v*(3-2*v)*.3+v*.7
    return A[j,i]*(1-u)*(1-v)+A[j,i+1]*u*(1-v)+A[j+1,i]*(1-u)*v+A[j+1,i+1]*u*v
def render(lat,lon,az,fov,W,Hh,up=60,sun=(95,14),near=600,far=45000,pitch=.62,ex=1.25,vis=15000,eye=None):
    H,(cx,cy),m=dem(lat,lon,far/1000);H=smooth(H,.8)
    gy,gx=np.gradient(H*ex,m);sa,se=map(math.radians,sun)
    n=1/np.sqrt(gx*gx+gy*gy+1);L=(-gx*math.sin(sa)*math.cos(se)+gy*math.cos(sa)*math.cos(se)+math.sin(se))*n
    e=(float(samp(H,np.array([cx]),np.array([cy]))[0])+up)*ex if eye is None else eye*ex
    f=W/2/math.tan(math.radians(fov/2));c=(np.arange(W)-W/2+.5)/f;a=math.radians(az)
    dx=math.sin(a)+c*math.cos(a);dy=-math.cos(a)+c*math.sin(a)
    img=np.zeros((Hh,W,3),np.float32);img[...,0]=-1;top=np.full(W,Hh)
    d=near;pr=None
    while d<far:
        x=cx+dx*d/m;y=cy+dy*d/m;h=samp(H,x,y)*ex-d*d*(1+c*c)/(2*6371000*1.16)
        r=Hh*pitch-(h-e)/d*f
        rr=np.clip(np.ceil(r),0,Hh).astype(int);n=top-rr;q=np.nonzero(n>0)[0]
        if len(q):
            nn=n[q];xx=np.repeat(q,nn);yy=np.repeat(rr[q],nn)+np.arange(nn.sum())-np.repeat(np.cumsum(nn)-nn,nn)
            l=samp(L,x[q],y[q]);hh=(h[q]+d*d*(1+c[q]**2)/(2*6371000*1.16))/ex
            img[yy,xx,0]=d;img[yy,xx,1]=np.repeat(l,nn);img[yy,xx,2]=np.repeat(hh,nn);top[q]=rr[q]
        d*=STEP
    return img,vis,e/ex
def lerp(a,b,t): return a*(1-t[...,None])+b*t[...,None]
hexc=lambda s:np.array([int(s[i:i+2],16) for i in (0,2,4)],np.float32)
def colour(img,vis,dark='22393f',lit='c39a72',mid='7da3b1',haze='f3eadd',zen='c6e3f1',hor='f6ecdf',pitch=.62,warm=1.,base=250,fog=1.6,hs=170):
    d,l,h=img[...,0],img[...,1],img[...,2];Hh=d.shape[0]
    t=np.clip(np.arange(Hh)/(Hh*pitch),0,1)[:,None]*np.ones(d.shape[1])
    sky=lerp(hexc(zen),hexc(hor),np.clip((t-.2)/.8,0,1)**1.5)
    c=lerp(hexc(dark),hexc(lit),np.clip(l*1.35*warm,0,1)**1.1)
    f=1+fog*np.exp(-np.clip(h-base,0,None)/hs)*3
    a=1-np.exp(-np.maximum(d,0)/vis*f)
    c=lerp(c,hexc(mid),np.clip(a*1.3,0,1)*.7);c=lerp(c,hexc(haze),a**1.7*.97)
    return np.where((d<0)[...,None],sky,c)
def shadow_of(mask,h,w,px,py,size):
    """The pack's shadow: its own outline laid on the ground, away from the low sun and towards us, softer as it goes."""
    n=size;sh=np.zeros((h,w),np.float32);m=np.asarray(mask.resize((n,n),Image.LANCZOS)).astype(np.float32)/255
    for r in range(n):
        up=(n-1-r)/n                               # how high on the pack
        y=int(py+up*n*.34);x=int(px-n/2-up*n*1.15)
        if 0<=y<h:
            x0=max(0,x);x1=min(w,x+n)
            if x1>x0: sh[y,x0:x1]=np.maximum(sh[y,x0:x1],m[r,x0-x:x1-x]*(1-.75*up))
    a=Image.fromarray((sh*255).astype(np.uint8));near=np.asarray(a.filter(ImageFilter.GaussianBlur(n*.022))).astype(np.float32);far=np.asarray(a.filter(ImageFilter.GaussianBlur(n*.07))).astype(np.float32)
    k=np.clip((np.arange(h)-py)/(n*.34),0,1)[:,None];return (near*(1-k)+far*k)/255

# phone and wide: width, height, azimuth, field of view, horizon, size of the pack
P=dict(p=(1080,2160,190,17,.56,310),l=(2200,1375,190,34,.5,300))
ss=2
for k,(w,h,az,fov,pi,size) in P.items():
    i,vis,e=render(29.75,34.95,az,fov,w*ss,h*ss,sun=(257,12),up=450,near=1300,pitch=pi,vis=26000)
    o=colour(i,vis,pitch=pi,base=300,haze='f5ebde',hor='f5ebde')
    a=o.reshape(h,ss,w,ss,3).mean((1,3))
    # The pack stands on the nearest ridge, in the middle of the picture.
    col=i[:,w*ss//2,0];jump=np.nonzero((col[1:]>0)&(col[:-1]>col[1:]*1.12))[0];ridge=[j for j in jump if j<h*ss*.89][-1]//ss
    print(k,'ridges',[int(j)//ss for j in jump],'pack on',ridge)
    px,py=w//2,ridge+int(size*.10)
    pack=Image.open('public/brand/pack-512.png').convert('RGBA');art=pack.crop(pack.getbbox());side=max(art.size)
    sq=Image.new('RGBA',(side,side));sq.paste(art,((side-art.width)//2,side-art.height));sq=sq.resize((size,size),Image.LANCZOS)
    sh=shadow_of(sq.split()[3],h,w,px,py-int(size*.03),size)[...,None]
    gy,gx=np.mgrid[0:h,0:w];touch=np.exp(-((gx-px)/(size*.36))**2-((gy-py+size*.03)/(size*.045))**2)[...,None]*.62
    sh=np.maximum(sh,touch*1.25)
    a=a*(1-sh*.5)+hexc('1a3036')*sh*.5
    a+=np.random.default_rng(2).normal(0,1.0,(h,w,1))
    name='phone' if k=='p' else 'wide'
    Image.fromarray(np.clip(a+.5,0,255).astype(np.uint8)).save(f'public/brand/opening-{name}.webp',quality=96,method=6)
    # The pack on its own, in the same frame, so it can move by itself: evening out its colour with the light of the scene.
    q=np.asarray(sq).astype(np.float32);x=np.linspace(0,1,size)[None,:,None];y=np.linspace(0,1,size)[:,None,None]
    rgb=q[...,:3]*(np.array([.86,.89,.92])*(1-x)+np.array([1.04,1.0,.94])*x)
    rgb=rgb*(1-.12*y)+hexc('7d9aa3')*(.05+.10*y)
    q[...,3]*=1-.85*np.clip((y[...,0]-.945)/.05,0,1)               # it sinks into the ground instead of ending on it
    layer=np.zeros((h,w,4),np.uint8);layer[py-size:py,px-size//2:px-size//2+size]=np.dstack([np.clip(rgb,0,255),q[...,3:]]).astype(np.uint8)
    Image.fromarray(layer).save(f'public/brand/opening-{name}-pack.webp',quality=92,method=6)

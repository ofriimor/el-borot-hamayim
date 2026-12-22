# The view on the launch screen: the Eilat mountains from above Timna, looking south, at first light.
# Real terrain (public terrain tiles, SRTM and others), low sun, and mist that gathers in the valleys.
# python3 scripts/opening.py  → public/brand/opening-phone.webp, opening-wide.webp   (needs numpy and Pillow)
import numpy as np,math,urllib.request,io,os,sys
from concurrent.futures import ThreadPoolExecutor
from PIL import Image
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
# phone and wide: width, height, azimuth, field of view, horizon
P=dict(p=(1080,2160,197-5,17,.56),l=(2200,1375,197,34,.5))
ss=2
for k,(w,h,az,fov,pi) in P.items():
    i,vis,e=render(29.75,34.95,az,fov,w*ss,h*ss,sun=(257,12),up=450,near=1300,pitch=pi,vis=26000)
    o=colour(i,vis,pitch=pi,base=300,haze='f5ebde',hor='f5ebde')
    a=o.reshape(h,ss,w,ss,3).mean((1,3))
    a+=np.random.default_rng(2).normal(0,1.0,(h,w,1))
    im=Image.fromarray(np.clip(a+.5,0,255).astype(np.uint8));im.save(f'public/brand/opening-{"phone" if k=="p" else "wide"}.webp',quality=96,method=6)

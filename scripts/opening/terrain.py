# The ground of the launch screen: Nahal Samakh in the Golan and the Kinneret, from public terrain tiles (SRTM and others).
# Writes work/t.npz: metres around the camera, a detailed near grid, a coarse far grid, and the line of the stream.
import heapq, io, math, os, urllib.request
from concurrent.futures import ThreadPoolExecutor
import numpy as np
from PIL import Image
from scipy.ndimage import map_coordinates,gaussian_filter
DEM = os.environ.get("DEM", "/tmp/ebh-dem") + "/"
os.makedirs(DEM, exist_ok=True); os.makedirs("work", exist_ok=True)
ZOOM, STRETCH, LAT, LON = 12, 1.0, 32.8384, 35.7018


def tile(a):
    f = f"{DEM}{ZOOM}_{a[0]}_{a[1]}.png"
    if not os.path.exists(f):
        b = urllib.request.urlopen(f"https://s3.amazonaws.com/elevation-tiles-prod/terrarium/{ZOOM}/{a[0]}/{a[1]}.png", timeout=30).read()
        open(f + str(os.getpid()), "wb").write(b)
        os.replace(f + str(os.getpid()), f)
    p = np.asarray(Image.open(f).convert("RGB")).astype(np.float32)
    return p[..., 0] * 256 + p[..., 1] + p[..., 2] / 256 - 32768


def heights(km):
    n = 2**ZOOM
    x, y = (LON + 180) / 360 * n, (1 - math.asinh(math.tan(math.radians(LAT))) / math.pi) / 2 * n
    t = 40075 * math.cos(math.radians(LAT)) / n
    r = int(km / t) + 1
    X, Y = range(int(x) - r, int(x) + r + 1), range(int(y) - r, int(y) + r + 1)
    with ThreadPoolExecutor(12) as e:
        T = list(e.map(tile, [(i, j) for j in Y for i in X]))
    H = np.block([[T[j * len(X) + i] for i in range(len(X))] for j in range(len(Y))])
    k = np.exp(-(np.arange(-6, 7) ** 2) / (2 * 0.8**2))
    k /= k.sum()
    for ax in (0, 1):
        H = np.apply_along_axis(lambda v: np.convolve(np.pad(v, 6, "edge"), k, "valid"), ax, H)
    return H.astype(np.float32) * STRETCH, (x - X[0]) * 256, (y - Y[0]) * 256, t * 1000 / 256


H,cx,cy,m=heights(32)
def z(x,y): return map_coordinates(H,[cy-y/m,cx+x/m],order=3,mode='nearest')
def grid(x0,x1,y0,y1,s):
    X,Y=np.meshgrid(np.arange(x0,x1+1,s),np.arange(y0,y1+1,s));return X,Y,z(X,Y)
def noise(X,Y,scale,seed,oc=5,ridge=False):
    r=np.random.default_rng(seed);t=np.zeros(X.shape);a=1;tot=0
    for i in range(oc):
        g=r.normal(size=(256,256));u,v=(X/scale+i*17.3),(Y/scale+i*9.1)
        n=map_coordinates(g,[v%256,u%256],order=3,mode='grid-wrap')
        if ridge:n=1-2*np.abs(n)
        t+=a*n;tot+=a;a*=.5;scale/=2.03
    return t/tot
# near: 6.5 km west x +-2.6 km, 7 m
X,Y,Z=grid(-6600,900,-3000,3000,8.0)
gy,gx=np.gradient(gaussian_filter(Z,2),8.0);sl=np.hypot(gx,gy)
# stream: cheapest way down from the valley under the camera to the lake
s=4;Zs=Z[::s,::s];h,w=Zs.shape
lo=gaussian_filter(Zs,1)-gaussian_filter(Zs,14)
cost=np.exp((lo-np.percentile(lo,5))/7)+.03
yy=Y[::s,0];xx=X[0,::s]
j0=np.argmin(abs(xx-0));col=np.where(abs(yy)<1200,Zs[:,j0],1e9);src=(int(np.argmin(col)),int(j0))
D=np.full((h,w),1e18);P={};D[src]=0;q=[(0,src)];end=None
while q:
    d,(a,b)=heapq.heappop(q)
    if d>D[a,b]:continue
    if Zs[a,b]<-207 and xx[b]<-2500:end=(a,b);break
    for da in(-1,0,1):
        for db in(-1,0,1):
            i,j=a+da,b+db
            if (da or db) and 0<=i<h and 0<=j<w:
                nd=d+(cost[i,j]+max(0,Zs[i,j]-Zs[a,b])*2)*math.hypot(da,db)
                if nd<D[i,j]:D[i,j]=nd;P[i,j]=(a,b);heapq.heappush(q,(nd,(i,j)))
L=[end]
while L[-1]!=src:L.append(P[L[-1]])
L=np.array([(xx[b],yy[a]) for a,b in L[::-1]],float)
t=np.arange(len(L));L=np.c_[gaussian_filter(L[:,0],2),gaussian_filter(L[:,1],2)]
k=np.linspace(0,len(L)-1,len(L)*10);L=np.c_[np.interp(k,t,L[:,0]),np.interp(k,t,L[:,1])]
s_=np.r_[0,np.cumsum(np.hypot(*np.diff(L,axis=0).T))];d=np.gradient(L,axis=0);d/=np.hypot(*d.T)[:,None]+1e-9
L+=np.c_[-d[:,1],d[:,0]]*(26*np.sin(s_/75)+14*np.sin(s_/31+1))[:,None]
print('stream',len(L),L[0],L[-1],'cam ground',z(np.array([0.]),np.array([0.])),'src z',Zs[src])
from scipy.spatial import cKDTree
dist=cKDTree(L).query(np.c_[X.ravel(),Y.ravel()],distance_upper_bound=400)[0].reshape(X.shape);dist=np.minimum(dist,400)
Z=Z+noise(X,Y,140,1,5,True)*np.clip(sl*13,1.0,7)*np.clip(dist/60,0.1,1)+noise(X,Y,22,2,2)*.7
Z=np.where(Z>-209,Z-3.5*np.exp(-(dist/11)**2),Z)
Xf,Yf,Zf=grid(-31000,3000,-19000,19000,75.0)
inn=(Xf>-6560)&(Xf<860)&(Yf>-2960)&(Yf<2960);Zf=Zf-np.where(inn,60,0)
np.savez('work/t.npz',X=X.astype('f4'),Y=Y.astype('f4'),Z=Z.astype('f4'),dist=dist.astype('f4'),Xf=Xf.astype('f4'),Yf=Yf.astype('f4'),Zf=Zf.astype('f4'),L=L)

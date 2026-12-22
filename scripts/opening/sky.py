# Paints the sky behind the rendered land and writes public/brand/opening-{phone,wide}-{dawn,day}.webp
import numpy as np,sys
from PIL import Image
from scipy.ndimage import map_coordinates,gaussian_filter
DAWN_GAIN=1.15
rgb=lambda s:np.array([int(s[i:i+2],16) for i in(0,2,4)],float)
sm=lambda x,a,b:(lambda t:t*t*(3-2*t))(np.clip((x-a)/(b-a),0,1))
def fbm(x,y,seed,oc=9,rough=.55):
    r=np.random.default_rng(seed);t=0;a=1;n=0
    for i in range(oc):
        g=r.normal(size=(128,128));t=t+a*map_coordinates(g,[(y+i*7.7)%128,(x+i*3.1)%128],order=3,mode='grid-wrap');n+=a*a;a*=rough;x=x*2.03;y=y*2.03
    return t/n**.5
def sky(w,h,hor,fov,seed=6,amount=0.,sun=-.3):
    """hor: where the horizon stands (0 top..1); clouds lie on a flat layer above the land, so they shrink with distance"""
    f=w/2/np.tan(np.radians(fov/2));yy,xx=np.mgrid[0:h,0:w].astype(float);e=np.maximum((hor*h-yy)/f,0);u=(xx-w/2)/f
    a=np.where((e<.16)[...,None],rgb('f4efe4')+(rgb('d3e8f1')-rgb('f4efe4'))*sm(e,0,.16)[...,None],rgb('d3e8f1')+(rgb('b4d9ec')-rgb('d3e8f1'))*sm(e,.16,.55)[...,None])
    a=a+(rgb('c6e3f1')-a)*sm(e,.42,.62)[...,None]
    def dens(du,de):
        d=1/(np.maximum(e+de,0)+.055);X=(u+du)*d*1.5;Y=d*1.35;return fbm(X+seed,Y,seed)
    n=dens(0,0);l=dens(sun*.02,.016)
    m=sm(n,.55-amount,2.3-amount)*sm(e,.004,.03)*(1-sm(e,.13,.26))
    lit=np.clip(.62+(n-l)*.55,0,1)[...,None];c=rgb('c9d5de')*(1-lit)+rgb('fffaf0')*lit
    m=(m*.95)[...,None];return a*(1-m)+c*m
def mix(a,b,t):return a*(1-t)+b*t
for n,fov,p in(('phone',28,1),('wide',50,-3)):
    for k in('dawn','day'):
        r=np.asarray(Image.open(f'{sys.argv[1]}/f-{n}-{k}.png')).astype(float);h,w=r.shape[:2];f=w/2/np.tan(np.radians(fov/2));s=sky(w,h,.5+np.tan(np.radians(p))*f/h,fov)
        a=r[...,3:]/255;c=r[...,:3]
        if k=='dawn':
            g_=np.linspace(0,1,h)[:,None,None];s=mix(s,s*np.array([.93,.95,.985]),np.clip(g_*3,0,1))
            c=np.clip(c*DAWN_GAIN,0,255);l=c.mean(-1,keepdims=True);c=mix(c,l*np.array([.95,1.0,1.05]),.22)
        im=c*a+s*(1-a)+np.random.default_rng(2).normal(0,.8,(h,w,1));Image.fromarray(im.clip(0,255).astype('u1')).save(f'{sys.argv[2]}/opening-{n}-{k}.webp',quality=84,method=6)

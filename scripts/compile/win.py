import sys,json,os
sys.argv=['x']
from nk2 import osm
from concurrent.futures import ThreadPoolExecutor
# name: lon,lat,half-size km
W={'jorem':(35.538,32.672,2.6),'kadesh':(35.535,33.115,2.2),'achziv':(35.103,33.063,3.2),'eitan':(35.105,31.777,2.6),'pura':(34.775,31.49,2.4),'yorkeam':(35.02,30.945,2.2),'eshet':(35.21,30.5,3),'tzafit':(35.30,31.03,3),'mamshit':(35.065,31.025,2.4),'shehoret':(34.955,29.62,2.8),'redcan':(34.88,29.69,2.6),'keziv':(35.215,33.045,3),'dor':(34.92,32.635,3.2),'kamon':(35.36,32.905,3),'hittin':(35.47,32.81,3.6),'sharonb':(34.83,32.235,2.6),'palm':(34.71,31.935,2.6),'karkom':(34.74,30.285,3.4),'vardit':(35.025,30.355,2.8),'kina':(35.13,31.205,3.2),'bokek':(35.355,31.195,2.4),'tzviya':(35.30,32.895,2.6),'kursi':(35.67,32.82,3),'barkan':(35.42,32.49,2.8),'nitzanim':(34.61,31.735,3),'masada':(35.355,31.315,2.4),'perazim':(35.37,31.09,3),'shita':(35.31,33.075,2),'mor':(34.79,30.84,3),'avital':(35.80,33.115,3),'hatira':(34.99,30.92,3),'aloney':(35.17,32.73,2.6),'ambetsida':(35.62,32.90,2.8),'aminadav':(35.14,31.75,2.6),'lachish':(34.85,31.565,2.4),'taninim':(34.92,32.545,2.6),'yarkon':(34.91,32.105,2.6),'maayan':(35.35,32.545,3),'shokef':(35.02,32.69,3)}
def one(k):
    x,y,r=W[k];f=f'bb/w_{k}.json'
    if os.path.exists(f):return k,'have'
    try:
        a,b=r/95.5,r/111;e=osm((x-a,y-b,x+a,y+b));open(f,'w').write(json.dumps(dict(elements=e)));return k,len(e)
    except Exception as e:return k,repr(e)[:80]
if __name__=='__main__':
    with ThreadPoolExecutor(3) as ex:
        for r in ex.map(one,W):print(r,flush=True)

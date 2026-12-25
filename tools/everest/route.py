import numpy as np,json
from PIL import Image,ImageDraw
from scipy.ndimage import map_coordinates,gaussian_filter
z=np.load('data/near.npy');s=np.load('data/near_s2.npz')
E0,N0=482500,3104884
W=json.load(open('data/ways.json'))
order=['518618562','1576804926','1576804925','1380301536','1274622141','759644765']
r=[]
for k in order: 
    p=W[k]['p'][::-1]
    if r and np.hypot(p[0][0]-r[-1][0],p[0][1]-r[-1][1])>60: p=p[::-1]; print('flip',k)
    r+=p
r=np.array(r,float)
json.dump(r.tolist(),open('data/route.json','w'))
f=lambda E,N:map_coordinates(z,[[(N0-N)/8-.5],[(E-E0)/8-.5]],order=1)[0]
d=np.r_[0,np.cumsum(np.hypot(*np.diff(r,axis=0).T))]
print('len',d[-1])
for t in np.arange(0,d[-1],250):
    E=np.interp(t,d,r[:,0]);N=np.interp(t,d,r[:,1]);print(int(t),int(E),int(N),int(f(E,N)),end=' | ')
print()
P={'Everest':(492645,3095882,8849),'SSummit':(492664,3095541,8749),'Balcony':(493020,3095248,8400),'SCol':(493303,3094345,7907),'Lhotse':(493361,3092993,8516),'Nuptse':(488882,3093593,7864),'LhoLa':(487851,3098324,5981),'NCol':(492466,3098994,7042),'C2':(490081,3095164,6400),'C1':(487857,3095703,6060),'C3':(491916,3093758,7100),'BC':(485133,3097174,5364),'LhotseShar':(494468,3092634,8382),'Khumbutse':(487436,3099635,6636)}
for k,(E,N,h) in P.items(): print(k,h,int(f(E,N)))
rgb=np.dstack([np.where(s['a_'+b]>0,s['a_'+b],s['s_'+b]) for b in ['red','green','blue']]).astype(float)
im=Image.fromarray(np.uint8(255*np.clip(rgb/13000,0,1)**.7)); d2=ImageDraw.Draw(im)
gy,gx=np.gradient(z,8);sh=np.clip((1+ -gx*.7+ gy*-.7)/np.sqrt(1+gx**2+gy**2),0,1.6)/1.6
h=Image.fromarray(np.uint8(sh*255)).convert('RGB');d3=ImageDraw.Draw(h)
q=[((E-E0)/8,(N0-N)/8) for E,N in r]
for dd in(d2,d3):
    dd.line(q,fill=(255,0,0),width=2)
    for k,(E,N,_) in P.items(): x,y=(E-E0)/8,(N0-N)/8; dd.ellipse([x-4,y-4,x+4,y+4],outline=(0,0,255),width=2);dd.text((x+6,y-5),k,fill=(0,0,255))
box=(250,800,1550,1650)
im.crop(box).save('data/check1.png');h.crop(box).save('data/check2.png')
a=lambda b:np.where(s['a_'+b]>0,s['a_'+b],s['s_'+b]).astype(float)
nd=(a('green')-a('swir16'))/(a('green')+a('swir16')+1); print('ndsi',np.percentile(nd,[5,25,50,75,95]))
Image.fromarray(np.uint8(np.clip(nd,0,1)*255)).crop(box).save('data/check3.png')

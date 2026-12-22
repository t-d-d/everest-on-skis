# python tools/ridge.py cloud.npz   (the 3D points measured from drone film; not in this repo, see README)
# Detailed summit ridge: a 1 m patch added to the 8 m satellite terrain, plus the line of the cornice edge and of the footpath.
import json,sys,pathlib,numpy as np
from PIL import Image
from scipy.ndimage import map_coordinates as mc,gaussian_filter as G,distance_transform_edt as edt
GAME=str(pathlib.Path(__file__).resolve().parents[1])+'/'; DATA=GAME+'data/ridge/'; SHIFT=np.array([5.,0,0])
a=np.array(Image.open(GAME+'assets/near_h.png').convert('RGB')).astype('f8'); near=(a[...,0]*256+a[...,1])/7
def base(x,z):
    x,z=np.asarray(x,'f8'),np.asarray(z,'f8'); r=mc(near,[np.atleast_1d(z+8192)/8-.5,np.atleast_1d(x+8192)/8-.5],order=3,prefilter=False); return r if x.ndim else float(r[0])
X0,Z0,W,H=1840,680,240,530   # patch corner and size in metres
D=np.load(sys.argv[1]); P=D['X']+SHIFT; O=json.load(open(DATA+'marks.json')); rt=json.load(open(GAME+'assets/routes.json'))
sm=lambda v,s:np.array([np.average(v[max(0,i-3*s):i+3*s+1],axis=0,weights=np.exp(-.5*((np.arange(max(0,i-3*s),min(len(v),i+3*s+1))-i)/s)**2)) for i in range(len(v))])
sms_=lambda x,a,b:(lambda t:t*t*(3-2*t))(np.clip((x-a)/(b-a),0,1)); noise1=lambda u:np.interp(np.mod(u,300),np.arange(300),np.random.default_rng(31).random(300))
def rs(L,step=1.): L=np.asarray(L,'f8'); d=np.r_[0,np.cumsum(np.hypot(*np.diff(L[:,[0,2]],axis=0).T))]; t=np.arange(0,d[-1],step); return np.c_[[np.interp(t,d,L[:,k]) for k in range(3)]].T
# footpath: every mark, evened out along the ridge
p=np.array([m[:3] for m in O['path']])+SHIFT; bins=np.arange(812,1134,9.); q=[]
for b in bins:
    k=abs(p[:,2]-b)<9
    if k.any(): w=np.exp(-((p[k,2]-b)/4.5)**2); q.append([np.average(p[k,0],weights=w),np.average(p[k,1],weights=w),b])
path=np.array(q)
# edge: marks where there are any, otherwise just outside the path; then on round the summit to the north-east, and over the South Summit
l=np.array([m[:3] for m in O['lip'] if not(860<m[2]<870)])+SHIFT; q=[]
for x,y,z in path:
    k=abs(l[:,2]-z)<7; w=np.exp(-((l[k,2]-z)/3.5)**2) if k.any() else None
    q.append([max(np.average(l[k,0],weights=w)-.8,x+1.3) if k.any() else x+1.9,np.average(l[k,1],weights=w) if k.any() else y+1.2,z])
ss=(1972+8,1151); B=lambda x,z:base(x,z)
lip=np.array([[1998,B(1998,700),700],[1986,B(1986,725)+1,725],[1973,B(1973,748)+2,748],[1961,B(1961,770)+2,770],[1954,8845.5,787],[1951.5,8848.9,799]]+q+[[2000.5,8747.5,1141],[2001.5,8750,1152],[2004,B(2004,1170)+1.5,1170],[2009,B(2009,1192)+.5,1192],[2013,B(2013,1206),1206]]); path=np.r_[path,[[1997,8748.5,1145],[1998,8748.5,1153],[2000,B(2000,1170),1170],[2005,B(2005,1190),1190]]]
path=np.r_[[[1949,8848.4,802.5]],path]; lip=rs(lip,2.); lip=rs(sm(lip,1),2.); path=rs(path,1.); path=sm(path,3)
# swollen heads along the edge, each read off the film: where, how far out, how far up, length towards the north and the south
HEADS=[(806,.6,.6,5,8),(851,2.8,2.1,4,26),(875,2.,2.6,14,9),(917,2.6,2.3,4,7),(938,1.2,1.,6,6),(966,1.5,1.2,7,7),(995,1.,1.,6,6),(1020,1.1,.7,7,6),(1040,1.8,.9,9,5),(1053,1.,.6,5,4),(1062,1.6,1.1,5,2.5),(1092,.3,.9,2.5,2)]
z=lip[:,2]; out=np.zeros(len(z)); head=np.zeros(len(z)); near_=sms_(z,1093,1099)*(1-sms_(z,1128,1138)) # near the South Summit the edge runs right beside the path
for c,o,u,a_,b_ in HEADS: g=np.clip(1-(np.where(z<c,(c-z)/a_,(z-c)/b_))**2,0,1)**.7; out=np.maximum(out,o*g); head=np.maximum(head,u*g)
wob=(noise1(z/3.7)*.7-.35)*sms_(z,800,815); tg=np.gradient(lip[:,[0,2]],axis=0); tg/=np.linalg.norm(tg,axis=1)[:,None]; lip[:,0]+=tg[:,1]*(out*.6+wob); lip[:,2]-=tg[:,0]*(out*.6+wob)
lip[:,0]-=near_*(1.2+1.3*sms_(z,1110,1120)); lip[:,1]-=near_*1.3
print('edge',len(lip),'points; heights',lip[::20,1].round())
yy,xx=np.mgrid[0:H+1,0:W+1]; gx=X0+xx.astype('f8'); gz=Z0+yy.astype('f8'); bs=base(gx,gz)
# signed distance to the edge: + is the east side
d=np.full(gx.shape,1e9); sg=np.zeros(gx.shape); t=np.zeros(gx.shape); ly=np.zeros(gx.shape)
for i in range(len(lip)-1):
    A,C=lip[i],lip[i+1]; dx,dz=C[0]-A[0],C[2]-A[2]; u=np.clip(((gx-A[0])*dx+(gz-A[2])*dz)/(dx*dx+dz*dz),0,1); ex,ez=gx-A[0]-u*dx,gz-A[2]-u*dz; r=np.hypot(ex,ez); k=r<d; d[k]=r[k]; sg[k]=np.sign(ex*dz-ez*dx)[k]; t[k]=(i+u[k])*2; ly[k]=(A[1]+(C[1]-A[1])*u)[k]
s=d*sg
# west side: heights measured from the film, spread between the points, fading out where there are none
nrm=lambda v,w,k:(G(v*w,k),G(w,k))
V=np.zeros(gx.shape);N=np.zeros(gx.shape); j=np.round(P[:,2]-Z0).astype(int);i=np.round(P[:,0]-X0).astype(int); ok=(i>=0)&(i<=W)&(j>=0)&(j<=H); dy=P[:,1]-base(P[:,0],P[:,2]); ok&=abs(dy)<16
ok&=s[np.clip(j,0,H),np.clip(i,0,W)]<.5
dens=G(np.histogram2d(P[ok,2]-Z0,P[ok,0]-X0,bins=[np.arange(-.5,H+1.5),np.arange(-.5,W+1.5)])[0],2.5); ok[ok]=dens[j[ok],i[ok]]>.22
o=np.lexsort((dy[ok],i[ok],j[ok])); ji=(j[ok]*(W+1)+i[ok])[o]; dv=dy[ok][o]; u,st,ct=np.unique(ji,return_index=True,return_counts=True); med=np.array([np.median(dv[a:a+c]) for a,c in zip(st,ct)]); V.flat[u]=med; N.flat[u]=np.minimum(ct,6)/6
for q in lip: # hold the edge
    a_,b_=int(round(q[2]-Z0)),int(round(q[0]-X0))
    if 0<=a_<=H and 0<=b_<=W: V[a_,b_]=q[1]-base(q[0],q[2]); N[a_,b_]=2.
for q in path: a_,b_=int(round(q[2]-Z0)),int(round(q[0]-X0)); V[a_,b_]=q[1]-base(q[0],q[2]); N[a_,b_]=1.5
D_=np.zeros(gx.shape); w0=np.zeros(gx.shape)
for k,f in ((2.2,.3),(5,.12),(11,.04)): v,w=nrm(V,N,k); c=np.clip(w/f*2,0,1)*(1-w0); D_+=c*v/np.maximum(w,1e-9); w0+=c
west=bs+D_/np.maximum(w0,1e-6)*np.clip(w0,0,1); sms=lambda a,b,x:(lambda t:t*t*(3-2*t))(np.clip((x-a)/(b-a),0,1))
rng=np.random.default_rng(4)
def noise(u,v,seed): r=np.random.default_rng(seed).random((64,64)); return mc(r,[np.mod(v,64),np.mod(u,64)],order=1,mode='grid-wrap')
rid=lambda u,v,sd:1-abs(noise(u,v,sd)*2-1)
z01=sms(1010,1040,gz)*(1-sms(1110,1135,gz))
# vertical grooves on the steep west side by the Hillary Step, as in the film
west=west+np.interp(t/2,np.arange(len(lip)),head)*np.exp(-((s+.6)/2.4)**2)*(s<=0)
fu=t/8.5+noise(t/14,-s/22,6)*1.1+noise(t/5,-s/9,16)*.25; gul=np.abs(np.sin(np.pi*fu)); am=.35+1.1*noise(fu.round(),fu*0+3.5,17) # rounded ribs with sharp gullies between
fl=((gul**.7-.72)*4.6*am+(np.abs(np.sin(np.pi*(t/3.3+noise(t/6,-s/12,18)*1.3)))-.64)*.7)*sms(3,11,-s)*(1-sms(40,66,-s)); west=west+fl*(.07+1.1*z01)
# east side: straight down under the cornice, then the grooved face
e=np.maximum(s,0); W_=np.where(e<4,2.3*e,9.2+1.28*(e-4)); fe=(rid(t/7+noise(t/9,e/30,5),e/70,3)*2.6+rid(t/3.1,e/50,4)*.9-1.7)*sms(3,10,e); east=ly+np.interp(t/2,np.arange(len(lip)),head)*np.exp(-(e/2.1)**2)-W_+fe; k=sms(20,46,e); east=east*(1-k)+np.minimum(bs,east+30)*k
h=np.where(s>0,east,west); dl=h-bs
edge=np.minimum.reduce([xx,yy,W-xx,H-yy]).astype('f8'); far=1-sms(52,80,abs(s)); ends=sms(692,722,gz)*(1-sms(1172,1200,gz)); dl*=sms(0,10,edge)*far*ends
# a trough for the footpath
pd=np.full(gx.shape,1e9)
for q in path: pd=np.minimum(pd,np.hypot(gx-q[0],gz-q[2]))
dl-=.22*np.exp(-(pd/.8)**2)
r_=np.hypot((gx-1950)*1.1,(gz-800)*.8); dl-=1.7*(1-np.exp(-r_/5))*np.exp(-(r_/19)**2)   # the top is a point, not a dome
# rock islands seen in the film (map position from the frame), a pinch of rock lower down on the face
cams=json.load(open(DATA+'cams.json')); c=np.array(cams['s242/014.jpg']); R=c[3:12].reshape(3,3); Q=(D['X']-c[:3])@R.T; uv=np.c_[Q[:,0]/Q[:,2]*c[12]+c[13]/2,Q[:,1]/Q[:,2]*c[12]+c[14]/2]/2; rock=np.zeros(gx.shape); rk=[]
for (u,v,r) in [(305,378,3.0),(112,372,1.7),(85,362,1.6),(138,488,2.0),(452,402,1.1),(345,450,1.0),(418,448,.9),(362,492,1.5),(60,340,1.0)]:
    dd=np.hypot(uv[:,0]-u,uv[:,1]-v); m=np.argsort(dd)[:9]; w=np.median(P[m],0); rk.append([*w.round(1),r]); g=np.sqrt((gx-w[0])**2+(bs+dl-w[1])**2*.8+(gz-w[2])**2)/(r*.8)*(.75+.5*noise(gx/1.6,gz/1.6+(bs+dl)/1.6,12)); rock=np.maximum(rock,1-sms(.6,1.5,g)); dl+=.7*r*.35*np.exp(-g**2)
print('rocks',rk)
own=(1-sms(24,44,np.where(s>0,s,-s)))*ends # where the film decides, not the satellite's rock map
rock=np.where(own>.5,1+np.round(254*rock),0)
v=np.clip(np.round((dl+200)*150),0,65535).astype(int); im=np.stack([v>>8,v&255,rock.astype(int)],-1).astype('u1'); Image.fromarray(im).save(GAME+'assets/ridge.png',optimize=True)
over=.6+out*1.1+1.*noise(np.arange(len(lip))/4.,np.full(len(lip),3.),8)**1.5+.7*noise(np.arange(len(lip))/11.,np.full(len(lip),7.),9); 
over*=1-.75*near_; q_=sms_(lip[:,2],792,815); over=over*q_+1.5*(1-q_)
over*=sms(700,740,lip[:,2])*(1-sms(1150,1185,lip[:,2])); print('overhang',over.min().round(1),over.max().round(1))
json.dump({'x':X0,'z':Z0,'w':W+1,'h':H+1,'lip':[[round(float(v),2) for v in (*q,o)] for q,o in zip(lip,over)],'path':[[round(float(q[0]),2),round(float(q[2]),2)] for q in path]},open(GAME+'assets/ridge.json','w'),separators=(',',':'))
import os; print(os.path.getsize(GAME+'assets/ridge.png'),os.path.getsize(GAME+'assets/ridge.json'),'bytes; change',dl.min().round(1),dl.max().round(1))

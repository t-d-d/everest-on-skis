# python tools/ridge.py cloud.npz relief.npz face.npz   (the 3D points measured from drone film; not in this repo, see README)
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
HEADS=[(806,.6,.6,5,8),(851,2.8,2.1,4,26),(875,2.,2.6,14,9),(917,2.6,2.3,4,7),(938,1.2,1.,6,6),(966,1.5,1.2,7,7),(995,1.,1.,6,6),(1020,1.1,.7,7,6),(1040,1.8,.55,9,5),(1053,1.,.6,5,4),(1062,1.6,1.1,5,2.5),(1092,.3,.9,2.5,2)]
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
e=np.maximum(s,0); W_=np.where(e<4,2.3*e,9.2+1.28*(e-4)); fe=.2*(rid(t/7+noise(t/9,e/30,5),e/70,3)*2.6+rid(t/3.1,e/50,4)*.9-1.7)*sms(3,10,e); east=ly+np.interp(t/2,np.arange(len(lip)),head)*np.exp(-(e/2.1)**2)-W_+fe; k=sms(20,46,e); east=east*(1-k)+np.minimum(bs,east+30)*k
h=np.where(s>0,east,west); dl=h-bs
edge=np.minimum.reduce([xx,yy,W-xx,H-yy]).astype('f8'); far=1-sms(52,80,abs(s)); ends=sms(692,722,gz)*(1-sms(1172,1200,gz)); dl*=sms(0,10,edge)*far*ends
# a trough for the footpath
pd=np.full(gx.shape,1e9)
for q in path: pd=np.minimum(pd,np.hypot(gx-q[0],gz-q[2]))
dl-=.22*np.exp(-(pd/.8)**2)
r_=np.hypot((gx-1950)*1.1,(gz-800)*.8); dl-=1.7*(1-np.exp(-r_/5))*np.exp(-(r_/19)**2)   # the top is a point, not a dome
# the west side by the Hillary Step, measured closely (relief.npz): d metres out from a tilted sheet hung from the footpath, every .2 m
from scipy.ndimage import median_filter as MF,binary_erosion as BE,grey_closing as GC,gaussian_filter1d as G1
from scipy.interpolate import griddata
F=np.load(sys.argv[2]); T_=np.radians(50); UP=(np.cos(T_),np.sin(T_)); NO=(-np.sin(T_),np.cos(T_)); st=.2; PAD=60
z_=F['z'][0]; s_=np.r_[F['s'][0,0]-st*np.arange(PAD,0,-1),F['s'][:,0]]; pad=lambda a,v:np.r_[np.full((PAD,a.shape[1]),v,'f8'),a]
lum=np.nan_to_num(F['ph'][...,1]); zz,ss_=np.meshgrid(z_,s_); ax,ay=F['ax'],F['ay']; wx=lambda d:ax+ss_*UP[0]+d*NO[0]; wy=lambda d:ay+ss_*UP[1]+d*NO[1]
HH=lambda x,z:bs_(x,z)+mc(dl,[np.clip(z-Z0,0,H),np.clip(x-X0,0,W)],order=1); bs_=lambda x,z:mc(near,[(z+8192)/8-.5,(x+8192)/8-.5],order=3,prefilter=False)
ds=np.arange(12,-12.01,-.25); prior=np.full(zz.shape,np.nan)
for d_ in ds: k=np.isnan(prior)&(wy(d_)<=HH(wx(d_),zz)); prior[k]=d_
prior=G(np.where(np.isnan(prior),0,prior),4)
Es=pad(F['D'],0); far_=pad(F['far'],0); L_=pad(lum,0); ok=pad(F['ok'],0)>0
from scipy.ndimage import distance_transform_edt as edt_
M_=sms(0,3.5,edt_(ok)*st); base_=G(np.where(ok,Es,far_),30)*0+far_
# below what the camera saw, the ribs run on and die out
det=Es-far_; low=np.array([np.argmax(ok[:,i]) if ok[:,i].any() else -1 for i in range(len(z_))]); run=np.zeros(len(z_))
for i,b in enumerate(low):
    if b>=0: run[i]=det[b+8:b+26,i].mean()
run=G1(run,2); below=np.where((low>=0)[None],(np.where(low>=0,low,0)[None]-np.arange(len(s_))[:,None])*st,1e3); ext=run[None]*(1-sms(4,18,below))*(below<900)
Df=Es*M_+(prior+ext)*(1-M_)
snow=np.where(ok,L_,235.); g_=G(snow,.8); dark=np.clip((GC(g_,(13,13))-g_-3)/20,0,1)**.8; rockm=np.clip((192-L_)/26,0,1)*ok*(ss_<-2.5); rockm=G(rockm,.5); near_rock=G(rockm,3)>.02
Df+=-.42*dark*(~near_rock)*M_+rockm*(.30+.011*np.clip(snow-G(snow,3),-35,35))
side=np.minimum(zz-z_[0],z_[-1]-zz); hol=np.clip((G(Df,5)-Df)*1.6+.55*G(dark*(~near_rock)*M_,.7),-.35,.85)
tuck=1-sms(0,1.6,np.minimum(np.minimum(side,ss_-s_[0]),-.6-ss_))
# the lower face down past the South Summit (face.npz): the satellite's shape with rocks and ribs off the film. Where both see the same place the close one wins; each dips under the other at the seam.
K=np.load(sys.argv[3]); fz,fs=K['z'][0],K['s'][:,0]; fst=round(float(fz[1]-fz[0]),3); fok=K['ok']; fin=edt_(np.pad(fok,1))[1:-1,1:-1]*fst
at=lambda a,z,s,z0,s0,q,o:mc(a.astype('f8'),[(s-s0)/q,(z-z0)/q],order=1,mode='constant',cval=o)
win=(edt_(ok)-edt_(~ok))*st                              # metres inside (+) or outside (-) what the close shots saw
w_f=at(win,K['z'],K['s'],z_[0],s_[0],st,-99); f_w=at(fin,zz,ss_,fz[0],fs[0],fst,0)
give=sms(1.5,3.5,f_w)*sms(.5,2.5,-win); tuck=np.maximum(tuck,give); keepw=~((f_w>4.5)&(win<-3.5))
fr=G(K['rock'],.45); fl_=np.nan_to_num(K['ph'][...,1]); fade=sms(0,4,fin)*(1-sms(-2.5,.5,w_f)); fd=K['P']+1.7*K['rel']*fade+fade*G(np.clip(fr*1.4,0,1),.8)*(.55+.012*np.clip(fl_-G(fl_,3),-35,35))
fr=fr*(1-(1-sms(5.5,7.5,-K['s']))*sms(1078,1090,K['z'])); calm=(1-sms(12,20,-K['s']))*sms(1078,1090,K['z']); gd=np.full(K['z'].shape,np.nan) # his line up to the South Summit: the ground stays as it was, only the rocks are drawn on it
for d_ in np.arange(20,-20.01,-.2): k=np.isnan(gd)&(K['ay']+K['s']*UP[1]+d_*NO[1]<=HH(K['ax']+K['s']*UP[0]+d_*NO[0],K['z'])); gd[k]=d_
gd=np.where(np.isnan(gd),K['P'],gd); fd=fd+(G(gd,1)+.05-fd)*calm
ftuck=np.maximum(1-sms(0,2.4,np.minimum(fin,-.6-K['s'])),sms(-.5,2,w_f)); keepf=fok&(w_f<3.5); fh=np.clip((G(fd,4)-fd)*1.3,-.35,.7)
Df=np.maximum(Df,G(Df,7)-.85); mx=sms(1.5,3.5,f_w)*sms(-3.,.5,-win); Df=Df+(at(fd,zz,ss_,fz[0],fs[0],fst,0)-Df)*mx # the two meet at the same height
# the 1 m ground under his skis follows the same surfaces
FX=lambda d:K['ax']+K['s']*UP[0]+d*NO[0]; FY=lambda d:K['ay']+K['s']*UP[1]+d*NO[1]; own2=np.zeros(gx.shape); rock=np.zeros(gx.shape)
for px,py,pz,ps,r_,tk,ko in ((FX(fd),FY(fd),K['z'],K['s'],fr,ftuck,keepf),(wx(Df),wy(Df),zz,ss_,rockm,tuck,keepw)):
    k=(ps<-.8)&ko; pts=(px[k][::3],pz[k][::3]); nh,nr,nw=(griddata(pts,a[k][::3],(gx,gz)) for a in (py,r_,1-tk)); far_off=griddata(pts,np.zeros(len(pts[0])),(gx,gz),method='nearest')
    cnt=np.histogram2d(pz[k]-Z0,px[k]-X0,bins=[np.arange(-.5,H+1.5),np.arange(-.5,W+1.5)])[0]>0; k=np.isfinite(nh)&(s<-1.2)&G(cnt*1.,.8).__gt__(.4); f_=np.clip(nw[k],0,1); dl[k]+=(nh-bs-dl)[k]*f_; rock[k]=rock[k]*(1-f_)+np.clip(nr[k]*1.3,0,1)*f_; own2[k]=np.maximum(own2[k],f_)
def sheet(name,off,r,ho,keep,z0,s0,q,step,top,ax,ay,down=None,side=1):
    down=down or step; n=off.shape; I=np.meshgrid(np.arange(0,min(n[0]-1,(top-s0)/q),down/q),np.arange(0,n[1]-1,step/q),indexing='ij'); g=lambda a:mc(a.astype('f8'),I,order=1); o_,r3,h3=g(off),g(r),g(ho); kp=g(keep)>.5; shp=o_.shape
    v=np.clip((o_+32)*1000,0,65535).astype(int); v[~kp]=int(32000); r3=r3*kp; h3=h3*kp; im=np.stack([v>>8,v&255,(r3*255).clip(0,255).astype(int)],-1); im2=np.stack([((h3+.4)/1.25*255).clip(0,255).astype(int),kp*255,kp*0],-1); Image.fromarray(np.r_[im,im2].astype('u1')).save(GAME+'assets/%s.png'%name,optimize=True)
    c=lambda a:[round(float(np.interp(i*step/q,np.arange(len(a)),a)),2) for i in range(shp[1])]; json.dump({'w':shp[1],'h':shp[0],'z':float(z0),'s':round(float(s0),2),'step':step,'down':down,'side':side,'x':c(ax),'y':c(ay)},open(GAME+'assets/%s.json'%name,'w'),separators=(',',':')); print(name,shp,'points drawn',kp.sum(),'rock',round(((r3>.5)&kp).sum()*step*down),'m2',os.path.getsize(GAME+'assets/%s.png'%name),'bytes')
import os
sheet('wall',Df-.5*tuck,rockm,hol,keepw,z_[0],s_[0],st,.3,-.4,ax,ay); sheet('face',fd-.4*ftuck,fr,fh,keepf,fz[0],fs[0],fst,.6,-.4,K['ax'],K['ay'])
# the east face: long snow flutes with sharp crests and round gullies, rock coming through between them lower down (character from a 2022 drone film; not measured)
ez=np.arange(806.,1188.,.5); es=np.arange(-118.,-1.,.5); EZ,ES=np.meshgrid(ez,es); lo_=np.argsort(lip[:,2]); ex_,ey_=(G1(np.interp(ez,lip[lo_,2],lip[lo_,i]),6) for i in (0,1)); EX=lambda d:ex_-ES*UP[0]-d*NO[0]; EY=lambda d:ey_+ES*UP[1]+d*NO[1]
P_=np.full(EZ.shape,np.nan)
for d_ in np.arange(40,-60.01,-.5): k=np.isnan(P_)&(EY(d_)<=HH(EX(d_),EZ)); P_[k]=d_
P_=G(np.nan_to_num(P_),3); dn=-ES; warp=noise(EZ/17,dn/55,41)*2.4+noise(EZ/6,dn/22,42)*.6; fu_=(EZ-.10*dn)/6.2+warp; crest=1-np.abs(np.sin(np.pi*fu_)); amp=.55+1.1*noise(np.round(fu_),dn/45+3.5,43); fine_=1-np.abs(np.sin(np.pi*((EZ-.1*dn)/2.3+warp*2.1)))
lump=np.clip(noise(EZ/5,dn/7,44)-.66,0,1)*4*sms(8,20,dn)
es_=sms(0,14,EZ-ez[0])*sms(0,14,ez[-1]-EZ)*sms(1.5,9,dn)*(1-sms(100,116,dn)); FL=(crest**1.15*2.5*amp-.8+.45*fine_*(.4+crest)+lump*crest)*es_; FL=np.where(FL>0,FL*sms(5,16,dn),FL) # nothing may stick up above the edge
msk=np.array(Image.open(GAME+'assets/near_m.webp').convert('RGB'))[...,0]/255.; sr=mc(msk,[(EZ+8192)/8-.5,(EX(P_)+8192)/8-.5],order=1); er=np.clip((G(sr,3)*1.25+sms(22,60,dn)*.22-.8*crest*amp-.58+(noise(EZ/9,dn/13,45)-.5)*1.7+(noise(EZ/1.6,dn/3,46)-.5)*.75)*2.2,0,1)*sms(12,26,dn); er=er*es_+sr*(1-es_)*sms(12,26,dn); ed=P_+FL-.25*er; eh=np.clip((.42-crest)*.75,-.3,.45)*es_
px,py=EX(ed),EY(ed); k=np.ones(EZ.shape,bool); pts=(px[k][::2],EZ[k][::2]); nh,nr,nw=(griddata(pts,a_[k][::2],(gx,gz)) for a_ in (py,er,es_)); k=np.isfinite(nh)&(s>1.5)&(edge>8); dl[k]+=(nh-bs-dl)[k]*nw[k]; rock[k]=nr[k]; own2[k]=np.maximum(own2[k],(nw[k]>.5)*1.)
sheet('east',ed-.5*(1-es_),er,eh,np.ones(EZ.shape),ez[0],es[0],.5,.75,-1.5,ex_,ey_,2.,-1)
own=np.maximum((1-sms(24,44,np.where(s>0,s,-s)))*ends,own2) # where the film decides, not the satellite's rock map
rock=np.where(own>.5,1+np.round(254*rock),0)
v=np.clip(np.round((dl+200)*150),0,65535).astype(int); im=np.stack([v>>8,v&255,rock.astype(int)],-1).astype('u1'); Image.fromarray(im).save(GAME+'assets/ridge.png',optimize=True)
over=.6+out*1.1+1.*noise(np.arange(len(lip))/4.,np.full(len(lip),3.),8)**1.5+.7*noise(np.arange(len(lip))/11.,np.full(len(lip),7.),9); 
over*=1-.75*near_; q_=sms_(lip[:,2],792,815); over=over*q_+1.5*(1-q_)
over*=sms(700,740,lip[:,2])*(1-sms(1150,1185,lip[:,2])); print('overhang',over.min().round(1),over.max().round(1))
json.dump({'x':X0,'z':Z0,'w':W+1,'h':H+1,'lip':[[round(float(v),2) for v in (*q,o)] for q,o in zip(lip,over)],'path':[[round(float(q[0]),2),round(float(q[2]),2)] for q in path]},open(GAME+'assets/ridge.json','w'),separators=(',',':'))
import os; print(os.path.getsize(GAME+'assets/ridge.png'),os.path.getsize(GAME+'assets/ridge.json'),'bytes; change',dl.min().round(1),dl.max().round(1))

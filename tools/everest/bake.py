import numpy as np,json,rasterio,os
from PIL import Image
from scipy.ndimage import gaussian_filter as G,map_coordinates,distance_transform_edt,median_filter,binary_erosion
from rasterio.merge import merge
from rasterio.warp import reproject,Resampling
from rasterio.transform import from_origin
from skimage.graph import route_through_array
from skimage.draw import polygon
E0,N0,n,R=482500,3104884,2048,8
src=[rasterio.open(p) for p in ['data/N27_00_E086.tif','data/N28_00_E086.tif','data/N27_00_E087.tif','data/N28_00_E087.tif']]
m,t=merge(src,bounds=(86.2,27.4,87.7,28.6)); m=m[0]
row=int(round((t.f-28.0)/-t.e)); print('seam rows',[round(float(x),1) for x in m[row-3:row+4,2600]])
print('rowdiff',[round(float(np.abs(m[r+1]-m[r]).mean()),2) for r in range(row-5,row+5)])
for k,r in enumerate(range(row-1,row+1)): m[r]=m[row-2]+(m[row+1]-m[row-2])*(k+1)/3
def rp(l,top,n,res,rs):
    o=np.zeros((n,n),'f4'); reproject(m,o,src_transform=t,src_crs=src[0].crs,dst_transform=from_origin(l,top,res,res),dst_crs='EPSG:32645',resampling=rs); return o
z=rp(E0,N0,n,R,Resampling.cubic); far=rp(490692-49152,3096692+49152,1536,64,Resampling.average)
yy,xx=np.mgrid[0:n,0:n]; EE=E0+(xx+.5)*R; NN=N0-(yy+.5)*R
f=lambda a,E,N:map_coordinates(a,[(N0-np.asarray(N))/R-.5,(np.asarray(E)-E0)/R-.5],order=1)
# 8 m elevation (NASA HMA_DEM8m_MOS). Its heights are above the ellipsoid: +28 m gives height above sea level here.
hd=rasterio.open('data/hma.tif'); o=np.full((n,n),np.nan,'f4')
reproject(rasterio.band(hd,1),o,src_nodata=hd.nodata,dst_nodata=np.nan,dst_transform=from_origin(E0,N0,R,R),dst_crs='EPSG:32645',resampling=Resampling.bilinear); o+=28
dif=o-z; o0=np.where(np.isfinite(o),o,z); spike=np.abs(o0-median_filter(o0,9))>35
v=np.isfinite(o)&(dif>-150)&~spike; v=binary_erosion(v,iterations=1,border_value=1); print('8 m data used',v.mean())
W=v.astype('f4'); D=np.where(v,dif,0); fillz=z+G(D,9)/(G(W,9)+.02)      # gaps: the 30 m data, shifted to meet its surroundings
w8=np.clip(G(W,1.2)*2-1,0,1)*W; z=np.where(v,np.nan_to_num(o),0)*w8+fillz*(1-w8)
base=z.copy()
# nudge peaks to their surveyed heights
for E,N,h in [(492645,3095882,8849),(492664,3095541,8749),(493361,3092993,8516),(494468,3092634,8382),(493210,3092877,8415),(488882,3093593,7864),(489091,3093452,7827),(488384,3093789,7775),(491485,3092797,7686),(487774,3094195,7732),(487436,3099635,6636)]:
    d=np.hypot(EE-E,NN-N); top=z[d<45].max(); need=h-top if h-top<60 else 0; print('peak',h,'was',round(float(top),1)); z=z+np.clip(need,-60,90)*np.exp(-d*d/(2*(45+abs(need))**2))
# de-light
s=np.load('data/near_s2.npz'); w=np.clip(G((s['a_red']==0).astype('f4'),6)*2,0,1)
g={b:s['a_'+b]*(1-w)+s['s_'+b]*w for b in['red','green','blue','swir16']}
lum=(g['red']+g['green']+g['blue'])/3/10000
az,el=np.radians(156.35),np.radians(51.); L=np.array([np.sin(az)*np.cos(el),np.cos(az)*np.cos(el),np.sin(el)])
zs=G(base,1.5); gy,gx=np.gradient(zs,R); nl=np.sqrt(1+gx**2+gy**2)
cosi=np.clip((-gx*L[0]+gy*L[1]+L[2])/nl,0,1)
A=lum/(0.22+0.95*cosi); 
nd=np.clip((g['green']-g['swir16'])/(g['green']+g['swir16']+1),-1,1)
loc=lum/(G(lum,14)+.05)              # local contrast finds rock inside shade
sl=np.degrees(np.arctan(nl**2-1)**.5) if 0 else np.degrees(np.arctan(np.hypot(gx,gy)))
ss=lambda a,b,x:(lambda t:t*t*(3-2*t))(np.clip((x-a)/(b-a),0,1))
rock=np.maximum(ss(.80,.45,nd), ss(.62,.34,A)*ss(1.02,.72,loc)*ss(22,36,sl))
rock=np.maximum(rock, ss(.72,.3,A)*ss(.9,.7,nd))
rock=np.maximum(rock, ss(50,61,sl)*ss(1.25,.95,loc)*.95)      # too steep to hold snow
print('rock frac',rock.mean(),'A',np.percentile(A,[5,25,50,75,95]))
# glacier zones
def poly(p,b): 
    k=np.zeros((n,n),'f4'); p=np.array(p); rr,cc=polygon((N0-p[:,1])/R,(p[:,0]-E0)/R,k.shape); k[rr,cc]=1; return G(k,b)
ice=poly([(485750,3097250),(485900,3097800),(486900,3097750),(487500,3097200),(488250,3096500),(488550,3095750),(487900,3095450),(487500,3096000),(486900,3096650),(486300,3097150)],8)
cwm=poly([(487500,3095700),(488500,3095750),(489800,3095450),(490900,3095150),(491500,3094400),(491700,3093700),(491000,3093500),(490000,3094300),(489500,3094750),(488200,3095000),(487600,3095250)],8)
px=lambda q:[(E0+a*8,N0-b*8) for a,b in q]
but=poly(px([(487,958),(500,951),(520,952),(529,962),(524,985),(515,999),(500,998),(486,985)]),1.5)
ice*=1-but
rock*=1-np.clip(ice*1.2+cwm*.9,0,1); rock=np.maximum(rock,but*.8*(loc<1.12)); z=z+but*4
hp=lum/(G(lum,5)+.02)-1; hp=np.clip(hp,-.25,.25); hp=G(hp,.6)
z=z+G(hp,.5)*(ice*12+cwm*5)
rng=np.random.default_rng(3)
def fbm(sz,o):
    r=np.zeros((n,n))
    for k in range(o):
        q=sz*2**k; a=rng.standard_normal((q+3,q+3)); c=np.linspace(1,q+1,n,endpoint=False); r+=map_coordinates(a,np.meshgrid(c,c,indexing='ij'),order=3)/2**(k*.9)
    return r
nz=fbm(64,4); rid_=1-np.abs(nz)*1.2
z=z+G(rock,1)*(rid_*2.5-.6)
r0=np.array(json.load(open('data/route.json')))
# couloir variant: least-cost Col -> foot
gy,gx=np.gradient(G(z,2),R); slope=np.degrees(np.arctan(np.hypot(gx,gy)))
cost=1+np.exp((slope-40)/6)+G(rock,2)*40
def P(E,N): return int((N0-N)/R),int((E-E0)/R)
i,_=route_through_array(cost,P(493110,3094345),P(491500,3094040),fully_connected=True,geometric=True)
i=np.array(i[::4]+[i[-1]]);c=np.c_[E0+(i[:,1]+.5)*R,N0-(i[:,0]+.5)*R]; c=G(c,(1.5,0),mode='nearest')
k1=np.argmin(np.hypot(*(r0-[493151,3094400]).T)); k2=np.argmin(np.hypot(*(r0-c[-1]).T))
k3=np.argmin(np.hypot(*(r0-[487981,3095381]).T))
fl=np.array(px([(676,1172),(662,1150),(650,1125),(636,1100),(622,1072),(609,1044),(597,1019),(581,996),(562,977),(545,960),(525,945),(500,940),(480,948),(464,968),(440,983),(410,985),(375,975),(341,968)]),float)
from scipy.interpolate import splprep,splev
tk,_u=splprep(fl.T,s=0); fl=np.array(splev(np.linspace(0,1,140),tk)).T
line=np.r_[r0[:k1],c,r0[k2+1:k3],fl]
cs=f(slope,c[:,0],c[:,1]);cr=f(rock,c[:,0],c[:,1]);print('couloir slope',cs.round()[::4],'rock',cr.round(1)[::4])
def res(l,st):
    d=np.r_[0,np.cumsum(np.hypot(*np.diff(l,axis=0).T))];q=np.arange(0,d[-1],st);return np.c_[np.interp(q,d,l[:,0]),np.interp(q,d,l[:,1])]
line=G(res(line,20),(1.6,0),mode='nearest'); line=res(line,20)
# keep the ridge section on the crest itself
tn=np.gradient(line[:44],axis=0); tn/=np.hypot(*tn.T)[:,None]; kk=np.arange(-32,33,4); pr=np.array([f(z,line[:44,0]-tn[:,1]*k,line[:44,1]+tn[:,0]*k)-abs(k)*.12 for k in kk])
mv=G(kk[pr.argmax(0)].astype(float),1.5)*ss(43,36,np.arange(44)); line[:44]+=np.c_[-tn[:,1]*mv,tn[:,0]*mv]; print('moved to crest',mv.round()[::4]); line=res(np.r_[[(492645,3095882)],line],20)
# below the icefall, take the lowest way through the humps to Base Camp, then ease what is left
i0=len(line)-52; zq=G(z,1); low=1+np.clip(zq-G(z,12)+3,0,30)*.35+np.clip(np.hypot(*np.gradient(zq,R))-.2,0,1)*12
i,_=route_through_array(low,P(*line[i0]),P(*line[-1]),fully_connected=True,geometric=True); i=np.array(i)
c2=G(np.c_[E0+(i[:,1]+.5)*R,N0-(i[:,0]+.5)*R],(4,0),mode='nearest'); line=res(np.r_[line[:i0],c2],20); line=G(line,(1,0),mode='nearest'); line=res(line,20)
hh=f(z,line[:,0],line[:,1]); want=hh.copy(); tl=hh[-60:]+.15*np.arange(60)
want[-60:]=(np.minimum.accumulate(tl)+np.maximum.accumulate(tl[::-1])[::-1])/2-.15*np.arange(60)   # half fill, half cut
print('eased',(want-hh).min().round(1),(want-hh).max().round(1)); lw=line[-70:]
dl=np.full((n,n),1e9); cut=np.zeros((n,n))
for (E,N),h in zip(res(lw,5),np.interp(np.arange(0,len(res(lw,5))),np.linspace(0,len(res(lw,5))-1,70),(want-hh)[-70:])):
    a,b=P(E,N); q=np.s_[a-12:a+13,b-12:b+13]; d=np.hypot(EE[q]-E,NN[q]-N); near=d<dl[q]; dl[q]=np.where(near,d,dl[q]); cut[q]=np.where(near,h,cut[q])
q=ss(90,15,dl); z=z+cut*q*(dl<1e8)
classic=G(res(r0,20),(1,0),mode='nearest')
sL=f(slope,line[:,0],line[:,1]);zL=f(z,line[:,0],line[:,1]);print('line z',zL[::20].round().astype(int),'slope',sL[::20].round().astype(int),'rock',f(rock,line[:,0],line[:,1])[::20].round(1))
k=np.ones((n,n),bool)
for l in(line,classic): k[((N0-l[:,1])/R).astype(int),((l[:,0]-E0)/R).astype(int)]=0
rd=distance_transform_edt(k)*R
# upper ridge: a skiable bench a few metres wide along the crest line
m_=line[:55]; zz=G(f(z,m_[:,0],m_[:,1]),1.2); sub=np.s_[1050:1300,1180:1420]
dd=np.hypot(EE[sub][...,None]-m_[:,0],NN[sub][...,None]-m_[:,1]); jj=dd.argmin(-1); ww=1/(dd**2+30); zi=(ww**2*zz).sum(-1)/(ww**2).sum(-1); q=ss(34,7,dd.min(-1))*.85*ss(54,46,jj); z[sub]=z[sub]*(1-q)+zi*q
# keep line corridor free of rock at crest
rock*=ss(12,46,rd)*.9+.1
# AO: multi-scale openness
ao=np.ones((n,n))
for sg,k in((4,.018),(12,.007),(40,.0028)): ao-=np.clip((G(z,sg)-z)*k,-.05,.32)
ao=np.clip(ao,.3,1)
snowA=np.clip(G(A,.7),.0,1.4)
save=lambda a,p,**k:Image.fromarray(np.uint8(np.clip(a,0,1)*255+.5)).save(p,**k)
def saveH(z,p):
    q=np.uint32(np.clip(z*7,0,65535)); d=np.dstack([q>>8,q&255,0*q]).astype('u1'); Image.fromarray(d).save(p,optimize=True); print(p,os.path.getsize(p))
saveH(z,'assets/near_h.png');saveH(far,'assets/far_h.png')
warm=np.clip((g['red']/(g['blue']+200)-.8)/1.2,0,1)
save(np.dstack([rock,ao,np.clip(.5+(loc-1)*.9,0,1)]),'assets/near_m.webp',quality=82,method=6)
save(np.dstack([ice,cwm,np.clip(rd/250,0,1)])[::4,::4],'assets/near_c.png',optimize=True)
fs=np.load('data/far_s2.npz'); fl=(fs['red']+fs['green'].astype(float)+fs['blue'])/3e4; fnd=(fs['green'].astype(float)-fs['swir16'])/(fs['green'].astype(float)+fs['swir16']+1)
fg=np.gradient(far,64); fA=fl/(.25+.95*np.clip((-fg[1]*.23+fg[0]*-.62+.68)/np.sqrt(1+fg[0]**2+fg[1]**2),0,1))
fr=np.clip(np.maximum(ss(.55,.05,fnd),0),0,1)
nv=np.clip((fs['nir'].astype(float)-fs['red'])/(fs['nir'].astype(float)+fs['red']+1),0,1)*fr*ss(5200,4300,far)
fao=np.clip(1-np.clip((G(far,3)-far)*.0025,-.05,.4)-np.clip((G(far,12)-far)*.0008,0,.3),.3,1)
save(np.dstack([fr,fao,nv]),'assets/far_m.webp',quality=84,method=6)
rl=lambda l:[[round(a-490692,1),round(3096692-b,1)] for a,b in l]
json.dump([{'name':'couloir','pts':rl(line)},{'name':'classic','pts':rl(classic)}],open('assets/routes.json','w'))
np.save('data/z.npy',z)
im=np.dstack([rock]*3)*[.25,.22,.2]+(1-np.dstack([rock]*3))*[.95,.97,1]
gy,gx=np.gradient(z,R);sh=np.clip((-gx*L[0]+gy*L[1]+L[2])/np.sqrt(1+gx**2+gy**2),0,1)*.9+.2
im=np.clip(im*sh[...,None]*ao[...,None],0,1); I=Image.fromarray(np.uint8(im*255)); 
from PIL import ImageDraw
D=ImageDraw.Draw(I)
for l,cx in((classic,(255,120,0)),(line,(255,0,60))): D.line([((a-E0)/R,(N0-b)/R) for a,b in l],fill=cx,width=2)
I.crop((250,800,1550,1650)).save('data/preview.png')

// Everything the graphics card runs. Nothing about one mountain is written in here: it comes from the mountain's file, and is set into the text once, at the start.
import { MOUNTAIN, SNOW, SET } from './day.js';
import { HALF, FAR_HALF, NEAR, FAR } from './map.js';

// JavaScript numbers as the shader language wants them
const f = v => (Number.isInteger(v) ? v + '.' : String(+v.toFixed(6))),
  vec = a => `vec${a.length}(${a.map(f)})`,
  rise = (h, y) => `smoothstep(${h.map(f)},${y})`; // 0 at the first height, 1 at the second
const { tint, valley, glacier, trees, top } = MOUNTAIN,
  { sky: SKY, dust: DUST } = MOUNTAIN.world,
  [WX, WZ] = MOUNTAIN.wind,
  [BX, BZ] = glacier.flow.broken,
  NEAR_UV = p => `(${p}+${f(HALF)})/${f(NEAR.size)}`,
  FAR_UV = p => `(${p}+${f(FAR_HALF)})/${f(FAR.size)}`;
// The roughened edge of ice and crust: the same sum as ragged() in surface.js. a: the coarse noise, b: the fine noise
const ragged = (v, [a, b], coarse, fine) => `((${coarse}-.5)*${f(a)}+(${fine}-.5)*${f(b)})*smoothstep(.02,.2,${v})`;

// The colours of bare rock, painted on in the order the mountain's file gives them
const ROCK_ON = { patches: 'own', 'low walls': 'lowW', ridge: 'vR.x', 'first patch': 'o' };
function rockLayer({ colour, above, from, to, much, patchy, on }) {
  let c = above ? `mix(${vec(colour)},${vec(above[0])},${rise(above.slice(1), 'y')})` : vec(colour);
  if (on === 'ridge') c += '*(.75+.9*smoothstep(.35,.65,texture2D(tD,vec2(ruv.x/24.+r1.g*.3,vW.y/3.1+r1.r*.8)).g))'; // thin beds, seen close
  const share = [
      on && ROCK_ON[on],
      patchy && 'smoothstep(.55,.75,d1.g)',
      from && rise(from, 'y'),
      to && `(1.-${rise(to, 'y')})`,
      much && f(much),
    ].filter(Boolean),
    paint = `rc=mix(rc,${c},${share.join('*') || '1.'});`;
  if (on === 'ridge') return `if(vR.x>.01) ${paint}`;
  if (on === 'first patch')
    return `{ vec2 a=abs((vW.xz-uP[0].xy)/uP[0].zw-.5); float o=max(own,1.-smoothstep(.55,1.,max(a.x,a.y))); ${paint} }`; // and a little way round it
  return paint;
}
const PAINTED = MOUNTAIN.woods?.painted; // the ground's own colour is that of a forest, for where the trees are too far off to draw
const CLEAR = PAINTED ? `*${rise(trees, 'vW.y')}` : ''; // above the woods: from afar they are painted as dark rock, and have no beds or ledges
const ROCK = `rc=${vec(MOUNTAIN.rock.base)};\n  ` + MOUNTAIN.rock.layers.map(rockLayer).join('\n  ');

export const COMMON = /* glsl */ `
precision highp float; precision mediump sampler3D;
uniform vec3 uSun,uSunC; uniform float uTime; // uSunC: the sun's colour. Like everything else that is the same all over the picture it is worked out once a frame, in lightC() in main.js
const float PI=3.14159265;
float sat(float x){return clamp(x,0.,1.);}
vec3 sunColor(){ return uSunC; }
vec3 skyColor(vec3 d,float alt){
  float day=smoothstep(-.12,.25,uSun.y), up=max(d.y,0.);
  ${SKY ? `float mu0=sat(dot(d,uSun)); vec3 c0=mix(${vec(SKY.up)}*mix(.1,1.,day),${vec(SKY.edge)}*mix(.13,1.,day),exp(-up*2.4)); c0=mix(c0,${vec(SKY.low)}*mix(.3,1.,day),(1.-smoothstep(.02,.42,uSun.y))*.75*pow(mu0,7.)); return c0+sunColor()*(.07*pow(mu0,10.)+.14*pow(mu0,120.));` : ''}
  float thin=sat((alt-3000.)/7000.);
  vec3 zen=mix(vec3(.075,.19,.54),vec3(.007,.030,.135),thin)*mix(.12,1.,day);
  vec3 hor=mix(vec3(.50,.67,.92),vec3(.27,.50,.86),thin)*mix(.16,1.,day);
  float mu=dot(d,uSun);
  float low=1.-smoothstep(.02,${f(0.42 * (1 + MOUNTAIN.gold))},uSun.y);
  hor=mix(hor,vec3(1.,.60,.36)*mix(.35,1.,day),low*(.07+.80*pow(sat(mu*.5+.5),4.)));
  hor=mix(hor,vec3(.50,.46,.66)*mix(.3,.9,day),low*.30*pow(sat(-mu*.5+.5),3.));
  float k=exp(-up*mix(4.5,8.5,thin));
  vec3 c=mix(zen,hor,k);
  c+=sunColor()*(.05*pow(sat(mu),24.)+.16*pow(sat(mu),260.));
  return c; }
vec3 teal(vec3 c,float alt){ return c*mix(vec3(1.),vec3(.62,.84,.70),1.-${rise(tint.haze, 'alt')}); } // low on the mountain the film's sky and haze are greener than the thin blue up high
vec3 hazeC(vec3 d,float y){ return teal(skyColor(normalize(vec3(d.x,max(d.y,.0)+.03,d.z)),6000.),y); } // the haze in one direction, the same however far along it
vec3 air(vec3 c,vec3 ins,vec3 ro,vec3 p){
  float L=length(p-ro);
  float H=7200., a=(p.y-ro.y)/H; float f=abs(a)<1e-3?1.:(1.-exp(-a))/a;
  float tau=L*exp(-ro.y/H)*f;
  vec3 ext=exp(-tau*${SKY ? `(1.+L/22000.)*${f(SKY.haze)}*vec3(1.6,1.8,2.1)` : 'vec3(1.1,1.75,3.0)'}*1.25e-5);
  return c*ext+ins*(1.-ext)*.92; }
vec3 aerial(vec3 c,vec3 ro,vec3 p){ return air(c,hazeC(normalize(p-ro),ro.y),ro,p); }
`;
export const TERR_V = /* glsl */ `
attribute float carve; attribute vec3 rk; varying vec3 vW; varying vec3 vN; varying float vC; varying vec3 vR; varying highp vec2 vNear;
void main(){ vec4 w=modelMatrix*vec4(position,1.); vW=w.xyz; vNear=w.xz-cameraPosition.xz; vN=normal; vC=carve; vR=rk; gl_Position=projectionMatrix*viewMatrix*w; }`;
// a tile of ground: the shared grid, this tile's heights and facing, and where it goes
export const TILE_V = /* glsl */ `
layout(location=0) in vec2 aXZ; layout(location=1) in float aY; layout(location=2) in vec2 aN; layout(location=3) in vec4 aE; layout(location=4) in vec3 aAt; varying vec3 vW; varying vec3 vN; varying float vC; varying vec3 vR; varying highp vec2 vNear;
void main(){ vW=vec3(aAt.x+aXZ.x*aAt.z,aY,aAt.y+aXZ.y*aAt.z); vNear=aAt.xy-cameraPosition.xz+aXZ*aAt.z; vN=vec3(aN.x,sqrt(max(0.,1.-dot(aN,aN))),aN.y); vC=aE.x; vR=aE.yzw; gl_Position=projectionMatrix*viewMatrix*vec4(vW,1.); }`;
export const TERR_F =
  COMMON +
  /* glsl */ `
varying vec3 vW; varying vec3 vN; varying float vC; varying vec3 vR; varying highp vec2 vNear; // vR: 1 on the measured summit ridge, how rocky it is there, how hollow. vNear: vW as seen from the camera, small numbers, to tell one pixel's place from the next by
uniform mediump sampler2D tNM,tFM,tNN,tFN,tNC,tSh,tShF,tD,tP0,tP1,tIce,tFI; uniform vec4 uP[2]; uniform vec4 uCap[6]; uniform float uCloudSh; uniform vec3 uZen,uHz; uniform vec4 uLamp; uniform vec3 uLampD; uniform vec4 uDrift; ${MOUNTAIN.built ? 'uniform mediump sampler2D tBu; uniform vec4 uBu;' : ''} // blowing snow: how far it has run (m), how hard the gust blows, -, how much there is
#define SPOT(i) fract(vec2(.7548777,.5698403)*(i)+vec2(.13,.71))
const float BEDS=${f(MOUNTAIN.rock.beds)};
float shadowAt(vec3 p,float e){ vec2 a=${NEAR_UV('p.xz')}, b=${FAR_UV('p.xz')};
  if(e>=1.) return texture2D(tSh,a).r; float f=texture2D(tShF,b).r; return e>0.?mix(f,texture2D(tSh,a).r,e):f; }
// soft capsule shadow: segment a-b against the ray from p towards the sun
float cap(vec3 p,vec3 a,vec3 b,float r){ vec3 u=b-a,w=a-p; float A=dot(u,u),B=dot(u,uSun),D=dot(u,w),E=dot(uSun,w),den=A-B*B;
  float s=sat((B*E-D)/max(den,1e-4)); float t=max(0.,dot(a+u*s-p,uSun)); float d=length(a+u*s-p-uSun*t); return smoothstep(r-.03-t*.01,r+.03+t*.05,d); }
// Every look-up below is skipped where its share of the result is nothing: most of the picture is far ground, which needs a third of them.
void main(){
  float dist=length(vW-cameraPosition); vec3 V=(cameraPosition-vW)/dist;
  float ed=${f(HALF)}-max(abs(vW.x),abs(vW.z)), e=smoothstep(40.,700.,ed);
  vec2 un=${NEAR_UV('vW.xz')}, uf=${FAR_UV('vW.xz')};
  mediump vec3 fm=vec3(0.); mediump vec4 nc=vec4(0.),nm=vec4(0.); mediump vec2 nf=vec2(0.),nn=vec2(0.); if(e<1.){ fm=texture2D(tFM,uf).rgb; nf=texture2D(tFN,uf).rg*2.-1.; } if(e>0.){ nm=texture2D(tNM,un); nc=texture2D(tNC,un); nn=texture2D(tNN,un).rg*2.-1.; }
  mediump vec3 m=mix(vec3(fm.r,fm.g,.5),nm.rgb,e); mediump float sf=sat(nm.a*2.008-1.008)*e*(1.-vR.x*smoothstep(.15,.5,vR.y)); /* how deep the soft snow lies */ m.r=mix(m.r,vR.y,vR.x); m.g=mix(m.g,1.,vR.x); m.b=mix(m.b,.5,vR.x); mediump float veg=fm.b*(1.-e), ice=nc.r*e, firn=nc.g*e;
  mediump vec3 tn; mediump vec2 nxz=mix(nf,nn,e); tn=vec3(nxz.x,sqrt(max(.02,1.-dot(nxz,nxz))),nxz.y);
  mediump vec3 N=normalize(mix(normalize(vN),tn,smoothstep(260.,800.,dist)*(1.-vR.x)));
  mediump vec4 lp=vec4(0.); { vec2 a=(vW.xz-uP[0].xy)/uP[0].zw, b=(vW.xz-uP[1].xy)/uP[1].zw; if(all(greaterThan(a,vec2(0.)))&&all(lessThan(a,vec2(1.)))) lp=texture2D(tP0,a); else if(all(greaterThan(b,vec2(0.)))&&all(lessThan(b,vec2(1.)))) lp=texture2D(tP1,b); } // measured patches lower down. They know only rock and snow, so where the trees are too far off to draw, the woods are the big map's
  mediump float own=lp.g*(1.-vR.x); if(own>.004){ mediump vec2 q=lp.ba*2.-1.; m.r=mix(m.r,${PAINTED ? `max(lp.r,m.r*(1.-${rise(trees, 'vW.y')})*smoothstep(1500.,2300.,dist))` : 'lp.r'},own); N=normalize(mix(N,vec3(q.x,sqrt(max(.02,1.-dot(q,q))),q.y),own*smoothstep(25.,90.,dist))); }
  ${PAINTED ? `mediump float wood; { vec2 b=min(vW.xz-${vec(PAINTED.slice(0, 2))},${vec(PAINTED.slice(2))}-vW.xz); wood=smoothstep(0.,60.,min(b.x,b.y))*(1.-${rise(trees, 'vW.y')})*(1.-smoothstep(1500.,2300.,dist)); m.r*=mix(1.,mix(.30,1.,smoothstep(.36,.5,1.-N.y)),wood); }` : ''} // the trees themselves stand here (trees.js), so the ground under them is not painted as wood until they are too far off to draw
  mediump vec4 d1=vec4(.5),d2=vec4(.5),d3=vec4(.5); if(dist<1600.||m.r>.05||lp.g>0.||ice+firn>0.){ d1=texture2D(tD,vW.xz/90.); d2=texture2D(tD,vec2(vW.x+vW.z*.7,vW.y*1.7+vW.z*.6)/31.); } if(dist<150.) d3=texture2D(tD,vW.xz/7.3+d1.xy*.15);
  mediump float nearK=1.-smoothstep(20.,150.,dist), midK=1.-smoothstep(150.,1600.,dist);
  // breakable crust: the same sum as crustAt() in surface.js, faded far off, where single patches are too small to see
  mediump float cr=nc.a*e*${rise(SET.crust.depth.slice(0, 2), 'sf')}*(1.-${rise(SET.crust.depth.slice(2), 'sf')}); if(cr>.02&&dist<700.){ mediump float a=texture2D(tD,vW.xz/90.+vec2(.37,.61)).r; cr=${rise(SET.crust.edge, `cr+${ragged('cr', SET.crust.ragged, 'a', 'd2.r')}`)}*(1.-vR.x*smoothstep(0.,.5,vR.y))*(1.-smoothstep(120.,700.,dist)); } else cr=0.;
  sf=sat(sf+((d1.r-.5)*.5+(d2.r-.5)*.3)*smoothstep(.02,.25,sf)*(1.-sf)); m.r*=1.-.25*sf; // stones half buried
  mediump float sl=sat(1.-nm.a*1.992)*e, sfar=smoothstep(60.,380.,dist); if(sl>.02&&sfar<1.) sl=${rise(SET.ice.edge, `sl+${ragged('sl', SET.ice.ragged, 'd1.r', 'd2.r')}`)}; else sl=0.; // bare ice: the same sum as slickAt() in surface.js, so it is skied where it is seen
  if(sfar>0.&&e>0.) sl=mix(sl,texture2D(tFI,un).r*e,sfar); sl*=1.-vR.x*smoothstep(0.,.5,vR.y); // from far off no single patch stands out: see farIce() in maps.js
  // rock / snow split: the satellite mask, broken up by noise and steepness
  mediump float steep=1.-N.y;
  mediump float rk=m.r+((d1.r-.5)*.75*midK+(d2.g-.5)*.85*midK+(d3.g-.5)*.35*nearK)*smoothstep(.10,.32,m.r)+(steep-.45)*.5*step(.04,m.r)*(1.-ice);
  // low walls as filmed: bare rock breaks through on the steepest ground, snow plastered over the rest, grooved down the slope
  // the icefall's broken blocks, from the measured sheet: far off the ground mesh is too coarse to hold them, so they are drawn in the shading
  mediump float blk=ice*(1.-own)*(1.-${rise(glacier.broken, 'vW.y')})*e; mediump vec3 ib=vec3(0.); if(blk>.02){ mediump vec4 it=texture2D(tIce,vec2(dot(vW.xz,${vec([-BZ, BX])}),dot(vW.xz,${vec([BX, BZ])}))/768.); mediump vec2 q=(it.rg*2.-1.)*blk*mix(.45,1.35,smoothstep(20.,140.,dist)); ib=vec3(dot(q,${vec([-BZ, BX])}),(it.b-.5)*blk,dot(q,${vec([BX, BZ])})); }
  mediump float hiI=${rise(glacier.walls, 'vW.y')}*smoothstep(.16,.3,steep), icy=max(ice,firn)*(1.-hiI), lowW=e*(1.-${rise(tint.walls, 'vW.y')})*(1.-own)*(1.-icy); vec2 ruv=vec2(0.); mediump float fs=0.; bool grv=lowW>.01&&steep>.18;
  // Streaks run straight down a face, so they are laid across it to the nearest of sixteen headings, with a ragged seam from one to the next. With only east and north to choose from, a face between the two came out as herringbone
  if(grv||m.r>.10){ float h=floor(atan(N.x,-N.z)*8./PI+.5+(d1.g-.5)*2.)*PI/8.; vec2 a=vec2(cos(h),sin(h)); ruv=vec2(dot(vW.xz,a),vW.y); fs=sign(dot(vec2(-N.z,N.x),a)); }
  mediump vec4 f1=vec4(.5),f2=vec4(.5); if(grv){ f1=texture2D(tD,vec2(ruv.x/150.+ruv.y/900.,ruv.y/520.)); f2=texture2D(tD,vec2(ruv.x/52.+f1.r*.3,ruv.y/300.)); float w=lowW*smoothstep(.2,.34,steep);  rk=max(rk,m.r)+w*((f1.g-.5)*1.3+(f2.g-.5)*.8-.10)*smoothstep(.10,.3,m.r); }
  // Below .10 on the mask it can never come out as rock, so plain snow skips all the rock work. Each skipped part has faded to nothing where its branch ends, so the seam cannot show.
  mediump vec4 r1=vec4(.5), r4=vec4(.5), s1=vec4(.5), s2=vec4(.5); mediump float farK=smoothstep(250.,1500.,dist), onWall=smoothstep(.03,.16,steep)${CLEAR}, smallK=1.-smoothstep(500.,2000.,dist); // the patterns only a few metres across are gone before they would show as rows
  if(m.r>.10){ r1=texture2D(tD,ruv/140.+.3); r4=texture2D(tD,vec2(ruv.x*.9+ruv.y*.44,ruv.y*.9-ruv.x*.44)/vec2(17.,46.)+r1.xy*.15);
    // From a kilometre away the small pattern above would only repeat, like carpet. What shows is ribs and gullies running down the face, and the beds lying across it, a little tilted, with snow along them
    if(farK>0.){ s2=texture2D(tD,vec2(dot(vW.xz,vec2(.8,.6))/2900.+.2,(vW.y+dot(vW.xz,vec2(.11,-.07)))/610.+(d1.r-.5)*.014)); s1=texture2D(tD,vec2(ruv.x/830.+ruv.y/3100.,ruv.y/2300.)); s1=mix(vec4(.5),s1,onWall); s2=mix(vec4(.5),s2,onWall); rk+=((s1.g-.5)*mix(1.4,.7,BEDS)+(s2.g-.5)*.8*BEDS)*farK*smoothstep(.12,.40,m.r)*(1.-.6*smoothstep(.7,1.,m.r)); }
    rk+=(r4.g-.5)*.85*smoothstep(.12,.40,m.r)*smallK; }
  rk=mix(rk,m.r+((r4.g-.5)*.55+(d2.g-.5)*.5*own)*smallK+(d3.g-.5)*.25*nearK,max(vR.x,own)); mediump float rock=smoothstep(.44,.56,rk);
  // snow surface
  mediump vec3 Ns=N; const vec2 W=${vec([WX, WZ])}, P=vec2(-W.y,W.x); vec2 wp=vec2(dot(vW.xz,W),dot(vW.xz,P)); float cv=nc.b*e; mediump vec4 q1=vec4(.5),d4=vec4(.5),d5=vec4(.5); if(dist<150.||(cv>0.&&dist<420.)||(sl>0.&&sfar<1.)||cr>0.) q1=texture2D(tD,vec2(wp.x/71.+d1.g*.10,wp.y/19.+d1.r*${f(0.5 - 0.35 * MOUNTAIN.ridges)})); // bent by a larger pattern, so it never repeats in rows
  mediump vec2 g=(d3.ba-.5)*.62*nearK*(1.-.5*cv)+(q1.ba-.5)*.52*nearK*(1.-cv)+(d1.ba-.5)*.36*midK; mediump float closeK=1.-smoothstep(5.,32.,dist); if(dist<32.) d4=texture2D(tD,vW.xz/1.7+d3.xy*.1); if(dist<32.||(cv>0.&&dist<70.)) d5=texture2D(tD,vec2(wp.x/9.,wp.y/2.9+d1.r*${f(0.7 - 0.5 * MOUNTAIN.ridges)})); g+=((d4.ba-.5)*.34+(d5.ba-.5)*.42)*closeK; mediump float ks=smoothstep(.05,.55,sf)*(1.-.6*cr); g=g*(1.-.74*ks)+((d2.ba-.5)*.42*midK+(d1.ba-.5)*.20*midK)*ks; // deep snow lies smooth and rounded
  // wind-carved ridges: long, sharp-crested, lying along the wind
  mediump float lee=1.-smoothstep(.12,.42,dot(N.xz,W)); cv*=mix(.25,1.,lee)*(1.-.85*sf); float h1=q1.r+.6*q1.g-.8, h2=d5.r+.6*d5.g-.8, k1=1.-smoothstep(60.,420.,dist), k2=1.-smoothstep(12.,70.,dist);
  ${
    MOUNTAIN.ridges
      ? `if(cv>.02&&dist<900.){ // where nothing ever melts: ridges a few metres long and knee high, undercut on the side the wind comes from
    mediump vec4 q3=texture2D(tD,vec2(wp.x/43.+d2.g*.05,wp.y/7.7+d1.r*.75)+q1.xy*.03); float h3=q3.r+.6*q3.g-.8+(d2.r-.5)*.5-(d1.g-.5)*.7, k3=1.-smoothstep(120.,900.,dist), bite=smoothstep(.13,.02,abs(h3-.05));
    g-=cv*${f(MOUNTAIN.ridges)}*k3*clamp(h3*14.,-1.,1.)*(W*(q3.b-.5)*1.5+P*(q3.a-.5)*3.); g+=cv*${f(MOUNTAIN.ridges)}*k3*bite*W*.34*smoothstep(.35,.6,q1.g); }`
      : ''
  }
  g-=cv*${f(1 + MOUNTAIN.ridges * 0.7)}*(clamp(h1*9.,-1.,1.)*(W*(q1.b-.5)*.8+P*(q1.a-.5)*1.7)*k1+clamp(h2*9.,-1.,1.)*(W*(d5.b-.5)*.5+P*(d5.a-.5)*1.1)*k2); mediump float crest=cv*((1.-smoothstep(0.,.16,abs(h1)))*k1*.6+(1.-smoothstep(0.,.16,abs(h2)))*k2*.4); if(vR.x>.01&&steep<.55){ // the summit ridge as filmed: fine wavy ripples across the wind, patches of them, and a few long cracks
    mediump float flat_=1.-smoothstep(.22,.50,steep), rf=(1.-smoothstep(25.,170.,dist))*flat_; mediump vec4 w1=texture2D(tD,vec2(wp.x/5.5,wp.y/12.)+(d1.rg-.5)*.7), w2=texture2D(tD,vec2(wp.x/2.6,wp.y/5.5)+d3.xy*.16); mediump float patchy=smoothstep(.40,.60,d1.r*.6+d2.r*.4);
    g+=vR.x*W*((w1.b-.5)*1.25*(.2+.8*patchy)*rf+(w2.b-.5)*.9*(1.-smoothstep(10.,60.,dist))*patchy*flat_)+vR.x*(d2.ba-.5)*.5*(1.-smoothstep(120.,500.,dist)); }
  mediump float old=0., gloss=1.; if(sl>0.){ // old glacier ice up high, thin refrozen glaze lower down. Blown snow lies across both in streaks, thickest at the edge
    old=${rise(SNOW.glaze, 'vW.y+(d1.g-.5)*300.')}; mediump float st=q1.r*.55+d5.r*.45*closeK+mix(q1.g,.5,smoothstep(120.,380.,dist))*.45*(1.-closeK); sl*=1.-smoothstep(.10,-.10,sl-.62-(st-.5)*2.6)*.92*(1.-sfar); g*=1.-.82*sl; g+=((d3.ba-.5)*.32*nearK+((d4.ba-.5)*.42+(d5.ba-.5)*.28)*closeK+(d2.ba-.5)*.12*midK*(1.-sfar))*sl; gloss=smoothstep(.28,.50,d2.r*.45+q1.g*.3+d3.g*.25); }
  mediump float skin=0., polish=1.; if(cr>0.){ g*=1.-.78*cr; skin=cr*(.72+.56*smoothstep(.35,.65,q1.r*.6+q1.g*.4)); polish=smoothstep(.40,.60,d3.g*.45+q1.g*.3+d2.r*.25); g+=((d4.ba-.5)*.13+(d5.ba-.5)*.20)*closeK*cr+(d3.ba-.5)*.12*nearK*cr; } // the wind has rubbed the skin smooth
  if(grv) Ns+=normalize(vec3(-N.z,0.,N.x)+1e-4)*fs*((f2.b-.5)*1.5+(f1.b-.5)*.9)*lowW*smoothstep(.2,.36,steep);
  // What he skis past, close by: ripples and crumbs of snow lying still. It is this rushing by that shows how fast he goes. Each fades before it is too small for the picture, so it never flickers
  float under=1.; if(dist<20.&&rock<.9&&steep<.6){ float ck=1.-smoothstep(9.,20.,dist), bare=1.-max(sl,cr), px=max(length(dFdx(vNear)),length(dFdy(vNear))); vec2 sg=normalize(uSun.xz);
    float ph=wp.x*21.+(d3.r-.5)*6.+(d2.g-.5)*24.+sin(wp.y*1.9+d3.g*7.)*.9, rip=smoothstep(.44,.58,d1.g*.35+d2.r*.4+d3.b*.25)*(1.-.92*ks)*bare*(1.-smoothstep(.05,.13,px));
    g+=W*(cos(ph)+.35*cos(2.*ph+1.))*.19*(.4+1.2*d3.a)*rip*ck; { vec4 so=texture2D(tD,vW.xz/3.1+d2.xy*.25), s2=texture2D(tD,vec2(vW.x*.8+vW.z*.6,vW.z*.8-vW.x*.6)/1.13+d1.xy*.3); g+=((so.ba-.5)*.85+(s2.ba-.5)*.4)*ks*ck*bare; }
    float many=(.07+.45*smoothstep(.46,.62,d2.b*.5+d3.r*.5))*(1.-.75*ks)*(1.-.8*sl);
    for(int i=0;i<2;i++){ float cell=i==0?.17:.47; highp vec2 c=vW.xz/cell+float(i)*vec2(.37,.71), id=mod(floor(c),4096.); highp vec4 h=fract(sin(vec4(dot(id,vec2(12.9898,78.233)),dot(id,vec2(39.346,11.135)),dot(id,vec2(73.156,52.235)),dot(id,vec2(26.651,97.417))))*43758.5453);
      if(h.x>many*(i==0?1.:.6)) continue; float rad=(.09+.15*h.y*h.y), see=ck*(1.-smoothstep(.45,1.3,px/(rad*cell))); if(see<.01) continue;
      vec2 q=(fract(c)-.5-(h.zw-.5)*(.7-2.*rad))/rad; float tw=h.y*6.3; q+=.22*vec2(sin(q.y*2.3+tw),sin(q.x*2.9+tw*1.7)); float r=length(q), on=1.-smoothstep(.72,1.02,r);
      g+=q*.85*on*see; under*=1.-.19*see*(1.-on)*(1.-smoothstep(.55,1.15,length(q+sg*1.05))); } }
  Ns=normalize(Ns+vec3(g.x+ib.x,0.,g.y+ib.z)); mediump float isl=length(ib.xz);
  mediump vec3 snow=vec3(.90,.925,.955)*(.80+.40*mix(.5,m.b,.8))*(1.-.10*cv*k1+.13*crest)*mix(.97,1.03,ks)*under;
  snow*=mix(vec3(1.),vec3(.775,.835,.895),skin); // a little greyer than the snow beside it
  if(sl>0.){ mediump float ck=0.,c2=0.,bub=0.; if(dist<150.){ ck=1.-smoothstep(.0,mix(.016,.05,sat(dist/60.)),abs(d3.r-.5+(d2.b-.5)*.2)); c2=(1.-smoothstep(0.,.022,abs(d4.g-.5)))*closeK; bub=smoothstep(.63,.74,d4.r*.6+d3.g*.4)*closeK; }
    mediump vec3 blue=${vec([0.4, 0.475, 0.525].map((v, i) => v + ([0.2, 0.43, 0.6][i] - v) * MOUNTAIN.blue))}*(.72+.6*mix(d2.r,q1.g,smoothstep(40.,120.,dist)))*mix(1.,.8+.4*d3.g,nearK); blue=mix(blue,vec3(.76,.81,.84),max(max(ck*.55*nearK,c2*.28),bub*.45)); blue=mix(blue,vec3(.70,.77,.81),(1.-gloss)*.35); snow=mix(snow,mix(mix(snow*mix(vec3(.72,.805,.87),vec3(.90,.93,.95),1.-gloss),blue,old),snow*mix(vec3(.88,.92,.94),${vec([0.8, 0.865, 0.885].map((v, i) => v + ([0.69, 0.83, 0.92][i] - v) * MOUNTAIN.blue))},old),sfar),sl); } // far off, as much darker than the snow beside it as satellites see it
  mediump float wall=max(smoothstep(.28,.62,steep)*max(ice,firn*.7)*(1.-hiI),smoothstep(.45,.95,isl)*.8);
  if(wall>.01){ mediump vec4 l1=texture2D(tD,vec2((vW.x+vW.z)/60.,vW.y/7.+d2.r*.3)); mediump vec3 old=mix(vec3(.74,.79,.82),vec3(.60,.56,.50),smoothstep(.42,.66,l1.r)*.8); snow=mix(snow,old,wall*(.35+.5*smoothstep(.35,.6,d2.g))); } // bare ice as filmed: layered, dusty, only faintly blue
  snow=mix(snow,vec3(.07,.19,.27),smoothstep(.12,.9,vC));
  ${DUST ? `snow*=${vec(DUST.map(v => v * 1.08))}*(1.-.16*smoothstep(.42,.62,d1.r*.5+d2.g*.5))*(1.+.12*(m.b-.5));` : ''}
  mediump vec3 rc=vec3(0.), Nr=N; if(rock>0.){
  float y=vW.y+(d1.g-.5)*70.; ${ROCK}
  ${PAINTED ? `rc=mix(rc,${vec(MOUNTAIN.rock.base)}*.8,wood);` : ''}
  mediump vec4 r2=vec4(.5),r3=vec4(.5); if(dist<1600.) r2=mix(texture2D(tD,ruv/vec2(38.,24.)),texture2D(tD,vec2(ruv.x*.83+ruv.y*.55,ruv.y*.83-ruv.x*.55)/vec2(71.,97.)+r1.xy*.12),.55); if(dist<150.) r3=texture2D(tD,vec2(ruv.x*.77-ruv.y*.64,ruv.y*.77+ruv.x*.64)/6.5+r1.xy*.2); // two turned scales, so the pattern never repeats in rows
  mediump float bed=texture2D(tD,vec2(ruv.x/900.+r1.r*.05,vW.y/95.+r1.r*.35)).g; mediump float crk=mix(.72,smoothstep(.38,.56,r2.g),midK)*mix(1.,.5+.7*smoothstep(.3,.6,r3.g),nearK);
  rc*=mix(.55+.9*r1.g,(.35+1.3*s1.g)*mix(1.,.55+.9*s2.g,BEDS),farK)*(.55+.75*bed)*(.42+.85*crk);
  rc=mix(rc,vec3(.07,.10,.035),veg*2.*(1.-${rise(trees, 'vW.y')}));
  Nr=normalize(N+vec3(r2.b-.5,(r2.a-.5),r2.b-.5)*1.5*midK+vec3(r3.b-.5,r3.a-.5,r3.b-.5)*1.1*nearK+vec3(r1.b-.5,r1.a-.5,r1.b-.5)*.9*(1.-.8*farK)+(vec3(-N.z,0.,N.x)*fs*(s1.b-.5)*1.6+vec3(0.,(s2.a-.5)*1.1*BEDS,0.))*farK);
  mediump float joint=1.-smoothstep(.0,.045,abs(r4.r-.5)); rc*=1.-.45*joint*midK;
  mediump float ledge=smoothstep(.50,.66,r4.a*.55+r3.a*.30*nearK+r2.a*.35+(N.y-.5)*.45-.02)*midK; rock*=1.-.85*ledge*(1.-veg)*(1.-.8*vR.x); rock*=1.-.85*smoothstep(mix(.57,.55,BEDS),mix(.69,.67,BEDS),mix(s1.b*.45+(1.-s1.r)*.35+d1.r*.2,s2.a*.5+s1.r*.4+d1.r*.1,BEDS)+(N.y-.5)*.3)*farK*(1.-veg)*onWall; }
  mediump vec3 alb=mix(snow,rc,rock); mediump vec3 Nf=normalize(mix(Ns,Nr,rock));
  mediump float sh=shadowAt(vW+(vec3(d2.r-.5,0.,d2.g-.5)*9.+vec3(d1.g-.5,0.,d1.r-.5)*24.)*midK,e); // looked up a few metres to the side, here more and there less, or the 8 m squares of the shadow map show along its edges
  ${MOUNTAIN.built ? 'mediump vec2 bu=vec2(0.); { vec2 b=(vW.xz-uBu.xy)/uBu.zw; if(b.x>0.&&b.y>0.&&b.x<1.&&b.y<1.) bu=texture2D(tBu,b).rg; } sh*=1.-.96*bu.r;' : ''} // the shadows of lifts and buildings (shade.js)
  if(dist<120.&&uCap[0].w>0.){ vec3 cw=uCap[0].xyz-vW; float ct=dot(cw,uSun); if(length(cw-uSun*ct)<3.+.05*abs(ct)) for(int i=0;i<3;i++){ vec4 a=uCap[i*2],b=uCap[i*2+1]; if(a.w>0.) sh*=cap(vW,a.xyz,b.xyz,a.w); } }
  mediump float cs=texture2D(tD,vW.xz/9000.+uTime*.0011).r; sh*=1.-uCloudSh*smoothstep(.45,.7,cs)*.75;
  mediump float ndl=dot(Nf,uSun), geo=smoothstep(-.02,.10,dot(N,uSun)); float dif=mix(mix(sat(ndl*.84+.16),sat(ndl*.76+.24),ks),sat(ndl),rock)*geo;
  mediump float hol=vR.z>1.?vR.z-1.:vR.z; sh*=1.-smoothstep(.85,1.05,vR.z); /* above 1: the underside of a cornice, always in its own shade */ mediump float ao=m.g*mix(1.,.35,smoothstep(.05,.8,vC))*(1.-.55*hol)*clamp(1.+1.6*ib.y,.45,1.15); dif*=1.-.50*hol;
  ${MOUNTAIN.built ? 'ao*=1.-.6*bu.g;' : ''}
  mediump vec3 zen=uZen, hz=uHz;
  mediump vec3 amb=(mix(hz*.8,zen*1.7+hz*.30,.5+.5*Nf.y))*ao*.95; amb=mix(vec3(dot(amb,vec3(.2126,.7152,.0722))),amb,.78); amb*=1.+.75*dot(Nf.xz-N.xz,normalize(uSun.xz))+.55*max(ice,own)*dot(N.xz,normalize(uSun.xz)); amb+=sunColor()*.045*ao*smoothstep(0.,.4,uSun.y);
  amb*=mix(vec3(1.),vec3(1.18,1.02,.80),rock*(1.-${rise(tint.low, 'vW.y')}));
  mediump vec3 col=alb*(sunColor()*dif*sh*.335+amb*mix(.78,.55,smoothstep(.05,.5,uSun.y)));
  // snow glitter and grazing sheen. From far off the bumps are too small to see, but they still spread the light: as much of it, over a wider spot and so fainter. A sharp glint there looks like wet plastic
  vec3 hv=normalize(V+uSun); float sp=pow(sat(dot(Ns,hv)),mix(60.,12.,sfar))*mix(.42,.05,smoothstep(0.,.6,sf))*(1.-.77*sfar)*(1.-sl); if(sl>0.){ float h1=pow(sat(dot(Ns,hv)),mix(70.,12.,sfar)), h2=h1*h1; sp+=sl*(h2*h2*h2*mix(4.,6.,old)*mix(.2,1.15,gloss)*(1.-sfar)+h1*mix(mix(.12,.4,gloss),.42,sfar)); mediump float fr=1.-sat(dot(Ns,V)); fr*=fr; fr*=fr; col=mix(col,mix(hz,zen,sat(reflect(-V,Ns).y*2.2))*mix(.75,1.,sh),sl*(1.-rock)*(.04+.5*fr)); } if(skin>0.){ float h1=pow(sat(dot(Ns,hv)),28.); sp+=skin*h1*mix(.25,1.25,polish); mediump float fr=1.-sat(dot(Ns,V)); fr*=fr; fr*=fr; col=mix(col,mix(hz,zen,sat(reflect(-V,Ns).y*2.2))*mix(.8,1.,sh),skin*(1.-rock)*(.08+.42*fr)); } /* a dull shine, like eggshell. The wind polishes firm snow, soft snow is dull */ vec2 gc=floor(vW.xz*38.); float gl=(1.-sl)*(1.-.7*skin)*fract(sin(dot(gc,vec2(12.9898,78.233)))*43758.5453);
  sp+=step(.9965,gl)*pow(sat(dot(Ns,hv)),6.)*26.*(1.-smoothstep(6.,26.,dist));
  ${DUST ? 'sp*=0.;' : ''} col+=sunColor()*sp*sh*geo*(1.-rock)*.28*(1.-smoothstep(.1,.5,vC));
  // wisps of grains running over the snow. They stop where the ground falls away downwind: from there the snow is in the air (WISP_V).
  // The noise is one small tile, so nothing may show it twice. Gusts are two patterns that never line up, and move at different speeds. Inside a gust the ground
  // is cut into strips of uneven shape, and each strip reads the tile from a place of its own (SPOT); each fades out where the next one takes over
  if(uDrift.w>0.&&dist<260.&&e>0.&&lee>0.&&N.y>.5){ float run=uDrift.x; vec4 m1=texture2DLodEXT(tD,vec2((wp.x-run*.83)/149.+wp.y*.0041,wp.y/67.-run*.0009),3.), m2=texture2DLodEXT(tD,vec2((wp.x-run*.61)/97.-wp.y*.0067,wp.y/41.+run*.0013+.37),3.); // read soft, so the streamers bend and don't crinkle
    mediump float gs=smoothstep(.0,.17,m1.r*.55+m2.r*.45-.578+uDrift.y*.12)*(1.-smoothstep(60.,260.,dist))*e*lee*(1.-wall)*smoothstep(.5,.72,N.y)*(1.-.9*rock);
    if(gs>.004){ vec2 q=vec2(wp.x-run,wp.y+(m1.g-.5)*1.3+(m2.r-.5)*4.4); float k=q.y/7.3+q.x/83.+m2.g*2.6+m1.r*3., t=fract(k), u=1.-abs(2.*t-1.), w=1.-u; vec2 p=vec2(q.x/97.+q.y*.021,q.y/6.3);
      float s=((texture2D(tD,p+SPOT(floor(k))).g-.5)*u+(texture2D(tD,p*vec2(1.13,.91)+SPOT(floor(k+.5)+.5)).g-.5)*w)/sqrt(u*u+w*w)+(texture2D(tD,vec2((wp.x-run*1.31)/29.-q.y*.043,q.y/2.9+m1.r*2.)).g-.5)*.5;
      mediump float dr=smoothstep(.05,.36,s)*gs*uDrift.w; col=mix(col,(sunColor()*sh*.34+amb*1.05)${DUST ? '*' + vec(DUST.map(v => v * 1.5)) : ''},dr*.36); } }
  mediump float low=1.-${rise(tint.low, 'vW.y')}; col*=mix(vec3(1.+.75*low*(1.-sat(dif*sh*2.6))),mix(mix(${vec([0.75, 0.79, 0.69].map((v, i) => v + ([0.56, 0.74, 0.98][i] - v) * MOUNTAIN.blue))},vec3(1.05,1.24,.98),low),mix(vec3(.865,.905,.885),vec3(.82,.855,.85),low),sat(dif*sh*mix(1.6,7.,low))),1.-rock); // matched to film: whiter, less glare, shade more grey than blue
  if(uLamp.w>0.){ vec3 l=vW-uLamp.xyz; float d2=dot(l,l); l*=inversesqrt(d2); float c=dot(l,uLampD); col+=alb*vec3(1.,.90,.74)*uLamp.w*(.35+.65*sat(-dot(Nf,l)*1.6))*(smoothstep(.80,.985,c)/(1.+d2*.0035)+.35*smoothstep(.1,.9,c)/(1.+d2*.05)); } // his headlamp, after dark
  gl_FragColor=vec4(aerial(col,cameraPosition,vW),1.);
}`;
export const SKY_F =
  COMMON +
  /* glsl */ `
varying vec3 vD; void main(){ vec3 d=normalize(vD); vec3 c=teal(skyColor(d,cameraPosition.y),cameraPosition.y);
  if(d.y<0.) c=mix(c,skyColor(vec3(d.x,.0,d.z),5000.)*.9,sat(-d.y*6.));
  float mu=dot(d,uSun); c+=sunColor()*smoothstep(.99994,.99998,mu)*14.+sunColor()*.9*exp((mu-1.)*2600.);
  ${
    MOUNTAIN.halo
      ? `if(uSun.y>0.){ // ice crystals bend the light by 22 degrees: red on the inside of the ring, white beyond. Those that float flat make the two spots beside the sun and the pillar through it
    float a=degrees(acos(clamp(mu,-1.,1.)))-22., r=smoothstep(-1.1,.1,a)*exp(-max(a,0.)*.42), h=degrees(asin(clamp(d.y,-1.,1.))-asin(uSun.y)), w=degrees(acos(clamp(dot(normalize(d.xz),normalize(uSun.xz)),-1.,1.)))*sqrt(1.-uSun.y*uSun.y)-22.;
    float q=smoothstep(-.9,.1,w)*exp(-max(w,0.)*.34)*exp(-h*h*.55), top=exp(-pow(w+22.,2.)*.006)*step(0.,h), line=exp(-h*h*2.2)*(1.-smoothstep(22.,60.,w+22.))*smoothstep(12.,24.,w+22.)*.05, up=exp(-pow(w+22.,2.)*.8)*exp(-abs(h)*.13)*.10;
    vec3 tone=mix(vec3(1.25,.78,.52),vec3(1.,1.,1.04),smoothstep(-.5,1.5,a)), spot=mix(vec3(1.35,.70,.38),mix(vec3(1.1,1.05,.8),vec3(.8,.95,1.2),smoothstep(1.2,3.5,w)),smoothstep(-.4,1.,w));
    c+=${f(MOUNTAIN.halo)}*smoothstep(-.02,.05,d.y)*sunColor()*(tone*r*(.035+.075*top)+spot*q*.42+vec3(line+up)*.5); }`
      : ''
  }
  float night=1.-smoothstep(-.14,.05,uSun.y); if(night>0.&&d.y>0.){ vec3 g=floor(d*210.); float s=fract(sin(dot(g,vec3(12.98,78.23,37.71)))*43758.54); c+=step(.9985,s)*night*.7*sat(d.y*3.); }
  gl_FragColor=vec4(c,1.); }`;
export const SKY_V = `varying vec3 vD; void main(){ vD=position; vec4 p=projectionMatrix*vec4(mat3(viewMatrix)*position,1.); gl_Position=p.xyww; }`;
export const QUAD_V = `varying vec2 vU; void main(){ vU=uv; gl_Position=vec4(position.xy,0.,1.); }`;
// Sun-shadow pass: marches the height grid towards the sun, result is a soft shadow texture.
export const SHADOW_F = /* glsl */ `precision highp float; varying vec2 vU; uniform sampler2D tH; uniform vec3 uSun; uniform float uN,uSize,uRes,uReach;
float H(vec2 p){ vec2 f=p/uSize*uN-.5; ivec2 i=ivec2(floor(f)); vec2 u=f-vec2(i); ivec2 M=ivec2(int(uN)-1); 
  float a=texelFetch(tH,clamp(i,ivec2(0),M),0).r,b=texelFetch(tH,clamp(i+ivec2(1,0),ivec2(0),M),0).r,c=texelFetch(tH,clamp(i+ivec2(0,1),ivec2(0),M),0).r,d=texelFetch(tH,clamp(i+ivec2(1),ivec2(0),M),0).r; return mix(mix(a,b,u.x),mix(c,d,u.x),u.y); }
void main(){ vec2 p=vU*uSize; float h=H(p)+uRes*.35; vec2 d=normalize(uSun.xz); float tn=uSun.y/length(uSun.xz); float s=1.,t=uRes*1.2,at=0.,by=0.,near=9.;
  for(int i=0;i<88;i++){ vec2 q=p+d*t; if(q.x<0.||q.y<0.||q.x>uSize||q.y>uSize||t>uReach) break; float y=h+tn*t, c=.5+(y-H(q))/(t*.022+uRes*.35), st=max(uRes*.9,t*.055); s=min(s,c); if(st>uRes*2.&&c<near){ near=c; at=t; by=st; } if(s<=0.||y>${f(top.alt + 151)}) break; t+=st; }
  // The steps grow to a hundred metres and more, and a crest between two of them was missed or not by turns: the edge of its shadow came out as a saw. So look again, closely, where the ray came nearest to the ground
  if(s>0.&&by>0.) for(int i=1;i<16;i++){ t=at+by*(float(i)/8.-1.); vec2 q=clamp(p+d*t,vec2(0.),vec2(uSize)); s=min(s,.5+(h+tn*t-H(q))/(t*.022+uRes*.35)); }
  gl_FragColor=vec4(clamp(s,0.,1.)); }`;
// Snow torn off the high ridges: soft puffs that start at the crest and stream away downwind.
export const PLUME_V =
  COMMON +
  /* glsl */ `
attribute vec4 aO; attribute vec3 aS; uniform float uBlow; varying vec2 vQ; varying float vA,vR; varying vec3 vL,vE;
void main(){ const vec3 W=${vec([WX, 0, WZ])}; float turn=aO.w+uTime/(9.+9.*fract(aO.w*7.3)), age=fract(turn), go=floor(turn), sd=fract(aO.w*41.7+go*.6180340), big=fract(aO.w*17.3+go*.7548777); // each puff leaves from a new place, with a new shape, every time
  vec3 p=aO.xyz+W*aS.x*(age*.75+age*age*.25)+vec3(0.,aS.y*(.10+.42*age)-aS.x*.20*age*age,0.)+${vec([-WZ, 0, WX])}*(sd-.5)*aS.y*age*1.1;
  float sz=aS.y*(.28+.72*sqrt(age))*.5; vec4 v=viewMatrix*vec4(p,1.); vec2 w=(viewMatrix*vec4(W,0.)).xy; float l=length(w); vec2 ax=l>.05?w/l:vec2(1.,0.);
  vQ=position.xy; vR=fract(aO.w*3.1+go*.5698403); sz*=.75+.5*big; v.xy+=(ax*position.x*(1.+1.5*l)+vec2(-ax.y,ax.x)*position.y)*sz; float d=length(v.xyz);
  vA=smoothstep(0.,.16,age)*pow(1.-age,1.15)*aS.z*(.6+.8*fract(big*7.7))*uBlow*smoothstep(150.,1100.,d);
  vec3 dir=normalize(p-cameraPosition); float mu=sat(dot(dir,uSun)); vec3 c=sunColor()*(.24+.5*pow(mu,5.)+.6*pow(mu,40.))+skyColor(vec3(0.,1.,0.),6000.)*.9+skyColor(normalize(vec3(-uSun.x,.1,-uSun.z)),6000.)*.35; vL=aerial(c,cameraPosition,p);
  gl_Position=vA<.004?vec4(2.,2.,2.,1.):projectionMatrix*v; }`;
export const PLUME_F =
  /* glsl */ `precision highp float; uniform sampler2D tD; uniform float uTime; varying vec2 vQ; varying float vA,vR; varying vec3 vL;
void main(){ float r=length(vQ); vec2 u=vec2(vQ.x*.16-uTime*.02,vQ.y*.24)+vec2(vR*7.1,vR*3.7); float n=texture2D(tD,u).r*.65+texture2D(tD,u*2.7+.3).g*.35; float a=smoothstep(1.,.15,r)*smoothstep(.30,.72,n+.22*(1.-r)); gl_FragColor=vec4(vL,sat2(a*vA)); }`.replace(
    'sat2(a*vA)',
    'clamp(a*vA,0.,1.)',
  );
// a wisp of blown snow: a soft ribbon along the path it takes. aA: metres along, side, and how wide; aB: age 0..1, seed, strength
export const WISP_V =
  COMMON +
  /* glsl */ `
attribute vec3 aT; attribute vec3 aA; attribute vec3 aB; uniform float uShade; varying vec2 vQ; varying float vA,vR; varying vec3 vL;
void main(){ vec4 v=viewMatrix*vec4(position,1.); vec3 t=(viewMatrix*vec4(aT,0.)).xyz, s=normalize(cross(t,normalize(v.xyz))+1e-4); v.xyz+=s*aA.y*aA.z; float d=length(v.xyz);
  vQ=vec2(aA.x,aA.y); vR=aB.y; vA=aB.z*smoothstep(3.,9.,d)*(1.-smoothstep(70.,130.,d)); vec3 dir=normalize(position-cameraPosition); float mu=sat(dot(dir,uSun));
  vL=sunColor()*(.27+.45*pow(mu,6.))*uShade+skyColor(vec3(0.,1.,0.),6000.)*.9+skyColor(normalize(vec3(-uSun.x,.1,-uSun.z)),6000.)*.3; vL=mix(vec3(dot(vL,vec3(.25,.6,.15)))*vec3(1.22,1.2,1.3),vL,.35+.65*uShade); ${DUST ? `vL*=${vec(DUST.map(v => v * 1.3))};` : ''} gl_Position=projectionMatrix*v; }`;
export const WISP_F = /* glsl */ `precision highp float; uniform sampler2D tD; uniform float uTime; varying vec2 vQ; varying float vA,vR; varying vec3 vL;
void main(){ float y=vQ.y+(texture2D(tD,vec2(vQ.x*.013-uTime*.07+vR*31.,vR*7.+uTime*.019)).r-.5)*1.3; float n=texture2D(tD,vec2(vQ.x*.021-uTime*.23+vR*17.,vQ.y*.06+vR*7.+uTime*.031)).r*.6+texture2D(tD,vec2(vQ.x*.041-uTime*.49+vR*43.,vQ.y*.12+vR*3.-uTime*.047)).g*.4; // slides sideways through the noise as it runs, so its shape keeps changing
  gl_FragColor=vec4(vL,clamp((1.-smoothstep(.0,.9,abs(y)))*(1.-smoothstep(.75,1.,abs(vQ.y)))*smoothstep(.36,.72,n)*vA,0.,1.)); }`;
export const CLOUD_F =
  COMMON +
  /* glsl */ `
varying vec2 vU; uniform highp sampler2D tDepth,tHist,tDist; uniform sampler3D tN; uniform mat4 uInv,uPrev; uniform vec3 uCam;
layout(location=0) out vec4 oC; layout(location=1) out vec4 oD; uniform float uSeaIn,uSeaOut,uBank,uBankY,uDark,uFrame,uNear,uFar,uKeep,uSteps,uHalf; uniform vec3 uAmb;
vec3 wind(){return vec3(uTime*.0016,0.,uTime*.0007);}
// the noise is a small block that repeats. Cut through it at an odd angle, and bend it by waves that never fall in step, and no two places look alike
const mat3 TURN=mat3(.7373,.3419,-.5826,-.2134,.9341,.2782,.6394,-.0838,.7643);
vec3 bend(vec3 p){ vec2 a=sin(p.zx/vec2(5230.,6710.)+vec2(.7,2.1)), b=sin((p.xz+p.zx*vec2(.62,-.47))/vec2(13900.,11300.)+vec2(4.,1.3)); return p+vec3(a.x*760.+b.x*2300.,(a.x*b.y+b.x)*420.,a.y*690.+b.y*2100.); }
float seaTop(vec3 p){ float r=length(p.xz-${vec(valley ? [valley.x, valley.z] : [0, 0])}); return mix(uSeaIn,uSeaOut,${rise(valley ? valley.clear : [3300, 9500], 'r')})+smoothstep(9000.,20000.,r)*(sin(p.x/8300.+p.z/21100.+1.)*sin(p.z/6900.-p.x/17300.)*230.-60.); }
float sea(vec3 p){ float T=seaTop(p); if(p.y<=T-2300.) return 0.; vec3 o=bend(p); float n=texture(tN,TURN*(o*vec3(1.,1.5,1.))/6400.+wind()*.6).r; float w=smoothstep(7000.,38000.,length(p.xz-uCam.xz)), h=(T-p.y)/620.+(n-.52)*mix(3.4,1.15,w); if(h<=0.) return 0.;
  float k=.75*(1.-.75*w); if(h<1.+k) h-=(1.-texture(tN,TURN*o.zxy/1450.+wind()*1.8).r)*k; return clamp(h,0.,1.)*smoothstep(T-2300.,T-1300.,p.y); }
float bank(vec3 p){ float a=1.-abs(p.y-uBankY)/720.; if(a<=0.) return 0.; float n=texture(tN,TURN*p/2300.+wind()*5.).r, m=(n*.72-.5)*3.2+a*.9-1.75+uBank*1.9; if(m<=-.896) return 0.; if(m<1.) m+=texture(tN,TURN*p.zxy/520.+wind()*13.).r*.896; return clamp(m,0.,1.)*smoothstep(0.,.25,a); }
float ign(vec2 p){ return fract(52.9829189*fract(dot(p,vec2(.06711056,.00583715)))); }
// what the frames before found here, for cloud about td metres away. Only spots that looked as far as this one count
// (else cloud seen past a skier or a snow edge that has just moved away would keep its gap). oD: how far each spot sees (km), how many frames it has been building up, how far off its cloud is (km)
float before(vec3 rd,float td,float T,float deep,out vec4 old,out vec2 nd){ old=vec4(0.); nd=vec2(0.); vec4 pp=uPrev*vec4(uCam+rd*td,1.); if(uKeep<=0.||pp.w<=0.) return 0.; vec2 pu=pp.xy/pp.w*.5+.5; float W=0.;
  ivec2 sz=textureSize(tHist,0); vec2 g=pu*vec2(sz)-.5, f=fract(g); ivec2 b=ivec2(floor(g));
  for(int i=0;i<4;i++){ ivec2 o=ivec2(i&1,i>>1), c=b+o; if(c.x<0||c.y<0||c.x>=sz.x||c.y>=sz.y) continue; vec3 h=texelFetch(tDist,c,0).rgb; float same=1.-smoothstep(.06,.2,abs(h.r-T)/max(min(h.r,T),1e-4)); same=max(same,deep*step(td*.0016,min(h.r,T)));
    float w=(o.x==1?f.x:1.-f.x)*(o.y==1?f.y:1.-f.y)*same; old+=w*texelFetch(tHist,c,0); nd+=w*h.gb; W+=w; }
  if(W>.001){ old/=W; nd/=W; } return W; }
void main(){
  float z=texture2D(tDepth,vU).r; vec4 q=uInv*vec4(vU*2.-1.,1.,1.); vec3 far=q.xyz/q.w, rd=normalize(far-uCam);
  vec4 q2=uInv*vec4(vU*2.-1.,z*2.-1.,1.); float tmax=z>=1.?9e4:length(q2.xyz/q2.w-uCam);
  float T=min(tmax,3e4)*.001; vec4 old; vec2 nd;
  // turn about, small blocks of spots that are already well built up just carry on from before
  if(uHalf>.5&&(((int(gl_FragCoord.x)>>3)+(int(gl_FragCoord.y)>>3)+int(uFrame))&1)==1){ float td=texelFetch(tDist,ivec2(gl_FragCoord.xy),0).b*1e3; if(td>0.&&before(rd,td,T,0.,old,nd)>.6&&nd.x>5.){ oC=old; oD=vec4(T,nd,1.); return; } }
  float jit=fract(ign(gl_FragCoord.xy)+uFrame*.61803);
  vec3 acc=vec3(0.); float tr=1.; float mu=dot(rd,uSun); float ph=.55+1.5*pow(sat(mu*.5+.5),6.)+3.*pow(sat(mu),40.);
  vec3 S=sunColor(), A=uAmb, haze=hazeC(rd,uCam.y); float wt=0.,wd=0.;
  if(uBank>.01){ float t0=0.,t1=min(tmax,5200.); float a=(uBankY-720.-uCam.y)/rd.y,b=(uBankY+720.-uCam.y)/rd.y; t0=max(t0,min(a,b)); t1=min(t1,max(a,b));
    if(t1>t0){ float st=(t1-t0)/uSteps; float pv=t0; for(float i=0.;i<40.;i++){ if(i>=uSteps||tr<.02) break; float f=(i+jit)/uSteps, t=t0+(t1-t0)*f*f; float dt=(t1-t0)*(2.*f)/uSteps; vec3 p=uCam+rd*t; float d=bank(p); if(d>.003){ float l=bank(p+uSun*190.); float lit=exp(-(l*1.6+d*.5)); vec3 c=mix(S*.30*(lit*ph+.10)+A*.62,(S*.06*(lit*ph+.10)+mix(vec3(dot(A,vec3(.3,.59,.11))),A,.5)*vec3(.72,.98,.93)*.17)*(.35+1.5*sat((p.y-uBankY+350.)/900.))*(.55+.9*smoothstep(.35,.7,texture(tN,TURN*p/3100.+.4).r)),uDark); float e=exp(-d*dt*.011); acc+=tr*(1.-e)*c; wt+=tr*(1.-e)*t; wd+=tr*(1.-e); tr*=e; } } } }
  { float lo=uSeaOut-2300.,hi=max(uSeaIn,uSeaOut)+1050.; float a=(lo-uCam.y)/rd.y,b=(hi-uCam.y)/rd.y; float t0=max(0.,min(a,b)),t1=min(tmax,max(a,b)); t1=min(t1,t0+mix(9000.,26000.,sat(t0/20000.)));
    if(t1>t0&&t0<7.5e4) for(float i=0.;i<48.;i++){ if(i>=uSteps*1.25||tr<.02) break; float f=(i+jit)/(uSteps*1.25); f=f*(.35+.65*f); float t=t0+(t1-t0)*f; vec3 p=uCam+rd*t; float d=sea(p); if(d>.003){ float dt=(t1-t0)/(uSteps*1.25); float l=sea(p+uSun*260.)+sea(p+uSun*700.)*.8; float lit=exp(-l*1.15); float hh=sat((p.y-seaTop(p)+900.)/1500.); vec3 c=S*.27*(lit*ph+.07)*(.55+.45*hh)+A*(.32+.42*hh); c=air(c,haze,uCam,p); float e=exp(-d*dt*.0062); acc+=tr*(1.-e)*c; wt+=tr*(1.-e)*t; wd+=tr*(1.-e); tr*=e; } } }
  vec4 cur=vec4(acc,1.-tr); float td=wd>.01?wt/wd:min(tmax,2e4);
  // carry on from the frames before; a spot that starts afresh evens out quickly
  float W=before(rd,td,T,smoothstep(.9,.98,cur.a),old,nd), n=nd.x*smoothstep(0.,.3,W);
  oC=mix(cur,old,min(uKeep,n/(n+1.))); oD=vec4(T,min(n+1.,20.),td*.001,1.); }`;
// bright parts of the frame at quarter size; its mip levels make the glow
export const GLOW_F = /* glsl */ `precision mediump float; varying highp vec2 vU; uniform mediump sampler2D tC,tCl; uniform highp vec2 uPx; uniform float uExp;
void main(){ vec3 c=vec3(0.); for(int i=0;i<4;i++){ highp vec2 o=vec2(i<2?-1.:1.,(i==0||i==2)?-1.:1.)*uPx; c+=min(texture2D(tC,vU+o).rgb,vec3(24.)); } vec4 k=texture2D(tCl,vU); c=(c*.25*(1.-k.a)+k.rgb)*uExp;
  float l=max(c.r,max(c.g,c.b)); gl_FragColor=vec4(c*smoothstep(1.05,2.6,l),1.); }`;
export const SOFT_F = /* glsl */ `precision mediump float; varying highp vec2 vU; uniform mediump sampler2D tG; uniform highp vec2 uGPx;
vec3 glow(float l,float w){ highp vec2 o=uGPx*exp2(l)*.75; return (textureLod(tG,vU+o,l).rgb+textureLod(tG,vU-o,l).rgb+textureLod(tG,vU+vec2(o.x,-o.y),l).rgb+textureLod(tG,vU-vec2(o.x,-o.y),l).rgb)*.25*w; }
void main(){ gl_FragColor=vec4(glow(1.,.20)+glow(2.5,.16)+glow(4.,.13)+glow(5.5,.10),1.); }`;
// how much of the sun shows through the cloud: one answer for the whole picture, so it is looked up at the corners only
export const FINAL_V = /* glsl */ `uniform vec3 uSunS; uniform mediump sampler2D tCl; varying vec2 vU; varying float vS; void main(){ vU=uv; vS=uSunS.z>0.?1.-textureLod(tCl,clamp(uSunS.xy,0.,1.),0.).a:0.; gl_Position=vec4(position.xy,0.,1.); }`;
// at the size of the cloud picture: the cloud softened as FINAL_F wants it, and a mark on the spots where near and far things meet with cloud about, which are the only ones that need the careful way
export const MIST_F = /* glsl */ `precision highp float; in vec2 vU; uniform mediump sampler2D tCl; uniform highp sampler2D tDepth,tDist; uniform vec4 uEye; uniform vec2 uPx; uniform float uCell; layout(location=0) out vec4 oC; layout(location=1) out vec4 oE;
void main(){ mediump vec4 k=texture(tCl,vU)*.4+(texture(tCl,vU+uPx*vec2(1.,.4))+texture(tCl,vU+uPx*vec2(-.4,1.))+texture(tCl,vU+uPx*vec2(-1.,-.4))+texture(tCl,vU+uPx*vec2(.4,-1.)))*.15; oC=k; oE=vec4(0.);
  if(k.a+k.r+k.g+k.b>0.){ ivec2 b=ivec2(gl_FragCoord.xy), M=textureSize(tDist,0)-1, sz=textureSize(tDepth,0), p=ivec2(vU*vec2(sz)-uCell*.5); int n=int(ceil(uCell)); float lo=1e9, hi=0., zl=1., zh=0.;
    for(int i=0;i<9;i++){ float t=texelFetch(tDist,clamp(b+ivec2(i%3-1,i/3-1),ivec2(0),M),0).r; lo=min(lo,t); hi=max(hi,t); }
    if(hi<=lo*1.05){ for(int j=0;j<=n;j++) for(int i=0;i<=n;i++){ float z=texelFetch(tDepth,clamp(p+ivec2(i,j),ivec2(0),sz-1),0).r; zl=min(zl,z); zh=max(zh,z); }
      float e=length(vec3((vU*2.-1.)*uEye.xy,1.)); lo=min(lo,min(uEye.z*uEye.w/(uEye.w-zl*(uEye.w-uEye.z))*e,3e4)*.001); hi=max(hi,min(uEye.z*uEye.w/(uEye.w-zh*(uEye.w-uEye.z))*e,3e4)*.001); }
    if(hi>lo*1.05) oE=vec4(1.); } }`;
export const FINAL_F = /* glsl */ `precision highp float; varying vec2 vU; varying float vS; uniform mediump sampler2D tC,tCl,tG,tMist,tEdge; uniform highp sampler2D tDepth,tDist; uniform vec4 uEye; uniform vec2 uPx; uniform vec3 uSunS; uniform float uExp,uFade,uVig,uFrost,uGog,uTime,uPop;
mediump vec3 aces(mediump vec3 x){ return clamp((x*(2.51*x+.03))/(x*(2.43*x+.59)+.14),0.,1.); }
// the clouds are drawn coarser than the ground: at an edge, take them only from spots that see about as far as this one
float dist(vec2 u){ vec2 e=(u*2.-1.)*uEye.xy; return min(uEye.z*uEye.w/(uEye.w-texture2D(tDepth,u).r*(uEye.w-uEye.z))*sqrt(1.+dot(e,e)),3e4)*.001; }
void main(){ mediump vec3 c=texture2D(tC,vU).rgb; vec4 k;
  if(texture2D(tEdge,vU).r<=0.) k=texture2D(tMist,vU); else { float T=dist(vU); // most of the picture is nowhere near an edge with cloud on it, and MIST_F has the answer ready
  vec2 a1=vU+uPx*vec2(1.,.4), a2=vU+uPx*vec2(-.4,1.), a3=vU+uPx*vec2(-1.,-.4), a4=vU+uPx*vec2(.4,-1.); vec4 far=abs(vec4(texture2D(tDist,a1).r,texture2D(tDist,a2).r,texture2D(tDist,a3).r,texture2D(tDist,a4).r)-T); float off=max(max(max(far.x,far.y),max(far.z,far.w)),abs(texture2D(tDist,vU).r-T));
  if(off<T*.1) k=texture2D(tCl,vU)*.4+(texture2D(tCl,a1)+texture2D(tCl,a2)+texture2D(tCl,a3)+texture2D(tCl,a4))*.15;
  else { // a pixel on an edge is part near thing, part whatever is behind it: find how much of each, and put the cloud only over the part behind
    vec2 px=1./vec2(textureSize(tDepth,0)), un=vec2(0.), uf=vec2(0.); float Tn=T, Tf=T; for(int i=0;i<4;i++){ vec2 o=vec2(i<2?i*2-1:0,i<2?0:i*2-5)*px; float t=dist(vU+o); if(t<Tn){ Tn=t; un=o; } if(t>Tf){ Tf=t; uf=o; } }
    ivec2 sz=textureSize(tCl,0)-1; vec2 g=vU/uPx-.5, W=vec2(0.); ivec2 b=ivec2(floor(g+.5)); vec4 kf=vec4(0.); k=vec4(0.); for(int i=0;i<9;i++){ ivec2 q=clamp(b+ivec2(i%3-1,i/3-1),ivec2(0),sz); vec2 o=vec2(q)-g, h=(texelFetch(tDist,q,0).r-vec2(Tn,Tf))/vec2(Tn,Tf), w=exp(-1.1*dot(o,o))/(1e-3+h*h); vec4 z=texelFetch(tCl,q,0); k+=z*w.x; kf+=z*w.y; W+=w; } k/=W.x; kf/=W.y;
    if(Tf>Tn*1.1){ float near=T-Tn<Tf-T?1.:0.; vec2 on=near>.5&&dist(vU-uf)<Tn*1.1?-uf:un, of=near<.5&&dist(vU-un)>Tf*.9?-un:uf; vec3 cn=texture2D(tC,vU+on).rgb, cf=texture2D(tC,vU+of).rgb, d=cn-cf; float ep=.004*dot(cn+cf,cn+cf)+1e-6, al=clamp((dot(c-cf,d)+near*ep)/(dot(d,d)+ep),0.,1.);
      vec3 A=cn*(1.-k.a)+k.rgb, B=cf*(1.-kf.a)+kf.rgb; c=max(mix(B,A,al)+(c-mix(cf,cn,al))*(1.-mix(kf.a,k.a,al)),0.); k=vec4(0.); } } }
  c=c*(1.-k.a)+k.rgb;
  vec2 q=vU-.5; vec2 asp=vec2(uPx.y/uPx.x,1.);
  if(uSunS.z>0.){ float vis=vS; vec2 s=(vU-uSunS.xy)*asp; float r=length(s); c+=vec3(1.,.82,.6)*uSunS.z*vis*(.10*exp(-r*3.2)+.05*exp(-r*11.)); vec2 gh=(vU-(1.-uSunS.xy)*.8-.1)*asp; c+=vec3(.5,.8,1.)*uSunS.z*vis*.018*smoothstep(.11,.09,length(gh)); }
  c*=uExp; c+=texture2D(tG,vU).rgb;
  // tone curve partly on brightness alone, so strong colours stay strong as they get bright
  mediump float L=dot(c,vec3(.2126,.7152,.0722)); mediump vec3 byL=c*(aces(vec3(L)).x/max(L,1e-4)); byL=mix(byL,vec3(1.),smoothstep(.85,1.5,max(byL.r,max(byL.g,byL.b)))*.7); c=clamp(mix(aces(c),byL,.45),0.,1.);
  // lift weak colours more than strong ones; sun side a little warm, shadow side a little cool; then contrast
  mediump float l=dot(c,vec3(.3,.59,.11)), mx=max(c.r,max(c.g,c.b)), sa=(mx-min(c.r,min(c.g,c.b)))/max(mx,1e-3); c=max(mix(vec3(l),c,1.+uPop*(.42-.26*sa)),0.);
  c*=mix(vec3(.95,.99,1.06),vec3(1.012,1.,.985),smoothstep(.12,.75,l)); c=mix(c,c*c*(3.-2.*c),.40);
  float v=smoothstep(1.02,.38,length(q*vec2(1.05,1.))); c*=mix(1.,v,uVig); c=mix(c,vec3(.80,.87,.94)*(.25+l),uFrost*smoothstep(.42,.80,length(q)));
  if(uGog>0.){ vec2 e=abs(vU-.5)*2.; e*=e; e*=e; float g=e.x*e.x+e.y*e.y; c=mix(c,vec3(.012,.013,.016),smoothstep(.72,1.25,g)*.96); } // the soft edge of his goggles, in the corners
  c=pow(clamp(c,0.,1.),vec3(1./2.2)); c+=(fract(sin(dot(gl_FragCoord.xy+uTime,vec2(12.9898,78.233)))*43758.5453)-.5)/160.;
  gl_FragColor=vec4(c*uFade,1.); }`;

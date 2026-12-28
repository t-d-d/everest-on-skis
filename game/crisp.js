// Drawn smaller than full size (speed.js), the picture goes soft. So the last step sharpens it a little, the more the smaller it is, and at full size not at all.
// Only the ground and what stands on it: clouds and sky are soft and should be. It works on how bright a spot looks, not on its light, or the sun's side of a ridge would get an outline.
import { G } from './state.js';
import { clamp } from './math.js';

export const SHARP = {
  most: 1.3, // how strongly, at its strongest
  from: 0.75, // the size at which it is at its strongest
  room: 0.12, // how far a spot may go past the brightest and the darkest next to it, as a part of the difference between them. More than this shows as an outline
  now: 0,
  u: { value: 0 },
};
export function crisp() {
  SHARP.u.value = SHARP.now = SHARP.most * clamp((1 - G.scale) / (1 - SHARP.from), 0, 1);
}
// Hard edges, such as his arm against the snow, are smoothed when they are drawn, and sharpening would make stairs of them. So those are mostly left alone
export function sharpened(shader) {
  const first = 'mediump vec3 c=texture2D(tC,vU).rgb;',
    over = 'c=c*(1.-k.a)+k.rgb;',
    edge = 'k=vec4(0.); } } }'; // here cloud and ground have been put together already
  if ([first, over, edge].some(s => shader.split(s).length !== 2)) throw new Error('the last shader has changed: crisp.js must follow it');
  return shader
    .replace(
      'void main(){',
      `uniform float uSharp;
float seen(vec2 u){ float l=dot(texture2D(tC,u).rgb,vec3(.2126,.7152,.0722))*uExp; return sqrt(l/(l+1.)); }
void main(){ float crisp=1.;
  if(uSharp>0.){ vec2 px=1./vec2(textureSize(tC,0)); float m=seen(vU), a=seen(vU+vec2(px.x,0.)), b=seen(vU-vec2(px.x,0.)), n=seen(vU+vec2(0.,px.y)), s=seen(vU-vec2(0.,px.y));
    float lo=min(m,min(min(a,b),min(n,s))), hi=max(m,max(max(a,b),max(n,s))), room=(hi-lo)*${SHARP.room};
    float to=clamp(m+(m-(a+b+n+s)*.25)*uSharp*mix(1.,.2,smoothstep(.06,.22,hi-lo)),max(lo-room,0.),min(hi+room,.995)), k0=m*m, k1=to*to; crisp=clamp(k1*(1.-k0)/max(k0*(1.-k1),1e-5),.5,2.); }`,
    )
    .replace(first, first + ' vec3 bare=c; float hid=-1.;')
    .replace(edge, 'hid=mix(kf.a,k.a,al); ' + edge)
    .replace(over, 'if(hid<0.) hid=k.a; ' + over + ' c=max(c+bare*(crisp-1.)*(1.-hid),0.);'); // no more than is seen of it through the cloud
}

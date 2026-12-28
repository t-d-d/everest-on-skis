// The shadows boulders throw on the snow, and the dark at their feet. The ground's own shadow map has a point every few metres, too coarse for a boulder. So each lies in a small patch that follows the ground, and for each spot of it the shader asks whether the boulder is between there and the sun.
import * as THREE from 'three';
import { floor, normal } from './core.js';
import { U } from './light.js';
import { terr } from './tiles.js';
import { COMMON } from './shaders.js';
import { NEAR, HALF } from './map.js';
import { clamp } from './math.js';

const A = 4, // pieces across, and along
  B = 6,
  V = (A + 1) * (B + 1),
  LONGEST = 7; // times as long as the boulder is high, with the sun very low
export class RockShade {
  constructor(scene, n) {
    const g = (this.g = new THREE.BufferGeometry()),
      I = new Uint16Array(n * A * B * 6);
    this.n = 0;
    for (const [k, m] of [
      ['position', 3],
      ['at', 4], // the middle of its boulder, and how big that is
      ['up', 3], // the way the snow faces there
    ])
      g.setAttribute(k, new THREE.BufferAttribute(new Float32Array(n * V * m), m).setUsage(THREE.DynamicDrawUsage));
    for (let q = 0, o = 0; q < n; q++)
      for (let j = 0; j < B; j++)
        for (let i = 0; i < A; i++, o += 6) {
          const k = q * V + j * (A + 1) + i;
          I.set([k, k + 1, k + A + 2, k, k + A + 2, k + A + 1], o);
        }
    g.setIndex(new THREE.BufferAttribute(I, 1));
    g.setDrawRange(0, 0);
    this.mesh = new THREE.Mesh(
      g,
      new THREE.ShaderMaterial({
        transparent: true,
        depthWrite: false,
        blending: THREE.MultiplyBlending,
        polygonOffset: true,
        polygonOffsetFactor: -3,
        polygonOffsetUnits: -3,
        side: THREE.DoubleSide,
        uniforms: Object.fromEntries(['uSunC', 'uTime', 'uZen', 'uHz', 'tSh'].map(k => [k, terr.uniforms[k]]).concat([['uSun', U.uSun]])),
        vertexShader:
          COMMON +
          `uniform sampler2D tSh; uniform vec3 uZen,uHz; attribute vec4 at; attribute vec3 up; varying vec3 q,sh; varying vec2 b; varying float d;
        void main(){ q=(position-at.xyz)/at.w; b=vec2(fract(at.x*.37+at.z*.61)*6.28,at.w);
          float l=dot(up,uSun), lit=smoothstep(.0,.10,l); vec2 m=(at.xz+${HALF.toFixed(1)})/${NEAR.size.toFixed(1)}; if(all(greaterThan(m,vec2(.002)))&&all(lessThan(m,vec2(.998)))) lit*=textureLod(tSh,m,0.).r; // none where the mountain is in the way already
          vec3 day=sunColor()*.335*sat(l*.84+.16), sky=((uZen*1.7+uHz*.3)*.95+sunColor()*.045)*.66; sh=mix(vec3(1.),sky/(sky+day),lit); // what is left of the light where the sun does not come
          vec3 p=position; d=length(p-cameraPosition); p.y+=clamp((d-50.)*.0045,0.,.5); gl_Position=projectionMatrix*viewMatrix*vec4(p,1.); }`, // further off the ground is drawn more coarsely, and must not hide it
        fragmentShader:
          COMMON +
          `varying vec3 q,sh; varying vec2 b; varying float d;
        void main(){ float t=-dot(q,uSun); vec3 c=q+uSun*t; float a=atan(c.y,dot(c.xz,vec2(uSun.z,-uSun.x)))+b.x, r=.80+.07*sin(a*3.+b.x*5.)+.05*sin(a*5.+b.x*9.)+.03*sin(a*11.), w=.05+max(t,0.)*.035; // c: how near the way to the sun passes the middle of the boulder. It is no ball, so neither is its shadow
          float s=smoothstep(r+w,r-w,length(c))*smoothstep(-.25,.15,t);
          float o=1.-.42*smoothstep(1.55,.72,length(q)); // close to it the snow sees less of the sky
          vec3 k=mix(vec3(1.),sh,s)*mix(o,1.,s*.5); gl_FragColor=vec4(mix(vec3(1.),k,1.-smoothstep(90.,125.,d)),1.); }`,
      }),
    );
    this.mesh.frustumCulled = false;
    this.mesh.renderOrder = 1;
    scene.add(this.mesh);
  }
  start() {
    this.next = 0;
    this.sun = U.uSun.value.clone();
  }
  // one more, for a boulder at x, y, z of radius r. They are seen once done() is called
  add(x, y, z, r) {
    const { sun } = this,
      n = normal(x, z, 1.5),
      l = Math.hypot(sun.x, sun.z) || 1,
      a = -sun.x / l, // away from the sun
      b = -sun.z / l,
      face = n.x * sun.x + n.y * sun.y + n.z * sun.z,
      rise = -(n.x * a + n.z * b) / n.y, // how the ground climbs that way
      far = face > 0.02 ? clamp(1.1 / Math.max(0.05, sun.y / l + rise), 0, LONGEST) : 0,
      P = this.g.attributes,
      k = this.next++ * V;
    for (let j = 0, o = k; j <= B; j++)
      for (let i = 0; i <= A; i++, o++) {
        const u = (i / A - 0.5) * 3.2 * r,
          v = (-1.6 + (j / B) * (3.2 + Math.max(0, far - 0.6))) * r,
          X = x + a * v - b * u,
          Z = z + b * v + a * u,
          flat = y - (n.x * (X - x) + n.z * (Z - z)) / n.y;
        P.position.setXYZ(o, X, clamp(floor(X, Z, flat + 1), flat - 0.6 - r * 0.5, flat + 0.6 + r * 0.5) + 0.03, Z);
        P.at.setXYZW(o, x, y, z, r);
        P.up.setXYZ(o, n.x, n.y, n.z);
      }
  }
  done() {
    this.g.setDrawRange(0, this.next * A * B * 6);
    for (const k in this.g.attributes) {
      const q = this.g.attributes[k];
      q.clearUpdateRanges();
      q.addUpdateRange(0, this.next * V * q.itemSize);
      q.needsUpdate = true;
    }
  }
  // has the sun gone round since?
  get stale() {
    return this.sun && this.sun.dot(U.uSun.value) < 0.9988;
  }
}

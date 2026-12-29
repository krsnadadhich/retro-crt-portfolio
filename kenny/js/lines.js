import * as THREE from 'three';

export const uniforms = { uRes: { value: new THREE.Vector2(1410, 795) }, uK: { value: 1 }, uTime: { value: 0 }, uWidth: { value: 1.42 } };
export const BG = 0x0f0e0d;
export const uBg = { value: new THREE.Vector3(15/255,14/255,13/255) };

const lineVert = /* glsl */`
attribute vec3 iA, iB; attribute vec4 iOff; attribute vec4 iN1; attribute vec3 iN2; attribute vec4 iStyle;
uniform vec2 uRes; uniform float uK, uTime, uWidth;
varying float vD, vW, vHalf, vPer, vGap, vAlpha;
void main() {
  gl_Position = vec4(2., 2., 2., 1.);
  vD = vW = vHalf = vPer = vGap = vAlpha = 0.;
  vec4 a = modelViewMatrix * vec4(iA, 1.), b = modelViewMatrix * vec4(iB, 1.);
  float s = length(modelMatrix[0].xyz);
  a.xy += iOff.xy * s; b.xy += iOff.zw * s;
  if (iN1.w > .5) {
    vec3 eye = -(a.xyz + b.xyz) * .5;
    if (dot(normalMatrix * iN1.xyz, eye) * dot(normalMatrix * iN2, eye) > 0.) return;
  }
  const float NEAR = -.5;
  if (a.z > NEAR && b.z > NEAR) return;
  if (a.z > NEAR) a = mix(b, a, (NEAR - b.z) / (a.z - b.z));
  if (b.z > NEAR) b = mix(a, b, (NEAR - a.z) / (b.z - a.z));
  a.xyz *= .9985; b.xyz *= .9985; // same pixel, slightly nearer, so lines win against their own faces
  vec4 pa = projectionMatrix * a, pb = projectionMatrix * b;
  vec2 sa = pa.xy / pa.w * uRes * .5, sb = pb.xy / pb.w * uRes * .5;
  vec2 d = sb - sa; float len = length(d);
  vec2 dir = len > .001 ? d / len : vec2(1., 0.);
  float width = max(iStyle.x * uWidth * uK, 1.), halfw = width * .5 + 1.;
  float cap = len < 3. * uK ? width * .5 : 0.;
  vec2 p = mix(sa - dir * cap, sb + dir * cap, position.x) + vec2(-dir.y, dir.x) * position.y * halfw;
  gl_Position = vec4(p / (uRes * .5), mix(pa.z / pa.w, pb.z / pb.w, position.x), 1.);
  vD = position.x * len; vW = position.y * halfw; vHalf = width * .5;
  float c = abs(dir.x), sn = abs(dir.y);
  // One dash per character cell: about 10.5px across, 21px down.
  vPer = iStyle.y > .5 ? min(10.5 / max(c, .01), 21. / max(sn, .01)) * uK : 0.;
  vGap = mix(3.1, 2.6, smoothstep(.5, 1., sn)) * uK;
  vAlpha = iStyle.z * (iStyle.w > 0. ? .55 + .45 * sin(uTime * (1. + fract(iStyle.w * 7.)) + iStyle.w * 40.) : 1.);
}`;
const lineFrag = /* glsl */`
uniform vec3 uColor; uniform float uOpacity;
varying float vD, vW, vHalf, vPer, vGap, vAlpha;
void main() {
  float a = clamp(vHalf + .5 - abs(vW), 0., 1.);
  if (vPer > 0.) { float d = mod(vD, vPer); a *= clamp(min(d + .5, vPer - vGap - d + .5), 0., 1.); }
  a *= vAlpha * uOpacity;
  if (a < .02) discard;
  gl_FragColor = vec4(uColor, a);
}`;
const faceVert = /* glsl */`
attribute vec2 off;
void main() {
  vec4 p = modelViewMatrix * vec4(position, 1.);
  p.xy += off * length(modelMatrix[0].xyz);
  gl_Position = projectionMatrix * p;
}`;

export const lineMaterial = (color = [.875, .862, .835]) => new THREE.ShaderMaterial({
  vertexShader: lineVert, fragmentShader: lineFrag, transparent: true, depthWrite: false, side: THREE.DoubleSide,
  uniforms: { ...uniforms, uColor: { value: new THREE.Vector3(...color) }, uOpacity: { value: 1 } },
});
const faceMaterial = new THREE.ShaderMaterial({
  vertexShader: faceVert, side: THREE.DoubleSide, polygonOffset: true, polygonOffsetFactor: 1, polygonOffsetUnits: 2,
  uniforms: { uBg }, fragmentShader: `uniform vec3 uBg; void main(){gl_FragColor=vec4(uBg,1.);}`,
});
export const sharedLine = lineMaterial();
export const accentLine = lineMaterial([.83, .37, .325]);
const quad = new THREE.BufferAttribute(new Float32Array([0, -1, 0, 1, -1, 0, 1, 1, 0, 0, 1, 0]), 3);

const sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
const Z4 = [0, 0, 0, 0];
export const SOLID = { dash: 0 };

export class Batch {
  constructor() { this.L = []; this.F = []; }
  line(a, b, o = {}) {
    const n = o.sil;
    this.L.push([a, b, o.off || Z4, n ? [...n[0], 1] : Z4, n ? n[1] : [0, 0, 0], [o.w ?? 1, o.dash ?? 1, o.alpha ?? 1, o.tw ?? 0]]);
    return this;
  }
  path(pts, o) { for (let i = 1; i < pts.length; i++) this.line(pts[i - 1], pts[i], o); return this; }
  // Strokes drawn in the camera plane around an anchor: pts are [x, y] offsets in world units.
  stroke(anchor, pts, o = {}) {
    for (let i = 1; i < pts.length; i++) this.line(anchor, anchor, { dash: 0, ...o, off: [...pts[i - 1], ...pts[i]] });
    return this;
  }
  tri(a, b, c, oa, ob, oc) { this.F.push([a, oa], [b, ob], [c, oc]); return this; }
  quad(a, b, c, d) { return this.tri(a, b, c).tri(a, c, d); }
  poly(pts) { for (let i = 2; i < pts.length; i++) this.tri(pts[0], pts[i - 1], pts[i]); return this; }

  // Box from corner p along edge vectors du, dv and height h. edges: 'all' or 'sil' (outline only).
  box(p, du, dv, h, { edges = 'all', dash = 1, faces = true } = {}) {
    const P = (i, j, k) => [p[0] + du[0] * i + dv[0] * j, p[1] + h * k, p[2] + du[2] * i + dv[2] * j];
    const nu = [du[0], 0, du[2]], nv = [dv[0], 0, dv[2]], m = v => v.map(x => -x), up = [0, 1, 0], dn = [0, -1, 0];
    const E = (a, b, n1, n2) => this.line(a, b, { dash, sil: edges === 'sil' ? [n1, n2] : null });
    for (const [k, nk] of [[0, dn], [1, up]]) {
      E(P(0, 0, k), P(1, 0, k), nk, m(nv)); E(P(0, 1, k), P(1, 1, k), nk, nv);
      E(P(0, 0, k), P(0, 1, k), nk, m(nu)); E(P(1, 0, k), P(1, 1, k), nk, nu);
    }
    for (const [i, j] of [[0, 0], [1, 0], [1, 1], [0, 1]]) E(P(i, j, 0), P(i, j, 1), i ? nu : m(nu), j ? nv : m(nv));
    if (faces) {
      this.quad(P(0, 0, 1), P(1, 0, 1), P(1, 1, 1), P(0, 1, 1));
      for (const [a, b] of [[[0, 0], [1, 0]], [[1, 0], [1, 1]], [[1, 1], [0, 1]], [[0, 1], [0, 0]]])
        this.quad(P(...a, 0), P(...b, 0), P(...b, 1), P(...a, 1));
    }
    return this;
  }
  // Prism over a ground ring [[x, z]...]; each option is 'all', 'sil' or 0.
  prism(ring, y0, y1, { top = 'all', bottom = 'all', vert = 'all', mids = [], ring1 = ring, dash = 1, cap = true } = {}) {
    const n = ring.length, up = [0, 1, 0], dn = [0, -1, 0];
    const cx = ring.reduce((s, p) => s + p[0], 0) / n, cz = ring.reduce((s, p) => s + p[1], 0) / n;
    const N = ring.map((p, i) => {
      const q = ring[(i + 1) % n]; let v = [q[1] - p[1], 0, p[0] - q[0]];
      const mx = (p[0] + q[0]) / 2 - cx, mz = (p[1] + q[1]) / 2 - cz;
      return v[0] * mx + v[2] * mz < 0 ? v.map(x => -x) : v;
    });
    const A = i => [ring[i % n][0], y0, ring[i % n][1]], B = i => [ring1[i % n][0], y1, ring1[i % n][1]];
    for (let i = 0; i < n; i++) {
      const e = (mode, a, b, n1, n2) => mode && this.line(a, b, { dash, sil: mode === 'sil' ? [n1, n2] : null });
      e(top, B(i), B(i + 1), up, N[i]); e(bottom, A(i), A(i + 1), dn, N[i]);
      e(vert, A(i), B(i), N[i], N[(i + n - 1) % n]);
      for (const y of mids) this.line([A(i)[0], y, A(i)[2]], [A(i + 1)[0], y, A(i + 1)[2]], { dash });
      this.quad(A(i), A(i + 1), B(i + 1), B(i));
    }
    if (cap) this.poly(ring1.map((_, i) => B(i)));
    return this;
  }
  lathe(c, prof, n, phase, { ribs = 'all', dash = 1 } = {}) {
    const ring = r => Array.from({ length: n }, (_, i) => { const a = phase + i / n * Math.PI * 2; return [c[0] + Math.sin(a) * r, c[2] + Math.cos(a) * r]; });
    for (let i = 1; i < prof.length; i++)
      this.prism(ring(prof[i - 1][0]), c[1] + prof[i - 1][1], c[1] + prof[i][1], { ring1: ring(prof[i][0]), top: 0, bottom: 0, vert: ribs, dash, cap: false });
    return this;
  }
  // Outline that always turns to face the camera: left and right profiles are [dx, y] lists, top to bottom.
  hang(c, left, right, { fill = true, skipFirst = false } = {}) {
    for (const side of [left, right]) {
      for (let i = 1; i < side.length; i++) {
        const [x0, y0] = side[i - 1], [x1, y1] = side[i], a = [c[0], y0, c[2]], b = [c[0], y1, c[2]];
        if (!(skipFirst && i === 1)) this.line(a, b, { off: [x0, 0, x1, 0] });
        if (fill) this.tri(a, b, b, [0, 0], [0, 0], [x1, 0]).tri(a, b, a, [0, 0], [x1, 0], [x0, 0]);
      }
    }
    const l = left.at(-1), r = right.at(-1);
    this.line([c[0], l[1], c[2]], [c[0], r[1], c[2]], { off: [l[0], 0, r[0], 0] });
    return this;
  }
  build({ material = sharedLine, faces = true } = {}) {
    const group = new THREE.Group(), n = this.L.length;
    if (faces && this.F.length) {
      const g = new THREE.BufferGeometry();
      g.setAttribute('position', new THREE.Float32BufferAttribute(this.F.flatMap(f => f[0]), 3));
      g.setAttribute('off', new THREE.Float32BufferAttribute(this.F.flatMap(f => f[1] || [0, 0]), 2));
      const m = new THREE.Mesh(g, faceMaterial); m.frustumCulled = false; group.add(m);
    }
    if (n) {
      const g = new THREE.InstancedBufferGeometry();
      g.setAttribute('position', quad); g.setIndex([0, 1, 2, 0, 2, 3]); g.instanceCount = n;
      ['iA', 'iB', 'iOff', 'iN1', 'iN2', 'iStyle'].forEach((name, k) => {
        const size = [3, 3, 4, 4, 3, 4][k];
        g.setAttribute(name, new THREE.InstancedBufferAttribute(new Float32Array(this.L.flatMap(l => l[k])), size));
      });
      const m = new THREE.Mesh(g, material); m.frustumCulled = false; m.renderOrder = 2; group.add(m);
      group.userData.lines = m;
    }
    return group;
  }
}
export const vsub = sub;

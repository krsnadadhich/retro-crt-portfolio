import * as THREE from 'three';
import { Batch, uBg } from './lines.js';

// Kenny's logo is a 16x15 pixel sprite. The bell rows are revolved into a dome of cells and the
// tentacles get depth, so the front view is the logo and every other angle is real 3D.
const HALF = [3, 5, 6, 7, 7, 7, 7, 7, 7, 6];
const RAMP = '.:-~=+*xo#%&8@$W';
export const CELL = .205;

function cells() {
  const out = [], inside = (x, r, z) => r >= 0 && r < HALF.length && x * x + z * z <= HALF[r] * HALF[r];
  for (let r = 0; r < HALF.length; r++) for (let x = -6.5; x <= 6.5; x++) {
    let front = -99;
    for (let z = -6.5; z <= 6.5; z++) if (inside(x, r, z)) front = Math.max(front, z);
    for (let z = -6.5; z <= 6.5; z++) {
      if (!inside(x, r, z)) continue;
      if ([[1, 0, 0], [-1, 0, 0], [0, 1, 0], [0, -1, 0], [0, 0, 1], [0, 0, -1]].every(([a, b, c]) => inside(x + a, r + b, z + c))) continue;
      out.push({ p: [x, 14.5 - r, z], n: new THREE.Vector3(x / 7, r > 8 ? -.5 : (5.5 - r) / 6, z / 7).normalize(), leg: 0, ph: 0, col: x + 7.5, row: r, front: z === front && z > 0 });
    }
  }
  const leg = (rows, zs, ph) => rows.forEach((cols, i) => cols.forEach(c => [-.5, .5].forEach(d => {
    for (const m of [0, 1]) {
      const x = (m ? 15 - c : c) - 7.5, z = zs[i] + d;
      out.push({ p: [x, 4.5 - i, z], n: new THREE.Vector3(x / 9, .25, z / 7 + d * .8).normalize(), leg: (i + .35) / 4.35, ph: ph + m * 1.3, col: -1, row: -1 });
    }
  })));
  const inner = [[5, 6], [5, 6], [4, 5], [4], [4, 5]];
  leg([[1, 2, 3], [0, 1], [0], [0], [1]], [0, 0, 0, 0, 0], 0);
  leg(inner, [3.5, 4, 5, 5.5, 5], 2.1); leg(inner, [-3.5, -4, -5, -5.5, -5], 4.2);
  return out;
}

function atlas() {
  const S = 64, c = document.createElement('canvas'); c.width = S * 16; c.height = S;
  const g = c.getContext('2d'), tex = new THREE.CanvasTexture(c);
  tex.generateMipmaps = true; tex.minFilter = THREE.LinearMipmapLinearFilter; tex.anisotropy = 4;
  const draw = () => {
    g.fillStyle = '#000'; g.fillRect(0, 0, c.width, S); g.fillStyle = '#fff';
    g.font = `700 ${S * 1.02}px "JetBrains Mono", monospace`; g.textAlign = 'center'; g.textBaseline = 'middle';
    [...RAMP].forEach((ch, i) => { g.save(); g.beginPath(); g.rect(i * S, 0, S, S); g.clip(); g.fillText(ch, (i + .5) * S, S * .53); g.restore(); });
    tex.needsUpdate = true;
  };
  draw(); document.fonts?.load('700 60px "JetBrains Mono"').then(draw, () => {});
  return tex;
}

export function createKenny() {
  const list = cells(), n = list.length, geo = new THREE.InstancedBufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute([-.5, -.5, 0, .5, -.5, 0, .5, .5, 0, -.5, .5, 0], 3)); geo.setIndex([0, 1, 2, 0, 2, 3]); geo.instanceCount = n;
  const attr = (name, size, f) => geo.setAttribute(name, new THREE.InstancedBufferAttribute(new Float32Array(list.flatMap(f)), size));
  attr('iPos', 3, c => c.p); attr('iN', 3, c => c.n.toArray());
  attr('iInfo', 3, (c, i) => [c.leg, c.ph, (Math.sin(i * 127.1) * 43758.5453) % 1]); attr('iEye', 1, () => [0]);
  const U = { uMap: { value: atlas() }, uBg, uT: { value: 0 }, uSwim: { value: 0 }, uTint: { value: 0 }, uCell: { value: CELL }, uClock: { value: 0 } };
  const mat = new THREE.ShaderMaterial({
    uniforms: U, side: THREE.DoubleSide,
    vertexShader: /* glsl */`
attribute vec3 iPos, iN, iInfo; attribute float iEye;
uniform float uT, uSwim, uCell; varying vec2 vUv; varying float vL, vH, vEye;
void main() {
  vec3 p = iPos; float k = iInfo.x, pulse = sin(uT * 2.2);
  if (k > 0.) {
    float a = uT * 2.2 - k * 3.4 + iInfo.y;
    p.x += sin(a) * k * (.75 + uSwim * .5); p.z += cos(a * .9) * k * .8 - uSwim * k * k * 4.5; p.y += pulse * .22 + uSwim * k * 1.1;
  } else { p.xz *= 1. + pulse * .035; p.y = 5. + (p.y - 5.) * (1. - pulse * .035); }
  vec4 mv = modelViewMatrix * vec4(p * uCell, 1.);
  float s = length(modelMatrix[1].xyz);
  mv.xy += position.xy * uCell * s * 1.07;
  gl_Position = projectionMatrix * mv;
  vec3 nn = normalize(normalMatrix * iN);
  vL = clamp(.56 + .52 * dot(nn, normalize(vec3(-.35, .5, .9))), 0., 1.) * (1. - k * .12);
  vUv = position.xy + .5; vH = abs(iInfo.z); vEye = iEye;
}`,
    fragmentShader: /* glsl */`
uniform sampler2D uMap; uniform vec3 uBg; uniform float uTint, uClock; varying vec2 vUv; varying float vL, vH, vEye;
void main() {
  vec3 ink = mix(vec3(.957, .945, .918), vec3(.769, .341, .298), uTint);
  if (vEye > .5) { gl_FragColor = vec4(uBg, 1.); return; }
  float flick = fract(vH * 13.7 + floor(uClock * .9 + vH * 9.) * .37);
  float i = clamp(floor(vL * 12.5 + flick * 3.4), 0., 15.);
  float g = texture2D(uMap, vec2((i + clamp(vUv.x, .02, .98)) / 16., vUv.y)).r;
  vec3 back = mix(uBg, ink, .1 + vL * vL * .4);
  gl_FragColor = vec4(mix(back, ink * (.74 + .26 * vL), g), 1.);
}` });
  const mesh = new THREE.Mesh(geo, mat); mesh.frustumCulled = false;
  const root = new THREE.Group(), body = new THREE.Group(); body.add(mesh); root.add(body);
  const sb = new Batch(), N = 28; for (let i = 0; i < N; i += 2) { const p = a => [Math.sin(a) * 1.35, .02, Math.cos(a) * 1.35]; sb.line(p(i / N * 6.283), p((i + 1) / N * 6.283), { alpha: .55, dash: 0 }); }
  const shadow = sb.build(); root.add(shadow);

  let key = '';
  const eyes = (dx, lid) => {
    const k = dx + '|' + lid; if (k === key) return; key = k;
    const rows = lid === 1 ? [6] : lid === 2 ? [] : lid === -1 ? [4, 5, 6] : [5, 6], a = geo.attributes.iEye;
    list.forEach((c, i) => { a.array[i] = c.front && rows.includes(c.row) && [4, 5, 10, 11].includes(c.col - dx) ? 1 : 0; });
    a.needsUpdate = true;
  };
  eyes(0, 0);
  const held = new THREE.Group(); held.position.set(1.75, 1.1, .5); body.add(held);
  let last = 0;
  const api = {
    root, body, held, mesh, size: 3.1, asleep: false, moving: false, hiding: false, wide: false, sit: false, dir: new THREE.Vector3(0, 0, 1), jump: 0, squash: 0, tint: 0,
    mood: '', yaw: 0, look: 0, nextLook: 2, nextBlink: 2,
    tick(t, camera, still) {
      const dt = Math.min(.1, Math.max(0, t - last)); last = t;
      U.uT.value = still ? 0 : t * (api.asleep ? .45 : 1); U.uClock.value = still ? 0 : t; U.uSwim.value += ((api.moving ? 1 : 0) - U.uSwim.value) * Math.min(1, dt * 5);
      api.tint = Math.max(0, api.tint - dt * .55); U.uTint.value = Math.min(1, api.tint * 1.6);
      const want = api.moving ? Math.atan2(api.dir.x, api.dir.z) : Math.atan2(camera.position.x - root.position.x, camera.position.z - root.position.z);
      api.yaw += Math.atan2(Math.sin(want - api.yaw), Math.cos(want - api.yaw)) * (still ? 1 : Math.min(1, dt * 5));
      body.rotation.y = api.yaw; body.rotation.x = U.uSwim.value * .2;
      const low = api.asleep || api.sit ? .06 : .42; body.position.y = low + (still ? 0 : Math.sin(t * (api.asleep ? .8 : 1.5)) * (api.asleep ? .04 : .13)) + api.jump;
      const s = api.squash + (api.asleep ? .5 : api.hiding ? .7 : 0); body.scale.set(1 + s * .16, 1 - s * .26, 1 + s * .16);
      shadow.scale.setScalar(Math.max(.5, 1 - (body.position.y - .42) * .28));
      if (t > api.nextLook) { api.look = api.moving ? 0 : [0, 0, 0, -1, 1][Math.floor(Math.random() * 5)]; api.nextLook = t + 1.5 + Math.random() * 3; }
      if (t > api.nextBlink + .13) api.nextBlink = t + 2 + Math.random() * 4;
      eyes(still || api.asleep ? 0 : api.look, api.asleep ? 2 : !still && t > api.nextBlink ? 2 : api.wide ? -1 : api.mood === 'unimpressed' || api.mood === 'sleepy' ? 1 : 0);
    },
    dispose() { geo.dispose(); mat.dispose(); U.uMap.value.dispose(); },
  };
  return api;
}

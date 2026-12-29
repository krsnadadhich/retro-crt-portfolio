import * as THREE from 'three';
import { Batch, SOLID, accentLine } from './lines.js';
import { EDGE, U, V, TARGET, ground, atZ, onWall, add, boxAt, ray, CAM_POS } from './layout.js';

const mul = (v, k) => [v[0] * k, v[1] * k, v[2] * k];
const pairs = s => s.trim().split(/\s+/).map(p => p.split(',').map(Number));
const rnd = (seed => () => (seed = (seed * 16807) % 2147483647) / 2147483647)(4242);
const nU = mul(U, -1), nV = mul(V, -1);
const ringPx = (cx, cy, rx, n, phase) => {
  const c = ground(cx, cy), r = ground(cx + rx, cy)[0] - c[0];
  return { c, r, ring: Array.from({ length: n }, (_, i) => { const a = phase + i / n * Math.PI * 2; return [c[0] + Math.sin(a) * r, c[2] + Math.cos(a) * r]; }) };
};
const pxH = (c, px) => px * -c[2] / 1647 / Math.cos(.19) ;

function slab(b) {
  const T = .2, n = EDGE.length, tris = THREE.ShapeUtils.triangulateShape(EDGE.map(p => new THREE.Vector2(...p)), []);
  const P = (i, y) => [EDGE[i % n][0], y, EDGE[i % n][1]];
  for (const t of tris) { b.tri(...t.map(i => P(i, 0))); b.tri(...t.map(i => P(i, -T))); }
  for (let i = 0; i < n; i++) {
    b.line(P(i, 0), P(i + 1, 0));
    b.line(P(i, -T), P(i + 1, -T));
    b.quad(P(i, 0), P(i + 1, 0), P(i + 1, -T), P(i, -T));
    b.quad(P(i, -T), P(i + 1, -T), P(i + 1, -.85), P(i, -.85));
  }
}

function rocks(b) {
  const L = ground(38, 401), F1 = ground(706, 597), F2 = ground(848, 597), N1 = ground(1151, 487), N2 = ground(1128, 476), R = ground(1364, 389);
  const wall = (a, c, lists) => lists.forEach(s => b.path(pairs(s).map(p => onWall(...p, a, c))));
  wall(L, F1, ['38,407 38,440 42,442 70,452 88,457', '68,417 68,450', '160,437 160,503', '222,508 243,514 270,522 298,528', '243,514 243,542',
    '320,485 320,540', '500,536 500,586', '518,596 545,604 572,611', '129,498 129,521']);
  b.path(pairs('706,603 706,685').map(p => atZ(...p, F1[2])));
  b.path(pairs('848,604 848,665').map(p => atZ(...p, F2[2])));
  wall(F2, N1, ['962,573 962,625 938,632 914,642', '1018,609 1043,603 1073,597 1101,581 1101,557 1113,552', '1073,592 1073,607', '1151,492 1151,558']);
  wall(N2, R, ['1265,430 1265,475', '1285,469 1310,462 1338,453 1338,440 1347,437 1363,433 1363,394', '1213,541 1226,540 1227,527', '1235,520 1235,504']);
  const lump = (a, c, axis, left, right) => {
    const o = onWall(axis, 520, a, c), q = p => { const w = atZ(...p, o[2]); return [w[0] - o[0], w[1]]; };
    b.hang([o[0], 0, o[2]], pairs(left).map(q), pairs(right).map(q));
  };
  lump(L, F1, 125, '88,457 88,497 98,497 98,522 105,526 110,540 120,542', '160,503 150,505 148,521 137,523 133,541 129,542');
  lump(L, F1, 389, '298,528 298,547 310,549 310,558 318,568 334,571 336,608 352,610 352,638 361,641 361,653 368,655 374,671 383,674',
    '500,584 478,585 459,586 458,608 451,611 450,624 437,626 436,638 424,640 422,652 412,653 409,671 398,674');
  lump(L, F1, 600, '572,611 572,625 580,631 580,643 589,645 589,658 594,664', '613,637 613,650 611,660 606,664');
  lump(F2, N1, 974, '938,634 938,668 947,673 947,690 961,692 961,708 968,713', '1012,612 1012,645 1011,680 1000,691 987,693 987,708 981,713');
  lump(F2, N1, 1055, '1044,602 1044,624 1049,626', '1066,598 1066,614 1061,626');
  lump(N2, R, 1317, '1308,464 1308,479 1311,482', '1326,458 1326,476 1322,482');

  const back = (a, c, seed, lumps) => {
    const at = (t, y, k = 0) => [a[0] + (c[0] - a[0]) * t, y, a[2] + (c[2] - a[2]) * t + k];
    for (let t = .05; t < .9; t += .17) {
      const y = -1.2 - .4 * Math.sin(t * 9 + seed);
      b.path([at(t, y), at(t + .05, y - .1), at(t + .05, y - .5), at(t + .1, y - .6)]);
      b.line(at(t + .13, -.2), at(t + .13, -1.6));
    }
    for (const t of lumps) {
      const h = 2 + 2.2 * Math.abs(Math.sin(t * 7 + seed)), w = .8 + h * .3, o = at(t, 0);
      const prof = s => [[1, .9], [1, 1.5], [.72, 1.6], [.68, 2.3], [.42, 2.4], [.36, 3.1], [.14, 3.3]].map(([x, y]) => [x * w * s, -y * h / 2]);
      b.hang(o, prof(-1), prof(1));
    }
  };
  const B = ground(783, 306); back(L, B, 1, [.42, .74]); back(B, R, 4, [.2, .55]);
}

function tree(b) {
  const c = [353, 374], k = boxAt(c, 295, 440, 366), g = k.p;
  b.box(g, mul(nU, k.u), mul(nV, k.v), k.h * 1.15);
  const base = ground(367, 353), z = base[2], X = (px, py) => atZ(px, py, z), y = py => X(367, py)[1], r = px => px * -z / 1647;
  b.lathe([base[0], 0, z], [[r(38), y(352)], [r(27), y(341)], [r(18), y(326)], [r(15.7), y(316)], [r(15.7), y(272)], [r(18), y(264)], [r(29), y(254)]], 8, Math.PI / 8 + Math.atan2(-base[0], -z));
  const q = p => { const w = X(...p); return [w[0] - base[0], w[1]]; };
  const left = pairs('356,122 338,124 338,128 323,135 319,149 308,155 305,168 296,175 288,178 285,189 264,192 251,208 251,222 257,227 263,227 263,241 277,242 278,253 292,254 294,259 336,256').map(q), right = pairs('356,122 374,122 374,128 387,135 392,149 403,153 428,154 432,156 437,168 443,175 445,188 453,192 470,197 471,208 483,209 483,232 470,233 469,240 451,240 445,243 443,252 438,255 400,256').map(q);
  b.hang([base[0], 0, z], left, right);
  const span = (side, h) => { let w = 0; for (let i = 1; i < side.length; i++) if ((side[i - 1][1] - h) * (side[i][1] - h) <= 0) w = Math.max(w, Math.min(Math.abs(side[i - 1][0]), Math.abs(side[i][0]))); return w; };
  const hat = (p, s, al = 1) => b.stroke(p, [[-.075 * s, -.1 * s], [0, .1 * s], [.075 * s, -.1 * s]], { alpha: al, w: .9 });
  const front = pairs(`331,137 341,140 352,141 381,137 318,158 330,160 371,158 391,157 412,160 423,160 297,177 308,178 342,178 352,181 371,184
    391,183 401,177 412,178 422,177 264,199 276,202 287,207 297,207 422,207 434,207 462,200 276,219 309,219 342,220 352,220 370,220 381,219 391,219 402,219 424,241`);
  const R = py => Math.max(r(12), Math.min(span(left, y(py)), span(right, y(py))) - r(6));
  front.forEach(([px, py], i) => {
    const rad = R(py), dx = (px - 367) * -z / 1647, dz = Math.sqrt(Math.max(.05, rad * rad - dx * dx)) * .8;
    hat(atZ(px, py, z + dz), i % 4 === 1 ? 1 : 1.45, i % 5 === 3 ? .6 : 1);
  });
  for (let i = 0; i < 70; i++) {
    const py = 135 + Math.floor(rnd() * 6) * 21, a = Math.PI * (.62 + rnd() * .76), rad = R(py) * .97;
    hat([base[0] + Math.sin(a) * rad, y(py), z + Math.cos(a) * rad], rnd() < .3 ? 1 : 1.45, .6 + rnd() * .4);
  }
  for (const [px, py] of pairs('331,145 342,145 353,186 321,186 330,187 312,207 330,207 341,207 402,207 361,226 412,226 444,218 462,219 462,228 352,248 362,248'))
    b.stroke([X(px, py)[0], y(py), z + R(py) * .8], [[0, 0], [.09, 0]], { alpha: .75 });
}

function blocks(b) {
  for (const [c, xl, xr, top] of [[[250, 367], 243, 262, 350], [[268, 364], 257, 288, 339], [[300, 361], 283, 320, 327]]) {
    const k = boxAt(c, xl, xr, top); b.box(k.p, mul(nU, k.u), mul(nV, k.v), k.h, { edges: 'sil' });
  }
  const k = boxAt([493, 349], 477, 529, 328); b.box(k.p, mul(nU, k.u), mul(nV, k.v), k.h);
}

function platform(b) {
  const { c, ring } = ringPx(691, 372, 90 / Math.cos(Math.PI / 8), 8, Math.PI / 8), h = pxH(c, 14);
  b.prism(ring, 0, h, { top: 'sil', bottom: 'sil', vert: 'sil', mids: [h * .45] });
  const inner = ringPx(691, 372, 48, 14, 0).ring;
  b.path([...inner, inner[0]].map(p => [p[0], h + .005, p[1]]));
  return { c, h };
}
function crystal({ c }) {
  const b = new Batch(), z = c[2], y = py => atZ(692, py, z)[1], r = 11.8 * -z / 1647, mid = y(314);
  const ring = [0, 1, 2, 3].map(i => [Math.sin(i * Math.PI / 2) * r, Math.cos(i * Math.PI / 2) * r]);
  const y1 = y(298) - mid, y0 = y(331) - mid, top = [0, y(276) - mid, 0], bot = [0, y(350) - mid, 0];
  b.prism(ring, y0, y1, { dash: 0, cap: false });
  ring.forEach((p, i) => {
    const q = ring[(i + 1) % 4];
    b.line([p[0], y1, p[1]], top, SOLID).line([p[0], y0, p[1]], bot, SOLID);
    b.tri([p[0], y1, p[1]], [q[0], y1, q[1]], top).tri([p[0], y0, p[1]], [q[0], y0, q[1]], bot);
  });
  const g = b.build(); g.position.set(atZ(692, 314, z)[0], mid, z); g.userData.y = mid;
  const s = new Batch();
  for (const [x, a, d, o] of [[665, 289, 298, 14], [725, 264, 291, 20], [692, 266, 271, 0], [715, 327, 332, 6], [665, 329, 331, 9]]) {
    const w = 1647 / -z; s.line([atZ(x, a, z)[0], atZ(x, a, z)[1], z + o / w], [atZ(x, d, z)[0], atZ(x, d, z)[1], z + o / w], { alpha: .85 });
  }
  return [g, s.build()];
}

function nest(b) {
  const k = boxAt([1034, 351], 912, 1068, 312), C = k.p, h = k.h;
  b.box(C, mul(nU, k.u), mul(nV, k.v), h);
  const s = boxAt([936, 348], 877, 943, 338), back = reachPlane(s.p, C);
  for (let i = 0; i < 4; i++) b.box(add(s.p, nV, back), mul(nU, s.u), mul(V, back * (4 - i) / 4), h * (i + 1) / 5);
  // Kenny's nest: four posts, a pitched roof, somewhere soft underneath. The front stays open.
  const eu = mul(nU, k.u), ev = mul(nV, k.v), Q = (u, v, y) => { const q = add(add(C, eu, u), ev, v); return [q[0], h + y, q[2]]; };
  const u0 = .3, u1 = .97, v0 = .06, v1 = .94, eave = 3.2, top = 4.5, t = .13;
  for (const u of [u0, u1]) for (const v of [v0, v1]) { const q = Q(u, v, 0); b.box([q[0] - t / 2, h, q[2] - t / 2], [t, 0, 0], [0, 0, t], eave, { edges: 'sil' }); }
  const A0 = Q(u0 - .06, v0 - .14, eave - .15), A1 = Q(u1 + .06, v0 - .14, eave - .15), B0 = Q(u0 - .06, v1 + .14, eave - .15), B1 = Q(u1 + .06, v1 + .14, eave - .15), R0 = Q(u0 - .06, .5, top), R1 = Q(u1 + .06, .5, top);
  b.quad(A0, A1, R1, R0).quad(B0, B1, R1, R0).path([A0, A1, R1, R0, A0]).path([R0, B0, B1, R1]);
  const mix = (p, q, f) => p.map((x, i) => x + (q[i] - x) * f);
  for (const f of [.36, .68]) { b.line(mix(A0, R0, f), mix(A1, R1, f), { alpha: .7 }); b.line(mix(B0, R0, f), mix(B1, R1, f), { alpha: .7 }); }
  const bed = Q(.38, .24, 0); b.box(bed, mul(eu, .5), mul(ev, .52), .42); b.box([bed[0], bed[1] + .42, bed[2]], mul(eu, .12), mul(ev, .52), .2);
  for (const f of [.3, .5, .7]) { const m = add(bed, eu, f * .7); b.line([m[0], bed[1] + .425, m[2]], add([m[0], bed[1] + .425, m[2]], ev, .52), { alpha: .6 }); }
}

function pond(b) {
  const c = ground(620, 508), ring = (r, wob) => Array.from({ length: 19 }, (_, i) => { const a = (i % 18) / 18 * Math.PI * 2, k = r * (1 + Math.sin(a * 3 + 1) * wob + Math.sin(a * 2) * wob); return [c[0] + Math.sin(a) * k * 1.25, .015, c[2] + Math.cos(a) * k]; });
  const rim = ring(1.75, .07); b.path(rim); b.path(rim.map(q => [q[0], .1, q[2]]), { alpha: .5 });
  const g = new Batch(); for (const r of [1.15, .55]) { const w = ring(r, .05); for (let i = 1; i < w.length; i++) if (i % 4) g.line(w[i - 1], w[i], { ...SOLID, alpha: .7 }); }
  for (const [x, z, n] of [[-1.9, -.7, 3], [1.8, -.9, 4], [-1.6, 1, 2]]) for (let i = 0; i < n; i++) b.stroke([c[0] + x + i * .13, 0, c[2] + z], [[0, 0], [(i - 1) * .07, .55 + (i % 2) * .25]], { w: .9 });
  const ripples = g.build(); ripples.userData.c = c; return ripples;
}

function garden(b) {
  const c = ground(262, 424), du = mul(U, 2.3), dv = mul(nV, 1.5), o = add(add(c, du, -.5), dv, -.5);
  b.box([o[0], 0, o[2]], du, dv, .2);
  for (let i = 0; i < 4; i++) for (let j = 0; j < 3; j++) {
    const q = add(add(o, du, .14 + i * .24), dv, .2 + j * .3), tall = .22 + ((i * 7 + j * 3) % 4) * .07;
    b.stroke([q[0], .2, q[2]], [[0, 0], [0, tall]], { w: .9 }); b.stroke([q[0], .2, q[2]], [[-.13, tall + .1], [0, tall - .04], [.13, tall + .1]], { w: .9 });
  }
}

function telescope(b) {
  const c = ground(850, 425), hub = [c[0], 1.25, c[2]];
  for (const a of [.4, 2.5, 4.6]) b.line(hub, [c[0] + Math.sin(a) * .62, 0, c[2] + Math.cos(a) * .62], SOLID);
  const d = new THREE.Vector3(.55, .62, -.56).normalize(), e = new THREE.Vector3(0, 1, 0).cross(d).normalize(), f = d.clone().cross(e);
  const ring = (k, r) => Array.from({ length: 8 }, (_, i) => { const a = i / 8 * Math.PI * 2, q = new THREE.Vector3(...hub).addScaledVector(d, k).addScaledVector(e, Math.cos(a) * r).addScaledVector(f, Math.sin(a) * r); return q.toArray(); });
  const seg = (k0, k1, r0, r1) => { const p = ring(k0, r0), q = ring(k1, r1); for (let i = 0; i < 8; i++) { const j = (i + 1) % 8; b.quad(p[i], p[j], q[j], q[i]); b.line(p[i], p[j], SOLID).line(q[i], q[j], SOLID); if (i % 2) b.line(p[i], q[i]); } };
  seg(-.75, .15, .12, .15); seg(.15, 1.15, .21, .24);
}

function bell(b) {
  const c = ground(1095, 445), t = .14; b.box([c[0] - .9, 0, c[2] - t / 2], [t, 0, 0], [0, 0, t], 2.7, { edges: 'sil' });
  b.box([c[0] - .9, 2.56, c[2] - t / 2], [1.25, 0, 0], [0, 0, t], t, { edges: 'sil' }); b.line([c[0] - .76, 2.1, c[2]], [c[0] - .35, 2.56, c[2]], SOLID);
  const g = new Batch(); g.line([0, 0, 0], [0, -.25, 0], SOLID); g.lathe([0, 0, 0], [[.1, -.25], [.24, -.36], [.29, -.7], [.42, -.92]], 8, 0, { dash: 0 }); for (let i = 0; i < 8; i++) { const q = a => [Math.sin(a) * .42, -.92, Math.cos(a) * .42]; g.line(q(i / 8 * 6.2832), q((i + 1) / 8 * 6.2832), SOLID); } g.stroke([0, -1.02, 0], [[-.07, 0], [.07, 0]], { w: 2 });
  const m = g.build(); m.position.set(c[0] + .15, 2.56, c[2]); return m;
}
function reachPlane(p, C) { return Math.max(.3, (C[0] - p[0]) * -V[0] + (C[2] - p[2]) * -V[2]); }

function brazier(b, px, y0, s) {
  const c = ground(px, y0), z = c[2], r = v => v * s * -z / 1647, hh = v => pxH(c, v * s), C = [c[0], 0, z];
  const ring = (R, n, ph = 0) => Array.from({ length: n }, (_, i) => { const a = ph + i / n * Math.PI * 2; return [C[0] + Math.sin(a) * R, C[2] + Math.cos(a) * R]; });
  b.prism(ring(r(25), 8, Math.PI / 8), 0, hh(9), { top: 'sil', bottom: 'sil', vert: 'sil' });
  b.lathe([C[0], hh(9), C[2]], [[r(16.5), 0], [r(16.5), hh(36)]], 6, 0);
  b.prism(ring(r(10), 10), hh(45), hh(58), { ring1: ring(r(17.5), 10), top: 'sil', bottom: 'sil', vert: 'sil', dash: 0 });
  const g = new THREE.Group(); g.position.set(C[0], hh(57), z);
  const flame = new Batch(), u = r(1);
  for (let x = -6.5; x <= 6.5; x += .55) {
    const top = 6 + 13 * Math.max(0, 1 - Math.abs(x) / 3.2) + 6 * Math.max(0, 1 - Math.abs(Math.abs(x) - 5) / 2);
    flame.stroke([0, 0, 0], [[x * u, 0], [x * u, top * u]], { w: 1.1, tw: .3 + Math.abs(x) / 9 });
    flame.stroke([0, 0, 0], [[x * u, 0], [x * u, top * u * .72]], { w: 1.1 });
  }
  const smoke = new Batch(), wav = (x0, a, d, ph) => {
    const pts = []; for (let y = a; y <= d; y += 2) pts.push([(x0 + Math.sin(y * .35 + ph) * 1.6) * u, y * u]);
    for (let i = 1; i < pts.length; i++) if (i % 5) smoke.stroke([0, 0, 0], [pts[i - 1], pts[i]], { alpha: .95 });
  };
  wav(-5, 21, 40, 0); wav(5, 21, 43, 2); wav(.5, 33, 52, 1);
  const f = flame.build({ material: accentLine }), m = smoke.build(); g.add(f, m); g.userData = { flame: f, smoke: m, u };
  return g;
}

function pillar(b) {
  const low = boxAt([1185, 368], 1112, 1206, 333); b.box(low.p, mul(nU, low.u), mul(nV, low.v), low.h);
  const side = boxAt([1151, 368], 1120, 1170, 342); b.box(side.p, mul(nU, side.u), mul(nV, side.v), side.h);
  const g = ground(1151, 324, low.h), p = { u: 0, v: 0 }, H = atZ(1151, 252, g[2])[1] - low.h;
  const w = 1647 / -g[2]; p.u = 20 / w / .766; p.v = 15 / w / .643;
  b.box(g, mul(nU, p.u), mul(nV, p.v), H);
  const left = boxAt([893, 322], 815, 930, 302); b.box(left.p, mul(nU, left.u), mul(nV, left.v), left.h, { edges: 'sil' });
}

function bench(b) {
  const g = ground(403, 444), w = 1647 / -g[2], len = 2.75, d = .85, dn = mul(nV, 1), H = px => pxH(g, px);
  const P = (l, u, y) => { const q = add(add(g, dn, l), nU, u); return [q[0], H(y), q[2]]; };
  const plank = (u0, y0, u1, y1) => { b.quad(P(0, u0, y0), P(len, u0, y0), P(len, u1, y1), P(0, u1, y1)); };
  plank(0, 14, d, 14); plank(d, 14, d, 37);
  b.path([P(0, 0, 14), P(len, 0, 14)]).path([P(0, 0, 9.5), P(len, 0, 9.5)]).path([P(0, d, 14), P(len, d, 14)]);
  b.path([P(0, d, 24), P(len, d, 24)]).path([P(0, d, 36), P(len, d, 36)]);
  b.quad(P(0, 0, 9.5), P(len, 0, 9.5), P(len, 0, 14), P(0, 0, 14));
  for (const l of [0, len]) {
    b.line(P(l, 0, 14), P(l, 0, 0), SOLID).line(P(l, d, 14), P(l, d, 0)).line(P(l, d, 14), P(l, d, 36), SOLID).line(P(l, 0, 14), P(l, d, 14));
    b.stroke(P(l, 0, 0), [[-2.5 / w, 1 / w], [0, -1 / w], [2.5 / w, 1 / w]]);
  }
}

function signpost(b) {
  const g = ground(939.5, 520), z = g[2], w = 1647 / -z, X = p => atZ(...p, z);
  b.prism(ringPx(939.5, 519, 27, 9, .35).ring, 0, .22, { ring1: ringPx(939.5, 519, 15, 9, .35).ring, top: 'sil', bottom: 'sil', vert: 0 });
  const y = py => X([939.5, py])[1], t = 3 / w;
  b.box([g[0] - t / 2, 0, z - t / 2], [t, 0, 0], [0, 0, t], y(414), { dash: 1, edges: 'sil' });
  for (const oy of [0, 22]) {
    const pts = pairs('914,437 921,430 963,421 967,428 964,434 920,444').map(([px, py]) => X([px, py + oy]));
    const f = pts.map(p => [p[0], p[1], p[2] + t]), bk = pts.map(p => [p[0], p[1], p[2] + t * .5]);
    b.poly(f).path([...f, f[0]]); b.path([...bk, bk[0]]);
    b.stroke(X([939.5, 432 + oy]).map((v, i) => i === 2 ? v + t * 1.3 : v), [[-.03, 0], [0, .03], [.03, 0], [0, -.03], [-.03, 0]]);
  }
}

function stump(b) {
  const box = boxAt([510, 454], 492, 527, 433); b.box(box.p, mul(nU, box.u), mul(nV, box.v), box.h);
}
function hexstone(b) {
  const hex = ringPx(1190, 402, 26.5, 6, Math.PI / 6); b.prism(hex.ring, 0, pxH(hex.c, 22));
}
function small(b) {
  for (const s of ['862,507 867,499 881,499 887,506 884,514 866,514 862,507', '848,506 844,509 846,513 850,513']) {
    const g = ground(870, 512); b.path(pairs(s).map(p => atZ(...p, g[2])));
  }
  const tuft = (px, py, strokes, k = 1) => {
    const g = ground(px, py), w = 1647 / -g[2];
    for (const s of strokes) b.stroke(g, s.map(([x, y]) => [x * k / w, y * k / w]), { w: .9 });
  };
  const Y = [[[-5, 7], [-2, 2]], [[0, 8], [-2, 2], [-2, -2]], [[4, 1], [3, -3]]], v = [[[-3, 7], [0, 0], [3, 7]]];
  const big = [[[-10, 8], [-5, -2]], [[-4, 5], [-3, 0]], [[0, 10], [0, 2]], [[4, 3], [8, 9]], [[9, 8], [6, -2]]];
  tuft(207, 409, Y); tuft(316, 414, big, .9); tuft(838, 432, Y); tuft(1040, 471, Y, .95); tuft(634, 541, v, .9); tuft(723, 560, big, 1.15);
  tuft(1000, 503, [[[-10, 0], [-10, 1]], [[-3, 0], [1, 6]], [[6, 1], [7, -1]], [[11, 1], [12, 0]]]); tuft(1129, 434, [[[-1, 5], [1, 1]]]);
  tuft(527, 382, [[[-1, 3], [0, 0]], [[1, 0], [1, -3]]]); tuft(560, 376, [[[0, 3], [0, 0]]]); tuft(688, 456, [[[-5, 3], [-4, 0]], [[5, 2], [5, 0]]]);
  for (const [px, py] of pairs('563,412 500,485 463,484 612,446 605,455 660,455 705,456 750,476 782,434 847,404 877,378 887,378 1043,404 1048,410 900,508 720,570 740,568 888,535 905,536 929,470 986,382 580,430 760,520 430,470 540,520'))
    b.stroke(ground(px, py), [[0, 0], [.03, 0]], { alpha: .75 });
}

function islet(px, py, z, left, right, top, inner) {
  const c = atZ(px, py, z), q = p => { const w = atZ(...p, z); return [w[0] - c[0], w[1] - c[1]]; }, b = new Batch(), O = [0, 0, 0];
  b.hang(O, pairs(left).map(q), pairs(right).map(q));
  const r = pairs(top)[0][0] * -z / 1647, n = 12;
  const ring = Array.from({ length: n }, (_, i) => { const a = i / n * Math.PI * 2 + Math.PI / 12; return [Math.sin(a) * r, .02, Math.cos(a) * r]; });
  b.path([...ring, ring[0]]); b.poly(ring);
  for (const s of inner) { const [a, d] = pairs(s).map(q); b.line([0, a[1], r * .5], [0, d[1], r * .5], { off: [a[0], 0, d[0], 0], alpha: .8 }); }
  const g = b.build(); g.position.set(...c); g.userData.y = c[1]; return g;
}

function sky() {
  const b = new Batch(), D = 230, at = (px, py) => { const d = ray(px, py); return [CAM_POS[0] + d[0] * D, CAM_POS[1] + d[1] * D, CAM_POS[2] + d[2] * D]; };
  const u = D / 1647, plus = (p, s, tw) => { b.stroke(p, [[-s * u, 0], [s * u, 0]], { tw, w: .8 }); b.stroke(p, [[0, -s * u], [0, s * u]], { tw, w: .8 }); };
  for (const [x, y] of pairs('581,66 836,56 484,147 666,125 196,184 69,198 593,261 1213,178 166,590 878,705')) plus(at(x, y), 3.8, .02 + rnd() * .9);
  for (const [x, y] of pairs(`320,60 420,66 435,66 992,53 1076,46 1151,78 867,104 1151,142 731,156 551,183 693,207 161,226 22,238 182,142 766,278 1213,242 1360,326
    38,573 98,623 242,631 286,664 811,700 1073,664 1311,573 1340,518 1370,673 1234,678 1297,720 1102,742 656,742 739,734 616,720`))
    b.stroke(at(x, y), [[0, 0], [.6 * u, 0]], { tw: rnd(), w: 1.1 });
  const T = new THREE.Vector3(...TARGET);
  for (let i = 0; i < 420; i++) {
    const a = rnd() * Math.PI * 2, e = Math.asin(rnd() * 2 - 1), p = new THREE.Vector3(Math.cos(e) * Math.sin(a), Math.sin(e), Math.cos(e) * Math.cos(a));
    if (p.z < -.55 && Math.abs(p.y) < .75) continue;
    p.multiplyScalar(D).add(T);
    if (rnd() < .22) plus(p.toArray(), 3.8, rnd()); else b.stroke(p.toArray(), [[0, 0], [.6 * u, 0]], { tw: rnd(), w: 1.1 });
  }
  return b.build();
}

export function buildIsland() {
  const root = new THREE.Group(), parts = {}, make = (id, fn) => { const b = new Batch(), r = fn(b); parts[id] = b.build(); root.add(parts[id]); return r; };
  make('rocks', rocks); make('slab', slab); make('tree', tree); make('blocks', blocks);
  const plat = make('crystal_base', platform), [cr, sparks] = crystal(plat);
  root.add(cr, sparks);
  make('nest', nest);
  const ripples = make('pond', pond); root.add(ripples); make('garden', garden); make('telescope', telescope); const bellCup = make('bell', bell); root.add(bellCup);
  const fires = [];
  make('brazier_left', b => fires.push(brazier(b, 855, 320, 1))); make('brazier_right', b => fires.push(brazier(b, 1084, 360, 1.03)));
  root.add(...fires);
  make('pillar', pillar); make('bench', bench); make('signpost', signpost); make('stump', stump); make('hexstone', hexstone); make('stones', small);
  const islets = [
    islet(131, 262, -58, '78,262 78,285 80,287 100,289 105,293 108,298 108,306 116,310 119,310 122,322 129,322', '184,259 184,282 175,285 163,286 163,294 157,294 151,296 149,307 141,308 138,321 133,322', '53,0', ['129,277 129,290']),
    islet(1311, 233, -60, '1261,231 1261,256 1274,259 1275,271 1284,272 1286,285 1294,286 1297,300 1307,302', '1363,235 1363,261 1351,262 1351,270 1329,271 1328,286 1319,287 1316,300 1310,302', '52,0', ['1307,256 1307,267', '1326,255 1326,268']),
    islet(1179, 612, -40, '1151,613 1151,630 1154,637 1162,638 1162,644 1167,648 1168,658 1172,663', '1207,613 1207,630 1204,637 1198,637 1198,644 1191,648 1190,658 1184,663', '28,0', ['1178,633 1178,645']),
  ];
  root.add(...islets);
  const stars = sky(); root.add(stars);

  let rung = -9, wet = -9, now = 0;
  const tick = (t, still) => {
    now = t;
    if (still) return;
    cr.rotation.y = Math.sin(t * .25) * Math.PI; cr.position.y = cr.userData.y + Math.sin(t * 1.1) * .06;
    sparks.position.y = Math.sin(t * .8) * .12;
    fires.forEach((f, i) => { const k = 1 + Math.sin(t * 9 + i * 2) * .06 + Math.sin(t * 14.3 + i) * .05; f.userData.flame.scale.set(1, 1, 1).multiplyScalar(k); f.userData.smoke.position.y = ((t * .25 + i * .5) % 1) * .12; });
    bellCup.rotation.z = Math.sin((t - rung) * 7) * .55 * Math.exp(-(t - rung) * 1.1);
    const c = ripples.userData.c, k = 1 + Math.sin(t * .9) * .03 + Math.sin((t - wet) * 9) * .12 * Math.exp(-(t - wet) * 1.5); ripples.scale.set(k, 1, k); ripples.position.set(c[0] * (1 - k), 0, c[2] * (1 - k));
    islets.forEach((g, i) => { g.position.y = g.userData.y + Math.sin(t * .4 + i * 2.1) * .12; });
  };
  return { root, tick, parts, crystal: cr, stars, extra: { crystal: [cr], pond: [ripples], bell: [bellCup] }, ring() { rung = now; }, splash() { wet = now; } };
}

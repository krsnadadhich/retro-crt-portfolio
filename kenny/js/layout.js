// Pixel coordinates below are measured on the 1410x795 reference image and unprojected through this camera,
// so the opening view reproduces the image while everything stays real 3D.
export const REF = { w: 1410, h: 795 };
export const CAM = { height: 10, pitch: 11 * Math.PI / 180, f: 1647, cx: 705, cy: 397.5 };
export const CAM_POS = [0, CAM.height, 0];
const cp = Math.cos(CAM.pitch), sp = Math.sin(CAM.pitch);
export const TARGET = [0, 0, -CAM.height * cp / sp];
export const FOV = 2 * Math.atan(REF.h / 2 / CAM.f) * 180 / Math.PI;
export const U = [Math.sin(50 * Math.PI / 180), 0, Math.cos(50 * Math.PI / 180)];
export const V = [-Math.sin(40 * Math.PI / 180), 0, Math.cos(40 * Math.PI / 180)];

export function ray(px, py) {
  const x = (px - CAM.cx) / CAM.f, y = -(py - CAM.cy) / CAM.f;
  return [x, y * cp - sp, -y * sp - cp];
}
export function ground(px, py, y0 = 0) {
  const d = ray(px, py), t = (y0 - CAM.height) / d[1];
  return [d[0] * t, y0, d[2] * t];
}
export function atZ(px, py, z) {
  const d = ray(px, py), t = z / d[2];
  return [d[0] * t, CAM.height + d[1] * t, z];
}
// Intersection with the vertical plane through ground points a and b.
export function onWall(px, py, a, b) {
  const d = ray(px, py), nx = b[2] - a[2], nz = a[0] - b[0];
  const t = (a[0] * nx + a[2] * nz) / (d[0] * nx + d[2] * nz);
  return [d[0] * t, CAM.height + d[1] * t, d[2] * t];
}
export const add = (a, b, k = 1) => [a[0] + b[0] * k, a[1] + b[1] * k, a[2] + b[2] * k];
export function project(p) {
  const y = p[1] - CAM.height, yy = y * cp - p[2] * sp, zz = -y * sp - p[2] * cp;
  return [CAM.cx + p[0] / zz * CAM.f, CAM.cy - yy / zz * CAM.f];
}
// How far to travel along dir from p until the projected x reaches px.
export function reach(p, dir, px) {
  let lo = 0, hi = 40;
  const sign = Math.sign(project(add(p, dir, 0.01))[0] - project(p)[0]);
  for (let i = 0; i < 50; i++) {
    const m = (lo + hi) / 2;
    if ((project(add(p, dir, m))[0] - px) * sign < 0) lo = m; else hi = m;
  }
  return (lo + hi) / 2;
}
// Box from its nearest ground corner c, the image x of its left and right ends, and the image y of the corner's top.
export function boxAt(c, xl, xr, top) {
  const p = ground(...c);
  return { p, u: reach(p, [-U[0], 0, -U[2]], xl), v: reach(p, [-V[0], 0, -V[2]], xr), h: atZ(c[0], top, p[2])[1] };
}

export const EDGE = [[38, 401], [706, 597], [733, 598], [764, 591], [797, 593], [827, 598], [848, 597], [1151, 487],
  [1128, 476], [1364, 389], [783, 306]].map(([x, y]) => { const g = ground(x, y); return [g[0], g[2]]; });

const at = (x, y) => { const g = ground(x, y); return { x: +g[0].toFixed(2), z: +g[2].toFixed(2) }; };
export const LANDMARKS = [
  { id: 'tree', name: 'Big Tree', ...at(367, 350), r: 2.6 },
  { id: 'crystal', name: 'Crystal', ...at(691, 372), r: 3.3 },
  { id: 'nest', name: 'Nest', ...at(995, 330), r: 4.2 },
  { id: 'brazier_left', name: 'Left Brazier', ...at(855, 320), r: 1.3 },
  { id: 'brazier_right', name: 'Right Brazier', ...at(1084, 359), r: 1.2 },
  { id: 'pillar', name: 'Broken Pillar', ...at(1165, 350), r: 2.4 },
  { id: 'bench', name: 'Bench', ...at(427, 430), r: 1.5 },
  { id: 'stump', name: 'Stone Crate', ...at(510, 443), r: 0.9 },
  { id: 'signpost', name: 'Signpost', ...at(940, 519), r: 0.9 },
  { id: 'hexstone', name: 'Hex Stone', ...at(1190, 404), r: 1.1 },
  { id: 'stones', name: 'Pebbles', ...at(866, 508), r: 0.5 },
  { id: 'pond', name: 'Pond', ...at(620, 508), r: 2.1 },
  { id: 'garden', name: 'Garden', ...at(262, 424), r: 1.5 },
  { id: 'telescope', name: 'Telescope', ...at(850, 425), r: 0.8 },
  { id: 'bell', name: 'Bell', ...at(1095, 445), r: 0.8 },
];
// Where he ends up when he sits on something: [x, height, z].
export const SEAT = { nest: [10.5, 1.88, -63.7], bench: [-7.6, .38, -46.9], stump: [-5.5, .75, -44.7], hexstone: [15.1, .5, -50.4], pond: [-2, -.12, -37.7], pillar: [17.2, 1.3, -60.7] };
export const KENNY_START = at(748, 478);
export function exportIsland() {
  return { main: { edge: EDGE.map(p => p.map(n => +n.toFixed(2))), landmarks: LANDMARKS, start: KENNY_START, walls: [] } };
}

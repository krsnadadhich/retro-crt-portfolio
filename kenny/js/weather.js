import * as THREE from 'three';
import { Batch, lineMaterial } from './lines.js';

export function createWeather() {
  const root = new THREE.Group(), kinds = {}, SIZE = 46, TOP = 22;
  const rainMat = lineMaterial(), fogMat = lineMaterial(), starMat = lineMaterial([1, 1, .97]);
  const rain = new Batch();
  for (let i = 0; i < 420; i++) { const x = (Math.random() - .5) * SIZE, z = (Math.random() - .5) * SIZE, y = Math.random() * TOP, l = .5 + Math.random() * .6; for (const k of [0, TOP]) rain.line([x, y + k, z], [x + .06, y + k + l, z], { dash: 0, alpha: .3 + Math.random() * .45, w: .8 }); }
  kinds.rain = rain.build({ material: rainMat });
  const fog = new Batch();
  for (let i = 0; i < 150; i++) { const x = (Math.random() - .5) * SIZE, z = (Math.random() - .5) * SIZE, y = .3 + Math.random() ** 2 * 5, n = 4 + Math.floor(Math.random() * 7); for (let j = 0; j < n; j++) fog.stroke([x, y, z], [[j * .5, 0], [j * .5 + .12, .07], [j * .5 + .24, 0], [j * .5 + .36, -.05]], { alpha: .25 + Math.random() * .3 }); }
  kinds.fog = fog.build({ material: fogMat });
  const star = new Batch(); for (let i = 0; i < 14; i++) star.line([i * .55, i * .16, 0], [i * .55 + .4, i * .16 + .12, 0], { dash: 0, alpha: 1 - i / 14, w: 1.6 - i * .07 });
  const shoot = star.build({ material: starMat }); shoot.visible = false;
  root.add(kinds.rain, kinds.fog, shoot);
  for (const m of [rainMat, fogMat]) m.uniforms.uOpacity.value = 0;
  let now = 'clear', nextFlash = 0;
  const fade = (m, v) => gsap.to(m.uniforms.uOpacity, { value: v, duration: 2 });
  return {
    root,
    set(kind) { if (kind === now) return; now = kind; fade(rainMat, kind === 'rain' || kind === 'storm' ? 1 : 0); fade(fogMat, kind === 'fog' ? 1 : 0); },
    shootingStar(centre) { shoot.visible = true; gsap.fromTo(shoot.position, { x: centre.x + 26, y: 21, z: centre.z - 26 }, { x: centre.x - 34, y: 7, z: centre.z - 26, duration: 2.2, ease: 'power1.in', onComplete: () => { shoot.visible = false; } }); },
    tick(t, dt, centre, still, flash) {
      kinds.rain.visible = rainMat.uniforms.uOpacity.value > .01; kinds.fog.visible = fogMat.uniforms.uOpacity.value > .01;
      kinds.rain.position.set(centre.x, still ? 0 : -(t * (now === 'storm' ? 26 : 17)) % TOP, centre.z); kinds.fog.position.set(centre.x + (still ? 0 : Math.sin(t * .07) * 5), 0, centre.z);
      if (now === 'storm' && !still && t > nextFlash) { if (nextFlash) flash(); nextFlash = t + 5 + Math.random() * 9; }
    },
  };
}

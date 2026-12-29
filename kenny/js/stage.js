import * as THREE from 'three';
import { OrbitControls } from '../vendor/OrbitControls.js';
import { uniforms, BG } from './lines.js';
import { CAM_POS, TARGET, FOV, REF } from './layout.js';

export function createStage(canvas) {
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: false, powerPreference: 'high-performance' });
  renderer.setClearColor(BG);
  const scene = new THREE.Scene(), camera = new THREE.PerspectiveCamera(FOV, REF.w / REF.h, .5, 900);
  camera.position.set(...CAM_POS);
  const controls = new OrbitControls(camera, canvas);
  controls.target.set(...TARGET);
  Object.assign(controls, { enablePan: false, enableDamping: true, dampingFactor: .07, minDistance: 9, maxDistance: 105, rotateSpeed: .55, minPolarAngle: .35, maxPolarAngle: 1.85 });
  controls.update();
  let maxDpr = 2;
  const resize = () => {
    const w = canvas.clientWidth || innerWidth, h = canvas.clientHeight || innerHeight, dpr = Math.min(devicePixelRatio || 1, maxDpr);
    renderer.setPixelRatio(dpr); renderer.setSize(w, h, false);
    camera.aspect = w / h;
    const t = Math.tan(FOV * Math.PI / 360), need = REF.w / REF.h;
    camera.fov = 2 * Math.atan(camera.aspect < need ? t * Math.min(need / camera.aspect, 3.2) : t) * 180 / Math.PI;
    camera.updateProjectionMatrix();
    uniforms.uRes.value.set(w * dpr, h * dpr);
    uniforms.uK.value = Math.max(.62, Math.min(1.5, Math.min(w / REF.w, h / REF.h))) * dpr;
  };
  new ResizeObserver(resize).observe(canvas); resize();
  return { renderer, scene, camera, controls, resize, lowerQuality() { if (maxDpr > 1) { maxDpr = 1; resize(); } } };
}

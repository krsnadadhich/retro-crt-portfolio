import * as THREE from 'three';
import { createStage } from './stage.js';
import { buildIsland } from './island.js';
import { createKenny } from './character.js';
import { createItem, faceCamera, ART } from './items.js';
import { createWeather } from './weather.js';
import { sharedLine, accentLine, uniforms } from './lines.js';
import { connect } from './live.js';
import { TARGET, CAM_POS, LANDMARKS, KENNY_START, SEAT } from './layout.js';

const $ = id => document.getElementById(id), still = matchMedia('(prefers-reduced-motion: reduce)').matches;
const T0 = new THREE.Vector3(...TARGET), OPEN_OFF = new THREE.Vector3(...CAM_POS).sub(T0);
const SKY = new Set(['rain', 'storm', 'fog', 'star', 'clear']);
const SKY_ART = { rain: [" ' , ' ,", ", ' , ' ", " ' , ' ,"], storm: ['   __/', '  /_  ', '   /  ', "  '   "], fog: ['~ ~~ ~~', ' ~~~ ~ ', '~~ ~~ ~'], star: ['      *', '   .-\' ', "-''    "], clear: [' \\ | / ', '-- o --', ' / | \\ '] };
// [how wide, how tall] each landmark is for picking.
const HIT = { tree: [3, 9.6], crystal: [2.9, 4.6], nest: [4.2, 6], brazier_left: [1.3, 4.2], brazier_right: [1.2, 4], pillar: [2.2, 4.8], bench: [1.7, 1.8], stump: [1.1, 1.4], signpost: [1.3, 3], hexstone: [1.4, 1.4], stones: [1, .9], pond: [2.3, .5], garden: [1.8, .9], telescope: [1.1, 2.4], bell: [1.1, 3] };
const HEAD = 3.5;
let S = null, online = false, follow = false, busy = false, viewers = 0;

let stage = null;
try { stage = createStage($('scene')); } catch { flat(); }
const isl = stage && buildIsland(), kenny = stage && createKenny(), weather = stage && createWeather();
const world = { ground: new THREE.Group() }, items = new Map(), proxies = [];
let walk = null, seat = null, trying = null;

function flat() {
  $('scene').hidden = true; const f = $('flat'); f.hidden = false;
  f.textContent = String.raw`
            .--^--.                       +
         .-^  ^  ^ '-.        .          /\           _____________
        (  ^  ^  ^  ^ )                 /  \    )    /_____________\  (
         '-._  ^  _.-'                  \  /   [_]    |  |_____|  |  [_]
              ||||            .------------\/---. |  _|__|_____|__|_  |
  ____________/||\________---(_____________ )--------|_____________|_____
 /                                @@@@@@                                 \
/        ____                    @@ @@ @@              <=====|            \
\       |____|      [ ]           @@@@@@                 |====>           /
 \______|____|___________________@_@__@_@________________|_______________/
     |     \      |        \___      |          ___/      |     /
      \__   |    /             \    /          /           \   |
         \__/                   \__/                         \_/`;
}

if (stage) {
  const { scene, camera, controls } = stage;
  world.ground.add(isl.root); scene.add(world.ground, kenny.root, weather.root);
  kenny.root.position.set(KENNY_START.x, 0, KENNY_START.z);
  for (const m of LANDMARKS) {
    const [r, tall] = HIT[m.id], o = new THREE.Mesh(new THREE.CylinderGeometry(r, r, tall, 10));
    o.position.set(m.x, tall / 2, m.z); o.updateMatrixWorld(); o.userData = { type: 'mark', id: m.id, r, tall }; proxies.push(o);
  }
  const kp = new THREE.Mesh(new THREE.SphereGeometry(1.6, 8, 6)); kp.userData = { type: 'kenny' }; proxies.push(kp);

  const ray = new THREE.Raycaster(), ndc = new THREE.Vector2(), ground = new THREE.Plane(new THREE.Vector3(0, 1, 0), 0);
  const aim = (x, y) => { const r = $('scene').getBoundingClientRect(); ndc.set((x - r.left) / r.width * 2 - 1, 1 - (y - r.top) / r.height * 2); ray.setFromCamera(ndc, camera); };
  const pick = (x, y) => {
    aim(x, y); kp.position.copy(kenny.root.position).y += 1.9; kp.updateMatrixWorld();
    return ray.intersectObjects(proxies.filter(p => p.visible), false)[0]?.object.userData || null;
  };
  // Whatever is under the pointer, or whatever he is trying something on, is drawn in red.
  let lit = null;
  const linesOf = id => [...(id === 'crystal' ? [isl.parts.crystal_base] : []), isl.parts[id], ...(isl.extra[id] || [])].map(g => g?.userData.lines).filter(Boolean);
  const tone = id => { if (!id) return; linesOf(id).forEach(m => { m.material = id === lit || id === trying ? accentLine : sharedLine; }); items.get(id)?.obj.userData.mesh.material.color.set(id === lit || id === trying ? '#ff9a8c' : '#ffffff'); };
  const light = id => { if (id === lit) return; const was = lit; lit = id; tone(was); tone(id); };
  let cool = null;
  world.use = id => { const was = trying; trying = id; tone(was); tone(id); cool?.kill(); cool = gsap.delayedCall(2.2, () => { trying = null; tone(id); }); };

  const flyTo = (target, offset, done, secs = 1.5) => {
    busy = true; gsap.killTweensOf([controls.target, camera.position]);
    const to = target.clone().add(offset), d = still ? .01 : secs;
    gsap.to(controls.target, { x: target.x, y: target.y, z: target.z, duration: d, ease: 'power3.inOut' });
    gsap.to(camera.position, { x: to.x, y: to.y, z: to.z, duration: d, ease: 'power3.inOut', onComplete: () => { busy = false; done?.(); } });
  };
  const offsetFor = (dist, up = .32) => { const o = camera.position.clone().sub(controls.target).setY(0).normalize(); return o.multiplyScalar(dist * Math.cos(up)).setY(dist * Math.sin(up)); };
  const setFollow = v => { follow = v; $('t-follow').setAttribute('aria-pressed', v); $('t-follow').textContent = v ? 'island' : 'follow'; if (v) { const p = kenny.root.position; flyTo(new THREE.Vector3(p.x, 1.9, p.z), offsetFor(18, .24)); } };
  const reset = () => { setFollow(false); flyTo(T0, OPEN_OFF); };
  const spin = a => { const o = camera.position.clone().sub(controls.target).applyAxisAngle(camera.up, a); orbit(o); };
  const zoom = k => { const o = camera.position.clone().sub(controls.target); orbit(o.setLength(Math.min(controls.maxDistance, Math.max(controls.minDistance, o.length() * k)))); };
  // Turns around the island instead of cutting through it.
  const orbit = to => {
    if (busy) return; gsap.killTweensOf([controls.target, camera.position]);
    const a = new THREE.Spherical().setFromVector3(camera.position.clone().sub(controls.target)), b = new THREE.Spherical().setFromVector3(to), o = { k: 0 };
    let d = b.theta - a.theta; d = Math.atan2(Math.sin(d), Math.cos(d));
    gsap.to(o, { k: 1, duration: still ? .01 : .5, ease: 'power2.out', onUpdate: () => { camera.position.setFromSphericalCoords(a.radius + (b.radius - a.radius) * o.k, a.phi, a.theta + d * o.k).add(controls.target); } });
  };
  $('t-left').onclick = () => spin(-.6); $('t-right').onclick = () => spin(.6); $('t-in').onclick = () => zoom(.72); $('t-out').onclick = () => zoom(1.38);
  $('t-follow').onclick = () => follow ? reset() : setFollow(true);
  $('compass').onclick = reset;

  const act = hit => {
    if (!hit) return hideCard();
    if (hit.type === 'kenny') { if (online && live.send({ type: 'poke' })) { gsap.fromTo(kenny, { squash: 1 }, { squash: 0, duration: .9, ease: 'elastic.out(1,.35)' }); } else { toast('Kenny is offline. Let him be.'); } return; }
    openCard(hit.id);
  };
  let down = null, mouse = null, hoverId = null;
  const cv = $('scene');
  cv.addEventListener('pointerdown', e => { down = { x: e.clientX, y: e.clientY, t: performance.now(), id: e.pointerId }; cv.classList.add('dragging'); });
  addEventListener('pointerup', e => { cv.classList.remove('dragging'); if (down && down.id === e.pointerId && e.target === cv && Math.hypot(e.clientX - down.x, e.clientY - down.y) < 6 && performance.now() - down.t < 600 && !busy) act(pick(e.clientX, e.clientY)); down = null; });
  cv.addEventListener('pointermove', e => { mouse = e.pointerType === 'mouse' && !e.buttons ? { x: e.clientX, y: e.clientY } : null; });
  cv.addEventListener('pointerleave', () => { mouse = hoverId = null; $('tip').hidden = true; light(null); });
  controls.addEventListener('start', () => { if (busy) return; gsap.killTweensOf([controls.target, camera.position]); });
  cv.addEventListener('keydown', e => {
    const k = { ArrowLeft: [-.12, 0, 1], ArrowRight: [.12, 0, 1], ArrowUp: [0, -.07, 1], ArrowDown: [0, .07, 1], '+': [0, 0, .9], '=': [0, 0, .9], '-': [0, 0, 1.1] }[e.key]; if (!k || busy) return; e.preventDefault();
    const sp = new THREE.Spherical().setFromVector3(camera.position.clone().sub(controls.target)); sp.theta += k[0]; sp.phi = Math.min(controls.maxPolarAngle, Math.max(controls.minPolarAngle, sp.phi + k[1])); sp.radius = Math.min(controls.maxDistance, Math.max(controls.minDistance, sp.radius * k[2]));
    camera.position.setFromSpherical(sp).add(controls.target);
  });

  Object.assign(world, {
    flyTo, setFollow, reset,
    // First look: swings in from far off and stops on the opening view.
    arrive() { if (still) return; gsap.killTweensOf([controls.target, camera.position]); controls.target.copy(T0); camera.position.copy(OPEN_OFF).applyAxisAngle(camera.up, -.9).multiplyScalar(1.45).add(T0); flyTo(T0, OPEN_OFF, null, 3.2); },
    groundAt(x, y) { aim(x, y); const p = new THREE.Vector3(); return ray.ray.intersectPlane(ground, p) ? p : null; },
    shiftFor(px) { const o = { v: stage.shift || 0 }; gsap.to(o, { v: px, duration: still ? .01 : .6, ease: 'power3.inOut', onUpdate: () => { stage.shift = o.v; applyShift(); } }); },
  });
  const applyShift = () => { const w = cv.clientWidth, h = cv.clientHeight, s = stage.shift || 0; if (s) camera.setViewOffset(w, h, innerWidth > 720 ? s : 0, innerWidth > 720 ? 0 : s, w, h); else camera.clearViewOffset(); };

  const comp = $('compass').querySelector('g'), NS = 'http://www.w3.org/2000/svg', mk = (n, a) => { const e = document.createElementNS(NS, n); for (const k in a) e.setAttribute(k, a[k]); comp.append(e); return e; };
  const ends = ['N', 'E', 'S', 'W'].map(c => { const t = mk('text', {}); t.textContent = c; return t; }), arms = [0, 1].map(() => mk('line', { x1: 28, x2: 84, y1: 56, y2: 56 }));
  const dirV = new THREE.Vector3(), a0 = Math.atan2(OPEN_OFF.x, OPEN_OFF.z); let lastA = 9;
  const compass = () => {
    dirV.copy(camera.position).sub(controls.target); const a = Math.atan2(dirV.x, dirV.z) - a0; if (Math.abs(a - lastA) < .004) return; lastA = a;
    ends.forEach((e, i) => { const b = i * Math.PI / 2 + a; e.setAttribute('x', 56 + Math.sin(b) * 44); e.setAttribute('y', 56 - Math.cos(b) * 44); });
    arms.forEach((e, i) => e.setAttribute('transform', `rotate(${(a + i * Math.PI / 2) * 180 / Math.PI} 56 56)`));
  };

  const v = new THREE.Vector3(), prev = new THREE.Vector3(), box = $('bubble');
  let last = performance.now(), t = 0, slow = 0, frames = 0, hoverAt = 0;
  const walking = now => {
    if (!walk) return;
    let d = (now - walk.t0) / 1000 * walk.speed; const k = kenny.root.position, ease = still ? 0 : Math.exp(-(now - walk.from) / 160);
    for (let i = 1; i < walk.pts.length; i++) {
      const a = walk.pts[i - 1], b = walk.pts[i], L = Math.hypot(b[0] - a[0], b[1] - a[1]);
      if (d <= L || i === walk.pts.length - 1) { const f = L ? Math.min(1, d / L) : 1; k.x = a[0] + (b[0] - a[0]) * f + walk.off[0] * ease; k.z = a[1] + (b[1] - a[1]) * f + walk.off[1] * ease; if (L) kenny.dir.set((b[0] - a[0]) / L, 0, (b[1] - a[1]) / L); if (d >= L) { walk = null; kenny.moving = false; } return; }
      d -= L;
    }
  };
  stage.renderer.setAnimationLoop(() => {
    if (window.kennyHold && frames > 5) return;
    const now = performance.now(), dt = Math.min(.1, (now - last) / 1000); last = now; t += dt; uniforms.uTime.value = still ? 1.2 : t;
    if (++frames > 30 && frames < 150) { slow += dt; if (frames === 149 && slow / 119 > .03) stage.lowerQuality(); }
    prev.copy(kenny.root.position); walking(now);
    kenny.root.position.y += ((seat ? seat[1] : 0) - kenny.root.position.y) * (still ? 1 : 1 - Math.exp(-dt * 5));
    if (follow && !busy) { v.copy(kenny.root.position); v.y += 1.9; v.sub(controls.target).multiplyScalar(1 - Math.exp(-dt * 3)); controls.target.add(v); camera.position.add(v); }
    if (!busy) controls.update(); else camera.lookAt(controls.target);
    kenny.tick(t, camera, still);
    isl.tick(t, still);
    for (const [, o] of items) if (!o.held) faceCamera(o.obj, camera, o.obj.position.x, o.obj.position.z);
    weather.tick(t, dt, T0, still, flash);
    compass(); stage.renderer.render(scene, camera);
    if (!box.hidden) {
      v.copy(kenny.root.position); v.y += HEAD + kenny.jump; v.project(camera);
      const w = cv.clientWidth, h = cv.clientHeight, x = (v.x + 1) / 2 * w, y = (1 - v.y) / 2 * h;
      box.style.transform = `translate(${Math.round(Math.max(8, Math.min(w - box.offsetWidth - 8, x - box.offsetWidth / 2)))}px,${Math.round(Math.max(8, Math.min(h - 120, y - box.offsetHeight - 6)))}px)`;
    }
    if (mouse && !busy && t - hoverAt > .06) { hoverAt = t; const hit = pick(mouse.x, mouse.y); cv.classList.toggle('over', !!hit); $('tip').hidden = !hit; hoverId = hit?.id || null; if (hit) { $('tip').textContent = hit.type === 'kenny' ? 'Kenny' : knows(hit.id)?.name || '???'; $('tip').style.transform = `translate(${mouse.x + 14}px,${mouse.y + 14}px)`; } light(hoverId); }
  });
  new ResizeObserver(() => applyShift()).observe(cv);
}
function flash() { gsap.timeline().set($('veil'), { backgroundColor: '#f4f1ea' }).to($('veil'), { opacity: .5, duration: .04 }).to($('veil'), { opacity: .08, duration: .09 }).to($('veil'), { opacity: .35, duration: .04 }).to($('veil'), { opacity: 0, duration: .3 }).set($('veil'), { backgroundColor: '#0f0e0d' }); }

const knows = id => S?.notebook.find(n => n.id === id);
let cardId = null;
const line = (cls, text) => { const p = document.createElement('p'); if (cls) p.className = cls; p.textContent = text; return p; };
const stop = s => /[.!?]$/.test(s) ? s : s + '.';
function openCard(id) { const first = cardId !== id; cardId = id; drawCard(); if (first && !still) gsap.fromTo($('card'), { autoAlpha: 0, y: 8 }, { autoAlpha: 1, y: 0, duration: .25 }); }
function drawCard() {
  $('card').hidden = !cardId; $('book').hidden = !!cardId || !showBook; if (!cardId) return;
  const n = knows(cardId); $('card').querySelector('h2').textContent = n?.name || '???';
  $('card').querySelector('div').replaceChildren(...(n ? [...(n.belief ? [line('belief', stop(n.belief))] : []), ...n.tried.map(t => line('', `${t.doing}: ${t.feel}`))] : [line('', 'Kenny has not met this yet. Please do not spoil it for him.')]));
}
function hideCard() { cardId = null; drawCard(); }
$('card-x').onclick = hideCard;
let showBook = innerWidth >= 900;
const toggleBook = v => { showBook = v; $('t-book').setAttribute('aria-pressed', v); hideCard(); };
$('t-book').onclick = () => toggleBook(cardId ? true : !showBook); toggleBook(showBook);
function drawBook() {
  const named = (S?.notebook || []).filter(n => n.name);
  $('notes').replaceChildren(...(named.length ? named.map(n => { const p = document.createElement('p'), b = document.createElement('b'); b.textContent = stop(n.name); p.append(b, ' ' + n.tried.slice(0, 2).map(t => stop(t.feel)).join(' ')); return p; }) : [line('', S?.notebook.length ? 'He has tried something. He has no word for it yet.' : 'Empty. He just got here.')]));
}

let toastT; function toast(text) { const e = $('toast'); e.textContent = text; e.hidden = false; clearTimeout(toastT); toastT = setTimeout(() => { e.hidden = true; }, 4200); }

const queue = []; let showing = false;
function bubble(text, cls = '') { if (!text) return; if (queue.length > 3) queue.shift(); queue.push([text, cls]); if (!showing) next(); }
function next() {
  const e = $('bubble'), n = queue.shift(); if (!n) { showing = false; e.hidden = true; return; }
  showing = true; const text = n[0].length > 180 ? n[0].slice(0, 177) + '...' : n[0]; e.className = n[1]; e.hidden = false;
  const o = { i: still ? text.length : 0 }, shown = document.createElement('span'), rest = document.createElement('span'); rest.style.visibility = 'hidden'; shown.textContent = still ? text : ''; rest.textContent = still ? '' : text; e.replaceChildren(shown, rest);
  gsap.to(o, { i: text.length, duration: Math.min(1.6, text.length * .025), ease: 'none', onUpdate: () => { const n = Math.ceil(o.i); shown.textContent = text.slice(0, n); rest.textContent = text.slice(n); }, onComplete: () => gsap.delayedCall(2 + text.length * .045, next) });
}

const addLog = (cls, text) => { const p = document.createElement('p'); p.className = cls; p.textContent = text; $('log').append(p); $('log').scrollTop = 1e9; return p; };
const when = t => new Date(t * 1000).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
function addJournal(j, live) {
  const li = document.createElement('li'), t = document.createElement('time'), s = document.createElement('span'); t.textContent = when(j.t); s.textContent = j.text; if (j.kind === 'thought') s.className = 'thought'; if (j.kind === 'note') s.className = 'named'; li.append(t, s); $('journal').prepend(li);
  while ($('journal').children.length > 60) $('journal').lastChild.remove(); if (live && j.kind !== 'thought') $('live').textContent = j.text;
}

let typing = null, tab = 'talk', panelOpen = false;
function openPanel(v, focus = true) {
  if (v !== panelOpen) {
    panelOpen = v; const p = $('panel'), phone = innerWidth <= 720; p.inert = !v; $('t-panel').setAttribute('aria-expanded', v);
    gsap.killTweensOf(p); gsap.set(p, { visibility: 'visible' }); gsap.to(p, { x: v || phone ? 0 : '100%', y: v || !phone ? 0 : '100%', duration: still ? .01 : .55, ease: 'power3.inOut', onComplete: () => { if (!panelOpen) p.style.visibility = 'hidden'; } });
    gsap.to('#dock', { autoAlpha: v ? 0 : 1, duration: .2 }); if (phone) gsap.to('#status', { autoAlpha: v ? 0 : 1, duration: .2 }); else gsap.to('#compass', { x: v ? -380 : 0, duration: still ? .01 : .55, ease: 'power3.inOut' }); world.shiftFor?.(v ? (phone ? innerHeight * .28 : 190) : 0);
  }
  if (v && focus && tab === 'talk') setTimeout(() => $('say-in').focus({ preventScroll: true }), 60);
}
function setTab(n) { tab = n; for (const x of ['talk', 'give', 'journal']) { $('tab-' + x).setAttribute('aria-selected', x === n); $('tab-' + x).tabIndex = x === n ? 0 : -1; $('p-' + x).hidden = x !== n; } }
['talk', 'give', 'journal'].forEach((n, i, a) => { $('tab-' + n).onclick = () => setTab(n); $('tab-' + n).onkeydown = e => { const d = { ArrowRight: 1, ArrowLeft: 2 }[e.key]; if (d) { const m = a[(i + d) % 3]; setTab(m); $('tab-' + m).focus(); } }; });
$('t-panel').onclick = () => openPanel(!panelOpen); $('panel-x').onclick = () => { openPanel(false); $('t-panel').focus(); };
$('panel').addEventListener('keydown', e => { if (e.key === 'Escape') { openPanel(false); $('t-panel').focus(); } });

for (const b of $('chips').querySelectorAll('button:not(#t-drop)')) b.onclick = () => { $('cmd').value = b.textContent; talk($('cmd')); };
$('t-drop').onclick = () => { setTab('give'); openPanel(true); };
function talk(input) {
  const text = input.value.trim(); if (!text) { openPanel(true); return; }
  if (!live.send({ type: 'chat', text })) return toast('Kenny is offline right now.');
  input.value = ''; $('command').classList.remove('filled'); setTab('talk'); openPanel(true); addLog('me', text);
}
$('command').onsubmit = e => { e.preventDefault(); talk($('cmd')); }; $('say').onsubmit = e => { e.preventDefault(); talk($('say-in')); };
$('cmd').oninput = e => $('command').classList.toggle('filled', !!e.target.value);

function buildPalette(list) {
  $('palette').replaceChildren(...list.map(p => {
    const b = document.createElement('button'), pre = document.createElement('pre'), s = document.createElement('span'); b.className = 'item'; b.type = 'button'; pre.textContent = (SKY_ART[p.kind] || ART[p.kind] || ART.thing).join('\n'); s.textContent = p.label; b.append(pre, s);
    let drag = null, dragged = false;
    b.onpointerdown = e => { if (e.button) return; dragged = false; drag = { x: e.clientX, y: e.clientY }; b.setPointerCapture(e.pointerId); };
    b.onpointermove = e => { if (!drag) return; if (!drag.el && Math.hypot(e.clientX - drag.x, e.clientY - drag.y) > 8) { drag.el = document.createElement('pre'); drag.el.className = 'ghost'; drag.el.textContent = pre.textContent; document.body.append(drag.el); dragged = true; } if (drag.el) drag.el.style.transform = `translate(${e.clientX}px,${e.clientY}px) translate(-50%,-60%)`; };
    const end = e => { const d = drag; drag = null; if (!d?.el) return; d.el.remove(); if (e.type === 'pointercancel') return; const over = document.elementFromPoint(e.clientX, e.clientY); if (over !== $('scene')) return; const g = world.groundAt?.(e.clientX, e.clientY); give(p.kind, SKY.has(p.kind) ? null : g); };
    b.onpointerup = end; b.onpointercancel = end; b.onclick = () => { if (dragged) { dragged = false; return; } give(p.kind, null); };
    return b;
  }));
}
function give(kind, at) { const m = { type: 'drop', kind }; if (at) Object.assign(m, { x: +at.x.toFixed(2), z: +at.z.toFixed(2) }); if (!live.send(m)) toast('Kenny is offline right now.'); }

function syncItems(list) {
  if (!stage) return;
  const seen = new Set();
  for (const o of list) {
    seen.add(o.id); let e = items.get(o.id);
    // Something he planted or built changed shape: same place, new drawing.
    if (e && (e.kind !== o.kind || e.scale !== o.scale) && !e.held) { const old = e.obj; old.removeFromParent(); old.userData.dispose(); e.obj = createItem(o.kind, (o.scale || 1) * 1.25); e.obj.position.copy(old.position); world.ground.add(e.obj); if (!still) gsap.from(e.obj.scale, { x: .4, y: .4, duration: 1, ease: 'elastic.out(1,.5)' }); e.kind = o.kind; e.scale = o.scale; }
    if (!e) {
      const obj = createItem(o.kind, (o.scale || 1) * 1.25); obj.position.set(o.x, 0, o.z); e = { obj, held: false, kind: o.kind, scale: o.scale };
      const p = new THREE.Mesh(new THREE.SphereGeometry(.9, 6, 5)); p.userData = { type: 'item', id: o.id }; e.proxy = p; proxies.push(p); items.set(o.id, e); world.ground.add(obj);
      if (S && !still) gsap.from(obj.position, { y: 14, duration: 1.1, ease: 'bounce.out' });
    }
    e.proxy.visible = !o.held;
    if (o.held) { if (!e.held) { gsap.killTweensOf(e.obj.position); kenny.held.add(e.obj); e.obj.position.set(0, 0, 0); e.obj.rotation.y = 0; e.obj.scale.setScalar(.7); } e.held = true; }
    else {
      if (e.held) { world.ground.add(e.obj); e.obj.scale.setScalar(1); e.obj.position.set(kenny.root.position.x, 1, kenny.root.position.z); gsap.to(e.obj.position, { y: 0, duration: .5, ease: 'bounce.out' }); }
      e.held = false;
      if (Math.hypot(e.obj.position.x - o.x, e.obj.position.z - o.z) > .05) gsap.to(e.obj.position, { x: o.x, z: o.z, duration: .7, ease: 'power2.out' });
      e.proxy.position.set(o.x, .7, o.z); e.proxy.updateMatrixWorld();
    }
  }
  for (const [id, e] of items) if (!seen.has(id)) { items.delete(id); if (cardId === id) hideCard(); proxies.splice(proxies.indexOf(e.proxy), 1); e.proxy.geometry.dispose(); const o = e.obj; gsap.killTweensOf(o.position); gsap.to(o.scale, { x: .01, y: .01, duration: still ? .01 : .4, onComplete: () => { o.removeFromParent(); o.userData.dispose(); } }); }
}

function setState(s) {
  const first = !S; if (first) { syncItems(s.objects); S = s; } else { S = s; syncItems(s.objects); }
  const h = s.hud;
  $('hud-location').textContent = h.location; $('hud-explored').textContent = `${h.explored}%`; $('hud-knows').textContent = h.named ? `${h.named} of ${h.total} things` : 'nothing yet';
  $('hud-mood').textContent = s.kenny.mood; $('hud-made').hidden = !h.made; $('hud-made').firstElementChild.textContent = `${h.made} ${h.made === 1 ? 'thing' : 'things'}`; $('hud-holding').hidden = !h.holding; $('hud-holding').firstElementChild.textContent = h.holding;
  viewers = s.viewers; $('mood').textContent = `${s.kenny.mood}${viewers > 1 ? ` / ${viewers} watching` : ''}`;
  drawBook(); drawCard();
  if (!stage) return;
  const k = s.kenny, p = kenny.root.position;
  weather.set(s.weather); kenny.asleep = k.asleep; kenny.hiding = k.pose === 'hide'; kenny.wide = k.pose === 'startled'; kenny.mood = k.mood === 'tired' ? 'sleepy' : k.mood;
  if (walk) return;
  sit(k.pose === 'sit' ? k.seat : '');
  const x = seat ? seat[0] : k.x, z = seat ? seat[2] : k.z;
  if (Math.hypot(p.x - x, p.z - z) > .4) { gsap.killTweensOf(p); if (first || still) p.set(x, seat ? seat[1] : 0, z); else gsap.to(p, { x, z, duration: .6 }); }
}
function sit(id) { seat = SEAT[id] || null; kenny.sit = !!id; }
// What he is doing with a thing, before anyone knows how it went.
function gesture(verb, id) {
  world.use(id);
  if (id === 'pond' && verb !== 'look' && verb !== 'listen') isl.splash();
  if (id === 'bell' && verb === 'push') isl.ring();
  if (still) return;
  if (verb === 'push') gsap.timeline().to(kenny, { jump: .55, duration: .16, ease: 'power2.out' }).to(kenny, { jump: 0, duration: .3, ease: 'power2.in' });
  if (verb === 'touch' || verb === 'taste') gsap.fromTo(kenny, { squash: 1 }, { squash: 0, duration: .8, ease: 'elastic.out(1,.4)' });
  if (verb === 'look' || verb === 'listen') { kenny.wide = true; gsap.delayedCall(1.6, () => { kenny.wide = S?.kenny.pose === 'startled'; }); }
}

function onMessage(m) {
  if (m.type === 'hello') { buildPalette(m.palette); $('log').replaceChildren(); m.chat.forEach(c => addLog(c.from === 'you' ? 'me' : 'kenny', c.text)); $('journal').replaceChildren(); m.journal.forEach(j => addJournal(j)); setState(m.state); if (m.move) onMessage(m.move); }
  else if (m.type === 'state') setState(m.state);
  else if (m.type === 'move' && stage) { const p = kenny.root.position, now = performance.now(), jump = m.elapsed > .5; gsap.killTweensOf(p); sit(''); walk = { pts: m.path, speed: m.speed, t0: now - (m.elapsed || 0) * 1000, from: now, off: jump ? [0, 0] : [p.x - m.path[0][0], p.z - m.path[0][1]] }; kenny.moving = true; kenny.asleep = kenny.hiding = kenny.wide = false; }
  else if (m.type === 'act') { if (m.verb && stage) gesture(m.verb, m.id); if (m.thought) bubble(m.thought, 'thought'); if (m.say) bubble(m.say); }
  else if (m.type === 'journal') addJournal(m.entry, true);
  else if (m.type === 'typing') { typing?.remove(); typing = m.on ? addLog('note', 'kenny is typing...') : null; }
  else if (m.type === 'chat') { typing?.remove(); typing = null; addLog('kenny', m.text); bubble(m.text, 'mine'); }
  else if (m.type === 'error') { typing?.remove(); typing = null; toast(m.text); if (m.code === 'chat') addLog('note', m.text); }
  else if (m.type === 'fx' && stage) {
    if (m.kind === 'star') weather.shootingStar(T0);
    if (m.kind === 'startle' && !still) gsap.timeline().to(kenny, { jump: 1.1, duration: .18, ease: 'power2.out' }).to(kenny, { jump: 0, duration: .5, ease: 'bounce.out' });
    if (m.kind === 'hurt') kenny.tint = 1;
    if (m.kind === 'poke' && !still) gsap.fromTo(kenny, { squash: 1 }, { squash: 0, duration: .9, ease: 'elastic.out(1,.35)' });
  }
}
function onStatus(up) {
  online = up; window.kennyStatus = up; dispatchEvent(new Event('kenny-status')); document.body.classList.toggle('offline', !up); for (const i of [$('cmd'), $('say-in')]) i.disabled = !up;
  document.querySelectorAll('.item').forEach(b => { b.disabled = !up; });
  document.querySelectorAll('#chips button').forEach(b => { b.disabled = !up; }); $('signal-text').textContent = up ? 'Live' : 'Offline';
  $('ghost').firstElementChild.textContent = up ? 'Explore the world...' : 'Kenny is offline. Look around...';
  if (up) return toast.first ? toast('Kenny is back.') : (toast.first = true);
  toast.first = true; $('mood').textContent = 'offline, asleep'; $('hud-mood').textContent = 'asleep'; if (!S) { $('hud-explored').textContent = '???'; $('hud-knows').textContent = '???'; } drawBook();
  if (!stage) return;
  weather.set('clear'); walk = null; sit(''); kenny.moving = kenny.hiding = kenny.wide = false; kenny.asleep = true; const tree = LANDMARKS[0]; gsap.killTweensOf(kenny.root.position); kenny.root.position.set(tree.x + 1.6, 0, tree.z + 5.2);
}
// On the portfolio the page and Kenny live at different addresses. A local copy of the portfolio talks to the local Kenny.
const meta = document.querySelector('meta[name="kenny-live"]')?.content, here = /^(localhost|127\.0\.0\.1)$/.test(location.hostname);
const live = connect({ url: meta && (here ? 'ws://127.0.0.1:8788/world' : meta) || `${location.protocol === 'https:' ? 'wss' : 'ws'}://${location.host}/world`, onMessage, onStatus });
if (stage) window.kennyWorld = { stage, kenny, isl, world, proxies, items, get state() { return S; } };

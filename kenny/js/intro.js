// Before anyone meets Kenny: one set of pixels keeps rearranging itself into the words and pictures that explain him.
const $ = id => document.getElementById(id), still = matchMedia('(prefers-reduced-motion: reduce)').matches;
const INK = '#f4f1ea', RED = '#d9695c', DIM = '#5d594f', BG = '#0f0e0d';

const KENNY = [
  '.....######.....', '...##########...', '..############..', '.##############.', '.##############.', '.###oo####oo###.', '.###oo####oo###.', '.##############.', '.##############.', '..############..',
  '.###.##..##.###.', '##...##..##...##', '#...##....##...#', '#...#......#...#', '.#..##....##..#.',
];
const TREE = [
  '......#####.........', '....##.....###......', '...#..^..^....##....', '..#.^...^..^....#...', '.##...^...^..^...##.', '#...^...^...^..^...#', '#.^...^...^...^..^.#', '#...^...^...^...^..#', '.##...^...^...^..##.', '...##...^...^..##...', '.....####..####.....',
  '........#..#........', '........#..#........', '........#..#........', '.......##..##.......', '......##....##......',
];
const FIRE = [
  '.......r........', '......rr...r....', '...r..rrr..r....', '...rr.rrrrrr....', '....rrrr.rrrr...', '....rrr..orrr...', '....rrr.oo.rr...', '.....rr.oorr....',
  '..############..', '...#........#...', '....########....', '.....#....#.....', '.....#....#.....', '....########....',
];
const REFUSE = [
  '.................rrrrrrrrrrrrr', '................r.............r', '.....######.....r..r..r..rrr..r', '...##########...r..rr.r..r.r..r', '..############..r..r.rr..r.r..r', '.##############.r..r..r..rrr..r', '.##############.r.............r', '.###oo####oo###..rrrrrrrrrrrrr', '.###oo####oo###.rr............', '.##############.r.............', '.##############...............', '..############................',
  '.###.##..##.###...............', '##...##..##...##..............', '#...##....##...#..............', '#...#......#...#..............', '.#..##....##..#...............',
];
const BEATS = [
  { pic: KENNY, big: 2, wide: ['THIS IS KENNY'], say: 'He is an AI. He woke up on a floating island.' },
  { pic: TREE, big: 2, wide: ['NOBODY TOLD HIM', 'WHAT ANYTHING IS'], narrow: ['NOBODY', 'TOLD HIM', 'WHAT THINGS', 'ARE'], say: 'You see a tree. He sees “something huge with a lot of hair”.' },
  { pic: FIRE, big: 2, wide: ['SO HE TOUCHES IT'], narrow: ['SO HE', 'TOUCHES IT'], say: 'And listens to it, and licks it. Then he makes up his own name for it. The tree became “silent wool mountain”.' },
  { pic: REFUSE, big: 2, wide: ['HE DECIDES', 'NOT YOU'], say: 'Talk to him or drop things on his island. What he does about it is up to him.' },
  { pic: KENNY, big: 2, wide: ['HE IS IN THERE'], narrow: ['HE IS', 'IN THERE'], say: 'Checking if he is awake...' },
];
const LAST = BEATS.length - 1, HOLD = [4600, 6000, 7400, 6000];

let world = null;
const loadWorld = () => world ??= import('./main.js').then(() => true, e => { console.error(e); world = null; return false; });
const seen = () => { try { return localStorage.getItem('kenny-intro') === '1'; } catch { return false; } };
const remember = () => { try { localStorage.setItem('kenny-intro', '1'); } catch {} };

// The portfolio's page change loads this page in a frame first. That copy stays dark and does nothing.
if (window !== window.top) document.documentElement.classList.add('framed');
else {
  try { sessionStorage.removeItem('noFade'); } catch {}
  $('t-intro').onclick = () => play(false);
  if (seen()) { $('intro').hidden = true; loadWorld(); } else play(true);
}

function play(first) {
  const root = $('intro'), cv = $('pixels'), g = cv.getContext('2d'), say = $('intro-say'), title = $('intro-title'), dots = [...$('intro-dots').children], go = $('intro-go');
  root.hidden = false; window.kennyHold = true; go.disabled = false; go.textContent = 'enter his world'; $('world').inert = true; $('panel').inert = true; root.classList.remove('leaving');
  let W, H, dpr, cell, beat = -1, timer = 0, auto = !still, leaving = 0, alive = true, last = performance.now(), wheelAt = 0, blink = 2, parts = [], eyes = [], mouse = null;

  const ruler = document.createElement('canvas').getContext('2d', { willReadFrequently: true });
  const letters = line => {
    const S = 8; ruler.canvas.width = line.length * 9 * S; ruler.canvas.height = 10 * S; ruler.font = `400 ${8 * S}px Silkscreen`; ruler.textBaseline = 'alphabetic'; ruler.fillStyle = '#fff'; ruler.fillText(line, 0, 8 * S);
    const w = Math.ceil(ruler.measureText(line).width / S), d = ruler.getImageData(0, 0, ruler.canvas.width, 10 * S), out = []; let max = 0;
    for (let y = 0; y < 10; y++) for (let x = 0; x < w; x++) if (d.data[((y * S + 4) * d.width + x * S + 4) * 4 + 3] > 127) { out.push([x, y]); max = Math.max(max, x + 1); }
    return { out, w: max };
  };

  const size = () => {
    dpr = Math.min(devicePixelRatio || 1, 2); W = innerWidth; H = innerHeight; cv.width = W * dpr; cv.height = H * dpr;
    if (beat >= 0) aim(true);
  };
  // Every beat is a list of cells. Pixels that are left over drift off and become stars.
  const aim = now => {
    const b = BEATS[beat], lines = (W < 700 && b.narrow || b.wide).map(letters), wide = Math.max(...b.pic.map(r => r.length)), cols = Math.max(wide * b.big, ...lines.map(l => l.w)), picRows = b.pic.length * b.big, rows = picRows + 6 + lines.length * 10;
    cell = Math.max(2, Math.min(11, Math.floor(Math.min(W * .88 / cols, H * .6 / rows))));
    const top = Math.round(Math.max(64, H * .43 - rows * cell / 2)), to = [], left = Math.round((W - wide * b.big * cell) / 2); eyes = [];
    b.pic.forEach((r, y) => [...r].forEach((c, x) => {
      if (c === '.') return;
      for (let i = 0; i < b.big * b.big; i++) {
        const t = { x: left + (x * b.big + i % b.big) * cell, y: top + (y * b.big + (i / b.big | 0)) * cell, c: c === 'r' ? RED : c === '^' ? DIM : c === 'o' && b.pic !== FIRE ? BG : INK, s: cell };
        to.push(t); if (t.c === BG) eyes.push(t);
      }
    }));
    lines.forEach((l, n) => l.out.forEach(([x, y]) => to.push({ x: Math.round((W - l.w * cell) / 2) + x * cell, y: top + (picRows + 6 + n * 10 + y) * cell, c: INK, s: cell, word: true })));
    root.style.setProperty('--say', `${Math.round(top + rows * cell + Math.max(10, cell * 2))}px`);
    while (parts.length < Math.max(to.length, 900)) parts.push({ x: Math.random() * W, y: Math.random() * H, vx: 0, vy: 0, s: 1, c: DIM, t: null, wait: 0 });
    // Nearest side first, so the picture folds into the next one instead of crossing the whole screen.
    parts.sort((a, b) => a.x - b.x); const order = to.map((_, i) => i).sort((a, b) => to[a].x - to[b].x), step = parts.length / to.length, taken = new Set();
    order.forEach((ti, i) => { let k = Math.floor(i * step); while (taken.has(k)) k++; taken.add(k); const p = parts[k]; p.next = to[ti]; p.wait = now ? 0 : (to[ti].word ? .35 : 0) + to[ti].x / W * .45 + Math.random() * .25; });
    parts.forEach((p, k) => { if (!taken.has(k)) { p.next = { x: Math.random() * W, y: Math.random() * H, c: DIM, s: Math.random() < .15 ? 3 : 1.5, star: true }; p.wait = now ? 0 : Math.random() * .5; } });
    parts.sort((a, b) => !!b.next?.star - !!a.next?.star);
    if (still || now) parts.forEach(p => { p.t = p.next; p.next = null; p.x = p.t.x; p.y = p.t.y; p.s = p.t.s; p.c = p.t.c; p.vx = p.vy = 0; });
  };

  const sayIt = text => {
    say.replaceChildren(); let n = 0;
    for (const word of text.split(' ')) { const s = document.createElement('span'); s.textContent = word; s.style.animationDelay = `${.9 + n++ * .07}s`; say.append(s, ' '); }
  };
  const status = () => {
    if (beat !== LAST) return;
    const s = window.kennyStatus; if (s == null) return;
    sayIt(s ? 'He is awake, and this is live. Whatever he does next, nobody has planned it.' : 'He is asleep right now, because the computer he lives on is off. You can still walk around his island.');
  };
  const show = (n, byHand) => {
    if (leaving || n === beat || n < 0 || n > LAST) return;
    if (byHand) auto = false; beat = n; clearTimeout(timer); aim(false);
    title.textContent = BEATS[n].wide.join(' ').toLowerCase(); sayIt(BEATS[n].say); dots.forEach((d, i) => d.setAttribute('aria-current', i === n ? 'step' : 'false'));
    go.hidden = n !== LAST; $('intro-next').hidden = n === LAST; $('intro-hint').hidden = n === LAST;
    if (n >= 2) loadWorld(); if (n === LAST) { status(); if (byHand) go.focus({ preventScroll: true }); }
    if (auto && n < LAST) timer = setTimeout(() => show(n + 1), HOLD[n]);
  };
  const leave = async () => {
    if (leaving) return; leaving = -1; clearTimeout(timer); remember(); go.disabled = true; go.textContent = 'opening...'; if (!await loadWorld()) { leaving = 0; go.disabled = false; go.hidden = false; go.textContent = 'try again'; sayIt('His island did not load. Check your connection and try again.'); return; } window.kennyHold = false; root.classList.add('leaving');
    if (still) return done();
    window.kennyWorld?.world.arrive(); leaving = performance.now(); eyes = [];
    parts.forEach(p => { const a = Math.atan2(p.y - H / 2, p.x - W / 2) + (Math.random() - .5), v = 200 + Math.random() * 700; p.t = p.next = null; p.vx = Math.cos(a) * v; p.vy = Math.sin(a) * v - 260; });
  };
  const done = () => { if (!alive) return; alive = false; root.hidden = true; $('world').inert = false; for (const [t, k, f] of on) t.removeEventListener(k, f); document.activeElement?.blur(); };

  const draw = now => {
    if (!alive) return; requestAnimationFrame(draw);
    const dt = Math.min(.033, (now - last) / 1000); last = now; g.setTransform(dpr, 0, 0, dpr, 0, 0);
    if (leaving > 0) {
      // The dark breaks up in big pixels from the middle outward, and the island is behind it.
      const k = (now - leaving) / 1500, B = Math.max(18, Math.round(W / 46)); g.clearRect(0, 0, W, H); g.fillStyle = BG;
      for (let y = 0; y < H; y += B) for (let x = 0; x < W; x += B) { const far = Math.hypot(x + B / 2 - W / 2, y + B / 2 - H / 2) / Math.hypot(W / 2, H / 2), r = Math.abs(Math.sin(x * 12.99 + y * 78.23) * 43758.5) % 1; if (far * .62 + r * .3 > k) g.fillRect(x, y, B, B); }
      if (k > 1.15) return done();
    } else { g.fillStyle = BG; g.fillRect(0, 0, W, H); }
    blink -= dt; if (blink < -.13) blink = 2 + Math.random() * 3;
    const q = Math.max(1, (cell || 4) / 2);
    for (const p of parts) {
      if (p.next && (p.wait -= dt) <= 0) { p.t = p.next; p.next = null; p.c = p.t.c; }
      if (leaving > 0) { p.vy += 1100 * dt; } else if (p.t && !still) {
        const dx = p.t.x - p.x, dy = p.t.y - p.y; p.vx += (dx * 60 - p.vx * 13) * dt; p.vy += (dy * 60 - p.vy * 13) * dt;
        if (mouse && !p.t.star) { const mx = p.x - mouse.x, my = p.y - mouse.y, d = Math.hypot(mx, my) || 1, R = 70; if (d < R) { p.vx += mx / d * (R - d) * 60 * dt; p.vy += my / d * (R - d) * 60 * dt; } }
        p.s += (p.t.s - p.s) * Math.min(1, dt * 7);
      }
      p.x += p.vx * dt; p.y += p.vy * dt;
      const there = p.t && Math.abs(p.t.x - p.x) < 1 && Math.abs(p.t.y - p.y) < 1, x = there ? p.t.x : Math.round(p.x / q) * q, y = there ? p.t.y : Math.round(p.y / q) * q;
      g.fillStyle = p.c === BG && blink < 0 && !still ? INK : p.c; g.fillRect(x, y, there ? p.t.s : p.s, there ? p.t.s : p.s);
    }
  };

  const on = [
    [window, 'resize', size],
    [window, 'kenny-status', status],
    [window, 'wheel', e => { const t = performance.now(); if (Math.abs(e.deltaY) < 8 || t - wheelAt < 900) return; wheelAt = t; if (e.deltaY < 0) show(beat - 1, true); else show(beat + 1, true); }],
    [window, 'keydown', e => {
      if (e.key === 'Escape') return leave();
      if (['ArrowRight', 'ArrowDown', 'PageDown'].includes(e.key) || (e.key === ' ' && e.target.tagName !== 'BUTTON' && e.target.tagName !== 'A')) { e.preventDefault(); show(beat + 1, true); }
      if (['ArrowLeft', 'ArrowUp', 'PageUp'].includes(e.key)) { e.preventDefault(); show(beat - 1, true); }
    }],
    [cv, 'click', () => show(beat + 1, true)],
    [window, 'pointermove', e => { mouse = e.pointerType === 'mouse' ? { x: e.clientX, y: e.clientY } : null; }],
  ];
  for (const [t, k, f] of on) t.addEventListener(k, f);
  dots.forEach((d, i) => { d.onclick = () => show(i, true); }); go.onclick = leave; $('intro-skip').onclick = leave; $('intro-next').onclick = () => show(beat + 1, true);
  size(); requestAnimationFrame(draw);
  Promise.race([document.fonts.load('64px Silkscreen'), new Promise(r => setTimeout(r, 2500))]).finally(() => { if (beat < 0) show(0); });
  if (!first) loadWorld();
}

import * as THREE from 'three';

export const ART = {
  crate: ['+----+', '|\\  /|', '| >< |', '|/  \\|', '+----+'],
  cat: [' /\\_/\\ ', '( o.o )', ' > ^ < '],
  ball: [' .--. ', '/ /  \\', '\\  / /', " '--' "],
  fish: ['  ,/| ', '<°)))><', "  '\\| "],
  radio: ['   /   ', '+-----+', '|(o)==|', '+-----+'],
  mirror: [' .--. ', '| // |', '|//  |', "'-..-'", '  ||  '],
  book: ['  ______', ' /     /', '/_____/ ', '(_____( '],
  bottle: ['  __ ', '  )( ', ' /  \\', ' |~~|', ' |__|'],
  creature: [' .---. ', '( o o )', '/|   |\\', ' ^^ ^^ '],
  plant: [' \\|/ ', '--*--', ' /|\\ ', '  |  ', ' [_] '],
  food: ['  ___  ', ' /o o\\ ', '|_____|', ' \\___/ '],
  machine: ['.-----.', '|[] 01|', '|=====|', '|o o o|', "'-----'"],
  paper: [' _____ ', '|== = |', '|= ===|', '|== _/ ', "'---'  "],
  tall: ['  /\\  ', ' |  | ', ' |::| ', ' |  | ', ' |::| ', '/____\\'],
  round: ['  .--.  ', ' /    \\ ', '|  <>  |', ' \\    / ', "  '--'  "],
  pile: ['    o    ', '  o O o  ', ' O o O o ', "'~~~~~~~'"],
  twig: [' \\  / ', '  \\/_ ', '  /   ', ' /    '],
  pebble: [' .-. ', '(___)'],
  sprout: ['\\_ _/', '  Y  ', '  |  '],
  bush: ['  .oOo.  ', ' (oO oO) ', '(o  O  o)', " '-.|.-' "],
  sapling: ['   .^^.   ', ' .^  ^ ^. ', '(^  ^   ^)', " '-.^ .-' ", '    ||    ', '    ||    ', '   _||_   '],
  stack: ['     o     ', '    [#]    ', '   o/ =    ', '  =[_]\\o   ', ' O o#O = o ', "'~~~~~~~~~'"],
  tower: ['     *     ', '    /|o    ', '    [=]    ', '   o#|     ', '    =[]o   ', '   /[#]=   ', '  o=|_|O\\  ', ' =O[#]o=#  ', "'~~~~~~~~~'"],
  den: ['       *       ', '     o/=\\o     ', '   =[#]=[_]=   ', '  /o#     #o\\  ', ' [=/       \\=] ', ' #O|       |O# ', '[_]|       |[#]', "'~~~~~~~~~~~~~'"],
  fire: ['  ) (  ', ' ( ) ) ', '((   ))', ' \\___/ '],
  thing: ['  ???  ', ' /???\\ ', '|?????|', ' \\___/ '],
};

const CW = 20, CH = 34;
const cache = new Map();
function texture(art) {
  const k = art.join('\n'); if (cache.has(k)) return cache.get(k);
  const w = Math.max(...art.map(l => l.length)), c = document.createElement('canvas'); c.width = w * CW; c.height = art.length * CH;
  const g = c.getContext('2d'), draw = () => {
    g.clearRect(0, 0, c.width, c.height); g.font = `700 ${CW / .6}px "JetBrains Mono", monospace`; g.textBaseline = 'middle';
    art.forEach((l, y) => {
      const a = l.length - l.trimStart().length, b = l.trimEnd().length;
      g.fillStyle = '#0f0e0d'; g.fillRect(a * CW, y * CH, (b - a) * CW, CH + 1);
      g.fillStyle = '#f4f1ea'; g.fillText(l, 0, (y + .5) * CH);
    });
  };
  draw(); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4;
  document.fonts?.ready.then(() => { draw(); t.needsUpdate = true; });
  const r = { t, w, h: art.length }; cache.set(k, r); return r;
}

export function createItem(kind, scale = 1) {
  const { t, w, h } = texture(ART[kind] || ART.thing), hh = h * .27 * scale, ww = w * .159 * scale;
  const geo = new THREE.PlaneGeometry(ww, hh); geo.translate(0, hh / 2, 0);
  const mesh = new THREE.Mesh(geo, new THREE.MeshBasicMaterial({ map: t, transparent: true, alphaTest: .25 })); mesh.renderOrder = 3;
  const root = new THREE.Group(); root.add(mesh); root.userData = { mesh, height: hh, dispose: () => { geo.dispose(); mesh.material.dispose(); } };
  return root;
}
export const faceCamera = (o, camera, x, z) => { o.rotation.y = Math.atan2(camera.position.x - x, camera.position.z - z); };

// bonus_mulligan enemies (see enemies.js for the def format, kit.js for helpers).
import { mirror, patch, stamp, lift, hflip, recolor, shift, rim } from './kit.js';

const pad = rows => { const w = Math.max(...rows.map(r => r.length)); return rows.map(r => r.padEnd(w, '.')); };
const blank = (w, h) => Array.from({ length: h }, () => '.'.repeat(w));

// ------------------------------------------------------------ mulligan (boss)
// Captain Mulligan, Hole 18: a tired animatronic pirate bolted to a little
// painted stage block. Mop-yarn beard, stiff jointed arm stuck mid-"Arr!",
// foam cutlass, one eye lit and one that never quite warmed up.
const MULLIGAN_C = {
  J: '#7a6e9c', H: '#52486c', h: '#382e50',                 // tricorn hat
  Y: '#f2d24a', y: '#c89a28', Z: '#fff09a',                 // gold trim / buttons
  S: '#f6c8a0', s: '#d89a78', x: '#b0705a',                 // painted latex skin
  N: '#f0907a', n: '#c8604e', P: '#f48a9a',                 // ruddy nose, painted blush
  L: '#fff6a8', A: '#c08840', a: '#7e5228',                 // lit eye / dim amber eye
  W: '#f6f2ea', V: '#d0ccd8', U: '#a6a2b8', u: '#76728e',   // mop yarn
  Q: '#f07a6a', R: '#d84850', r: '#9c2c3c',                 // red coat
  C: '#fbeec8', c: '#e0cc98',                               // shirt / trousers
  K: '#5a3a2c',                                             // belt
  B: '#4e4a62', b: '#34304a',                               // boots
  M: '#e6e4ee', G: '#b4b2c8', g: '#7e7c98',                 // steel rivets / bolts / pole
  F: '#b8ccff', f: '#7a98ee', p: '#4a64c8',                 // foam cutlass (light-blue foam, darker edge)
  T: '#7ad8c8', t: '#40a8a4', z: '#22706e',                 // painted stage block
  X: '#d8a466', m: '#a8723e',                               // bare wood under chipped paint
};

// --- battle parts (composited onto a 46 x 56 canvas) ---
const M_HAT = [
  '.........hhHHHHhh...........',
  'J.......hHHHHHHHHh..........',
  'JY.....hHHHHHHHHHHh.......hY',
  'JJY...hHHHHHHHHHHHHh.....hYy',
  'JJHYY.hHHHHHHHHHHHHh...YYhHy',
  '.JHHHYYYhHHHHHHHHHhYYYYHHHhy',
  '.JJHHHHHYYYYYYYYYYYYHHHHHhh.',
  '..JHHHHHHHHHwwVHHHHHHHHHHhh.',
  '...JHHHHHHHwwwVVhHHHHHHHhh..',
  '....JJHHHHHHwVVhHHHHHHhhh...',
  '......hhhhHHHYyhHHHhhhh.....',
];

// Mop yarn: 3-px strands (light, mid, gap) hanging to ragged lengths.
const MOP_STRANDS = [
  ['WVu', 14], ['WVu', 17], ['VWu', 21], ['WVu', 23],
  ['WVu', 22], ['VUu', 20], ['VUu', 16], ['UVu', 12],
];
const M_MOP = (() => {
  const h = Math.max(...MOP_STRANDS.map(s => s[1]));
  const rows = [];
  for (let y = 0; y < h; y++) {
    let r = '';
    MOP_STRANDS.forEach(([t, len], i) => {
      if (y >= len) { r += '...'; return; }
      const kink = (y + i * 2) % 6 === 5;               // little curl every few rows
      const end = y === len - 1;
      r += end ? '.' + t[0] + '.' : kink ? t[1] + t[0] + t[2] : t;
    });
    rows.push(r);
  }
  return rows;
})();

const M_FACE = [
  'SSSSSSSSSSSSSSss',
  'SSSSSSSSSSSSSSss',
  'SSoooSSSSSoooSss',
  'SowLLoSSSosssoss',
  'SoLLkoSSSoAaAoss',
  'SSoooSNNnSoooSss',
  'SPPSSNNNNnSPPSss',
  'GSSSSSnnnSSSSSsG',
  'oSWWVWsSsVWVUVso',
  'oWVWVWVWVUVUVUUo',
  'oVWVo######oUVUo',
  'oSSSSSSSSSSSssxo',
  '.xxxxxxxxxxxxxx.',
];

const M_TORSO = [
  '...QQQQRRRRRRRRRRRRRRRr...',
  '.QQQRRRRRRRRRRRRRRRRRRRRr.',
  'QQRRRRRRRRRRRRRRRRRRRRRRrr',
  'QRRRRRRRRRRRRRRRRRRRRRRRrr',
  'QRRRRRRRRRRYCCyRRRRRRRRRrr',
  'QRRRRRRRRRRYCCyRRRRRRRRrrr',
  'QRRRRRRRRRRYCcyRRRRRRRRrrr',
  'QRRRRRRRRRRYCcyRRRRRRRRrrr',
  '.RRRRRRRZyRYCcyRRZyRRRRrr.',
  '.RRRRRRRyyRYCcyRRyyRRRRrr.',
  '.RRRRRRRRRRYCcyRRRRRRRRrr.',
  '.RRRRRRRZyRYCcyRRZyRRRRrr.',
  '.RRRRRRRyyRYCcyRRyyRRRrrr.',
  '.RRRRRRRRRRYCcyRRRRRRRrrr.',
  '.KKKKKKKKKYZZZYyKKKKKKKKK.',
  '.KKKKKKKKKyKKKyyKKKKKKKKK.',
  '.KKKKKKKKKyyyyyyKKKKKKKKK.',
  '.RRRRRRRRRRYccyRRRRRRRrrr.',
  'QRRRRRRRRRYccccyRRRRRRrrrr',
  'QRRRRRRRRYoccccoyRRRRRrrrr',
  'YYYYYYYYYYo....oyyyyyyyyyy',
];

// Right arm (viewer's left): hangs dead straight, hinge seams at shoulder + elbow.
const M_ARM_L = [
  '..YZYY.',
  '.YZYYYo',
  'YyYyYyo',
  'QRRRRro',
  'GRRRRro',
  'QRRRRro',
  'QRRRRro',
  'QRRRrro',
  'oooGooo',
  'QRRRrr.',
  'QRRRrr.',
  'QRRRrr.',
  'QRRrrr.',
  'ZYYYyy.',
  'YYYyyy.',
  'oooooo.',
  'SSSSs..',
  'SSSSsx.',
  'SoSosx.',
];

// Left arm (viewer's right): stuck up mid-gesture, L-shaped, cutlass in fist.
// Big steel hinge discs at the shoulder and elbow: he is clearly a machine.
const M_ARM_R = [
  '......SSSSSs...',
  '.....SSSSSSs...',
  '.....SoSoSox...',
  '.....ZYYYYyy...',
  '.....YYYYyyy...',
  '......QRRRrr...',
  '......QRRRrr...',
  '......QRRRrr...',
  '......ooooooo..',
  '.....QRRRRoMGo.',
  '....oQRRRRoGgo.',
  'oooQQQRRRRRoo..',
  'MGoRRRRRRRRRr..',
  'Ggorrrrrrrrrr..',
  'ooo............',
];

// Foam cutlass: curved light-blue foam blade with a pointed tip, gold crossguard, brown grip.
const M_CUTLASS = [
  '............F.',
  '...........FFp',
  '..........FFp.',
  '..........Ffp.',
  '.........FFp..',
  '.........Ffp..',
  '........FFp...',
  '........Ffp...',
  '........Ffp...',
  '........Ffp...',
  '.....yYYYYYYy.',
  '........KK....',
];

const M_LEGS = [
  '...CCCc..Gg..CCCc..',
  '...CCCc..Gg..CCcc..',
  '...CCcc..Gg..Cccc..',
  '..BBBBb..Gg.BBBBb..',
  '..BBBBbb.Gg.BBBBbb.',
  '.BBBBBbb.Gg.BBBBBbb',
  '.bbbbbbb.Gg.bbbbbbb',
];

const M_PLINTH = [
  '..TTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTt..',
  '.TTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTt.',
  'TTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTtt',
  'yyyyyyyyyyyyyyyyyyyyyyyyyyyyyyyyyyyz',
  'ttttttttttttttttttttttttttttttttttzz',
  'tttttXXmtttttttttttttttttttttttttzzz',
  'ttttXXXmmttttttttttttttttttttttttzzz',
  'zzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzz',
];
const M_BOLT = ['.MMGg.', 'MGooGg', '.gggg.'];

const MULLIGAN_BATTLE = pad((() => {
  let c = blank(46, 56);
  c = stamp(c, M_PLINTH, 4, 48);
  c = stamp(c, M_BOLT, 6, 48);
  c = stamp(c, M_BOLT, 32, 48);
  c = stamp(c, M_LEGS, 11, 43);
  c = stamp(c, M_TORSO, 8, 22);
  c = stamp(c, M_ARM_L, 3, 22);
  c = stamp(c, M_ARM_R, 31, 12);
  c = stamp(c, M_MOP, 9, 9);
  c = stamp(c, M_FACE, 13, 9);
  c = stamp(c, M_HAT, 7, 0);
  c = stamp(c, M_CUTLASS, 32, 0);
  c = stamp(c, ['SSSSSs', 'SSSSSs', 'SoSoSx'], 36, 12);   // fist wraps the grip
  return c;
})());

// --- overworld (facing right, standing on its block) ---
const MULLIGAN_OW_A = [
  '.......hhhh........F',
  '..J...hHHHHh......Fp',
  '..JJ.hHHHHHHh....Ff.',
  '..JHYYHHHHHHHYh..Ff.',
  '...HHHYYYYYYYHHh.Ff.',
  '...uhhhhhhhhhhhZYYYy',
  '..uWVSSSSSSSs..SSSSy',
  '..WVuSSoooSss..SSSxy',
  '..VWuSowLSsssN.SoSx.',
  '..WVuSoLkSAaNNNZYYy.',
  '..VWuSSSSSSSSNn.YYy.',
  '..WVuGSSSSSSSs...RRr',
  '..VWuoWVWVWVVUo..RRr',
  '..WVuo####WVUo..oGGo',
  '.QVWuWVWVWVUVuRRRRo.',
  'QRWVuWVuWVuVUuRRrr..',
  'oGoVuWVuWVu.Uurr....',
  'SSRKKKKYZYKKKKK.....',
  '.RRRRRRRRRRRRrr.....',
  '...CCc.Gg.CCc.......',
  '..BBBbbGgBBBBbb.....',
  'MGgTTTTTTTTTTTMGgt..',
  'yyyyyyyyyyyyyyyyyz..',
  'ttXXmttttttttttzz...',
];
// Frame B: the arm servo drops a jerky notch (sword with it), lit eye flickers.
const MULLIGAN_OW_B = patch(MULLIGAN_OW_A, {
  0: '.......hhhh.........',
  1: '..J...hHHHHh.......F',
  2: '..JJ.hHHHHHHh.....Fp',
  3: '..JHYYHHHHHHHYh..Ff.',
  4: '...HHHYYYYYYYHHh.Ff.',
  5: '...uhhhhhhhhhhh..Ff.',
  6: '..uWVSSSSSSSs..ZYYYy',
  7: '..WVuSSoooSss..SSSSy',
  8: '..VWuSoaASsssN.SSSxy',
  9: '..WVuSoAkSAaNNNSoSx.',
  10: '..VWuSSSSSSSSNnZYYy.',
  11: '..WVuGSSSSSSSs.oYYyo',
  12: '..VWuoWVWVWVVUo.oRRo',
});
export const BONUS_MULLIGAN = {
  mulligan: {
    colors: MULLIGAN_C,
    ow: [MULLIGAN_OW_A, MULLIGAN_OW_B],
    battle: MULLIGAN_BATTLE,
  },
};

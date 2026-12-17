// bonus_ogoose enemies (see enemies.js for the def format, kit.js for helpers).
import { mirror, patch, stamp, lift, hflip, recolor, shift, rim } from './kit.js';

// Square off rows after stamps / hand-typed rows of uneven length.
const pad = rows => { const w = Math.max(...rows.map(r => r.length)); return rows.map(r => r.padEnd(w, '.')); };
const canvas = (w, h) => [...Array(h)].map(() => '.'.repeat(w));
// Drop fully transparent rows from the top so the sprite box is tight.
const trimTop = rows => { let i = 0; while (i < rows.length - 1 && /^\.*$/.test(rows[i])) i++; return rows.slice(i); };

// Silhouette from straight-line keyframes [y, x0, x1]: angular, never blobby.
const keyShape = (keys, ch, w) => {
  const rows = canvas(w, keys[keys.length - 1][0] + 1);
  for (let k = 0; k < keys.length - 1; k++) {
    const [y0, a0, b0] = keys[k], [y1, a1, b1] = keys[k + 1];
    for (let y = y0; y <= y1; y++) {
      const t = y1 === y0 ? 0 : (y - y0) / (y1 - y0);
      const a = Math.round(a0 + (a1 - a0) * t), b = Math.round(b0 + (b1 - b0) * t);
      rows[y] = rows[y].slice(0, a) + ch.repeat(b - a + 1) + rows[y].slice(b + 1);
    }
  }
  return rows;
};

// Stamp `over` like stamp(), but ink the pixels of `under` that it borders, so a
// cream body standing in front of a cream wing still reads as two shapes.
const stampInked = (under, over, dx = 0, dy = 0) => {
  const out = stamp(under, over, dx, dy).map(r => r.split(''));
  const op = (rows, x, y) => y >= 0 && y < rows.length && x >= 0 && rows[y][x] && rows[y][x] !== '.';
  over.forEach((r, j) => [...r].forEach((ch, i) => {
    if (ch === '.') return;
    for (const [nx, ny] of [[i + 1, j], [i - 1, j], [i, j - 1]]) {
      if (op(over, nx, ny)) continue;
      const X = nx + dx, Y = ny + dy;
      if (op(under, X, Y)) out[Y][X] = 'o';
    }
  }));
  return out.map(r => r.join(''));
};

// ------------------------------------------------------------ shared goose palette
// Copied from park_geese.js so the whole flock matches.
const GOOSE_C = {
  A: '#fffdf4', B: '#e8dcc4', C: '#b8a8a8',   // body: white, cream shade, warm gray shadow
  E: '#e4e0ee', F: '#b4acc8', G: '#7e7498',   // wing feathers: light / mid / dark
  O: '#f8b860', R: '#e88838', r: '#b8582a',   // beak + feet
  T: '#ec7aa8',                               // hissing tongue
};

// The Original Goose: same goose, but centuries of storm drain have aged the
// white to a gray-yellowed cream. Moldy ceremonial bread, a twig nest.
const OG_C = {
  ...GOOSE_C,
  A: '#f2ead0', B: '#d6c8a4', C: '#a8987e',   // weathered cream / shade / old shadow
  D: '#7c6e5c',                               // deepest feather crease
  Y: '#efe0a0',                               // yellowed old eye
  Q: '#f2c878', q: '#c89050', Z: '#8a5a36',   // bread: crust light / mid / burnt
  M: '#b8d47e', m: '#7e9e5a',                 // mold
  H: '#c8a070', N: '#9a7650', n: '#6a4c34', X: '#4c3828',   // nest twigs: light / mid / dark / deepest
};

// ------------------------------------------------------------ battle
const W = 80, X0 = 4;   // canvas width; body/head x offset

// Head: 3/4 view, beak to the viewer's left. Loose tufts on the crown, a heavy
// double lid over a yellowed eye, a wrinkle under it, and a chipped beak tip.
const OG_HEAD = [
  '..................A..AB........',
  '.................AB.AAB........',
  '..............AAAAAAAAAB.......',
  '............AAAAAAAAAAAAB......',
  '...........AAAAAAAAAAAAAABB....',
  '..........AAAAAAAAAAAAAAAABB...',
  '..........AAABBBBBBAAAAAAAABB..',
  '.........AACCCCCCCCAAAAAAAABB..',
  '.........AoooooooooAAAAAAAABB..',
  '.........AoYYwkkYYoAAAAAAAABB..',
  '.........AoYYkkkYYoAAAAAAAABB..',
  '.........AAoooooooAAAAAAAAABB..',
  '.......OOOABCCCCBAAAAAAAAAABB..',
  '.....OOOOOOAAAAAAAAAAAAAAABB...',
  '...OOOOOOOOOAAAAAAAAAAAAABB....',
  '..O..oOOOOOOOAAAAAAAAAAABB.....',
  '..RooooooooooBAAAAAAAAABB......',
  '...RRRRRRRRRRBAAAAAAAABB.......',
  '.....rrrrrrrrBAAAAAAABB........',
];

// Neck + chest silhouette. S-neck: back, then forward into a squared chest.
const OG_BODY_KEYS = [
  [16, 29, 41],
  [22, 31, 43],
  [28, 33, 44],
  [34, 32, 43],
  [39, 28, 40],
  [43, 24, 45],
  [45, 19, 50],
  [47, 16, 54],
  [51, 14, 57],
  [62, 13, 58],
  [67, 14, 58],
  [71, 16, 56],
  [72, 18, 54],
];

const bodyRows = () => {
  let b = keyShape(OG_BODY_KEYS, 'A', W);
  b = rim(b, { A: 'B' }, 4);
  b = rim(b, { B: 'C' }, 1);
  b = b.map((r, y) => (y >= 67 ? r.replace(/A/g, 'B') : r));
  b = b.map((r, y) => (y >= 71 ? r.replace(/B/g, 'C') : r));
  // weathered chest feathers: stepped chevron scallops and a few ragged notches
  const V = ['B....B', '.B..B.', '..BB..'];
  b = stamp(b, V, 22, 52);
  b = stamp(b, V, 30, 56);
  b = stamp(b, V, 21, 60);
  b = stamp(b, ['B...B', '.BBB.'], 34, 63);
  b = stamp(b, V, 42, 51);
  b = stamp(b, ['B...B', '.BBB.'], 26, 48);
  b = stamp(b, ['B..B', '.BB.'], 33, 40);
  // bread-crumb crust stuck to the chest like barnacles
  b = stamp(b, ['.q.', 'qQq', '.q.'], 27, 49);
  b = stamp(b, ['Qq', 'q.'], 38, 54);
  b = stamp(b, ['.Q', 'Qq'], 24, 65);
  b = stamp(b, ['q'], 31, 51);
  b = stamp(b, ['Q'], 44, 60);
  // notches in the silhouette and loose tufts
  const cut = (x, y) => { b[y] = b[y].slice(0, x) + '.' + b[y].slice(x + 1); };
  cut(13, 57); cut(13, 58); cut(14, 57);
  cut(14, 64); cut(13, 64);
  cut(58, 54); cut(58, 55); cut(57, 54);
  cut(43, 31); cut(43, 32);
  cut(28, 39);
  b = stamp(b, ['B', 'BC'], 44, 27);
  b = stamp(b, ['C.', 'BC'], 57, 60);
  b = stamp(b, ['A', 'AB'], 11, 52);
  b = stamp(b, ['A.', 'AA'], 15, 46);
  return b;
};

// Raised half-spread wing: an arch from shoulder up to the wrist and down to
// the tip, long flight feathers hanging from it like cathedral organ pipes.
const wingRows = side => {
  const ww = 26, fw = 4;
  const top = u => (u <= 11 ? Math.round(34 - u * 34 / 11) : Math.round((u - 11) * 2.2));
  const lost = u => (side === 'left' && Math.floor(u / fw) === 4 ? 7 : 0);   // one feather long gone
  const bot = u => 46 + Math.round(u * 0.3) - (fw - 1 - (u % fw)) - lost(u);
  const rows = canvas(ww, 56).map(r => r.split(''));
  for (let x = 0; x < ww; x++) {
    const u = side === 'right' ? x : ww - 1 - x;
    const t = top(u), b = bot(u), cov = u <= 11 ? 6 : 4;
    for (let y = t; y <= b; y++) {
      const d = y - t;
      let ch;
      const cv = cov + (u % fw < 2 ? 0 : 1);           // stepped covert scallops
      if (d < cv) ch = d < 2 ? 'A' : (d < cv - 1 ? 'B' : 'C');
      else if (d === cv) ch = 'o';
      else if (u % fw === 0) ch = 'o';
      else if (u % fw === (side === 'right' ? 3 : 1)) ch = side === 'right' ? 'G' : 'F';
      else if (y === b) ch = side === 'right' ? 'G' : 'F';
      else if (d < cov + 4) ch = 'E';
      else ch = side === 'right' ? 'F' : (u % fw === 2 ? 'E' : 'F');
      rows[y][x] = ch;
    }
  }
  return rows.map(r => r.join(''));
};

// Old moldy ceremonial loaf with scored top.
const OG_LOAF = [
  '.....QQQQQQQQQ.....',
  '...QQQQQqQQQQqQQ...',
  '..QQMMQqQQQQqQQQQ..',
  '.QQMmMqQQQQqQQQQqQ.',
  'QQQQMqQQQQqQQQMMQqQ',
  'qQQQqQQQQqQQQMmmMqq',
  'qqQqQQQQqQQQQQMMqqq',
  '.qqqqqqqqqqqqqqqqq.',
  '..ZZZZZZZZZZZZZZZ..',
];

// Twig nest: a woven bowl (herringbone twigs) with stray sticks poking out.
const OG_NEST = (() => {
  const spans = [[4, 65], [2, 67], [1, 68], [0, 69], [0, 69], [0, 69], [1, 68], [2, 67], [4, 65], [7, 62], [11, 58]];
  const rows = spans.map(([a, b], y) => {
    let r = '.'.repeat(a);
    for (let x = a; x <= b; x++) {
      const dir = Math.floor(y / 3) % 2 ? 1 : -1;
      const seam = ((x + dir * y) % 4 + 4) % 4 === 0;
      if (y === 0) r += seam ? 'N' : 'H';
      else if (y >= 9) r += seam ? 'X' : 'n';
      else if (y >= 6) r += seam ? 'n' : (x > b - 8 ? 'n' : 'N');
      else r += seam ? 'n' : (x > b - 6 ? 'N' : (y === 1 && x % 3 ? 'H' : 'N'));
    }
    return r;
  });
  // stray twigs sticking out of the rim, stepped diagonals
  const strays = canvas(70, 3);
  return pad(stamp(stamp(stamp(stamp(stamp(strays.concat(rows),
    ['H..', '.N.', '..N'], 3, 0),
    ['..H', '.N.', 'N..'], 64, 0),
    ['.H', 'N.'], 22, 1),
    ['H.', '.N'], 47, 1),
    ['H', 'N'], 35, 1));
})();

// Webbed feet gripping the nest rim.
const OG_FOOT = [
  '..RRr..',
  '.ORRRr.',
  'ORoRoRr',
];

const buildBattle = () => {
  let c = canvas(W, 92);
  c = stamp(c, wingRows('right'), 52, 10);          // far wing, viewer's right
  c = stamp(c, wingRows('left'), 28 - 25, 10);       // near wing, viewer's left
  c = stampInked(c, shift(bodyRows(), X0), 0, 0);
  c = stamp(c, OG_HEAD, 14 + X0, 0);
  c = stamp(c, OG_NEST, 5, 65);
  c = stamp(c, OG_FOOT, 27, 66);
  c = stamp(c, OG_FOOT, 45, 66);
  c = stamp(c, OG_LOAF, 9, 64);
  return trimTop(pad(c)).filter((r, i, a) => i < a.length - 1 || !/^\.*$/.test(r));
};

const OG_BATTLE = (() => { let b = buildBattle(); while (/^\.*$/.test(b[b.length - 1])) b = b.slice(0, -1); return b; })();

// ------------------------------------------------------------ overworld
// Facing right: weathered tail at the back, near wing raised like a sail with
// stepped tips, towering S-neck, ancient head with a heavy lid and chipped beak.
const OG_OW_A = pad([
  '...................A.A........',
  '..................AABA........',
  '................AAAAAAAB......',
  '...............AAAAAAAAAB.....',
  '...............AAAACCCCAB.....',
  '...............AAAAAooooAOOO..',
  '...............BAAAAAYkoAOOOOO',
  '...............BAAAAAAAAoooo.O',
  '................BAAAAAAAARRRr.',
  '.................BAAAAB..rr...',
  '..................AAAB........',
  '.................AAAB.........',
  '....G...........AAAB..........',
  '....GG.G.......AAABB..........',
  '...GFG.GG.G....AAAB...........',
  '...GFoGFG.GG...AAAAB..........',
  '..GFFoFFoGFG...AAAAB..........',
  '..GFEoFEoFFoG..AAAAAB.........',
  'C.FEEoEEoEFoGG.AAAAAB.........',
  'CBFEEoEEoEEoFGAAAAAAAB........',
  'BBBAEEEEoEEoFAAAAAAAAAB.......',
  'CBBAAAEEEEEoAAAAAAAAAAAB......',
  '.CBAAAAAAoooAAAAAAAAAAAB......',
  '.CBBAAAAAAAAAAAAAAAqQAAB......',
  '..CBBAAAAAAAAAAAAAAAqAAB......',
  '..CCBBBAAAAAAAAAAAAAAABB......',
  '...CCBBBBBBBBBBBBBBBBBB.......',
  '....CCCCBBBBBBBBBBBBBCC.......',
  '......CCCCCCCCCCCCCCC.........',
  '.........R.......R............',
  '........RR......RR............',
  '.......RRr.....RRr............',
]);
// Frame B: the neck sways back a pixel, wing tips and tail ruffle, feet swap.
const OG_OW_B = patch(OG_OW_A.map((r, i) => (i < 12 ? r.slice(1) + '.' : r)), {
  12: '................AAAB..........',
  13: '....G..G.......AAABB..........',
  14: '...GG..GG.G....AAAB...........',
  18: 'B.FEEoEEoEFoGG.AAAAAB.........',
  19: 'CCFEEoEEoEEoFGAAAAAAAB........',
  29: '..........R.....R.............',
  30: '.........RR....RR.............',
  31: '........RRr...RRr.............',
});

export const BONUS_OGOOSE = {
  ogoose: {
    colors: OG_C,
    ow: [OG_OW_A, OG_OW_B],
    battle: OG_BATTLE,
  },
};

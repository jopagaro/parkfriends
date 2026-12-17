// villain_thorne enemies (see enemies.js for the def format, kit.js for helpers).
import { mirror, patch, stamp, lift, hflip, recolor, shift, rim } from './kit.js';

// ============================================================ CHIEF THORNE
// Corrupt Chief Park Ranger (boss). Stiff chocolate campaign hat with a
// pinched Montana peak, mirrored aviators he never takes off, graying
// sideburns, square jaw, one-sided smirk. Crisp khaki shirt with ironed
// creases, forest-green epaulettes / tie / pants, big gold CHIEF star,
// black name bar, polished boots. One fist on his hip, the other holding
// the clipboard with the park's sale papers (red APPROVED stamp).
// Reads apart from Bev: darker hat, darker greens, khaki not olive, lighter skin.
const THORNE_C = {
  U: '#946238', u: '#704628', v: '#4e3020',   // hat crown (light/mid/dark)
  H: '#a06c40', h: '#784c2c', j: '#4e3020',   // hat brim
  L: '#2e2430',                               // leather hat band
  S: '#ffd4ac', s: '#f0b48c', t: '#c88060',   // skin
  G: '#e4e2ee', g: '#a8a6bc', q: '#6e6a88',   // graying hair
  n: '#26306a', N: '#4a64c8', m: '#9ad0f4',   // mirrored lenses
  Y: '#f6d84a', y: '#c8962a', Z: '#fff09a',   // polished gold
  A: '#7a8650', C: '#5e6a3c', c: '#4e5a32', x: '#36402a', // dark olive shirt (matches NAMED_LOOKS.thorne #4e5a32)
  E: '#3f7a4e', e: '#2f5a3a', f: '#1f3a28',   // forest green (epaulettes, tie)
  I: '#3e4430', J: '#2e3424', i: '#1e2218',   // near-black olive pants (matches #2e3424)
  B: '#3a3448', b: '#8a88a6', D: '#221a2c',   // black boots / belt
  P: '#b07a44', p: '#7a4e2e',                 // clipboard board
  W: '#fbeec8', l: '#b4b2c8', R: '#d84850',   // paper, lines, red stamp
};

// Left half (22 cols -> 44 wide), no arms (stamped separately).
const THORNE_HALF = [
  '...................UU.', // 0  pinched peak (two lobes)
  '..................UUUv',
  '.................uUUUv',
  '.................uuUUv',
  '................uuuUUv',
  '................uuuUUu', // 5
  '...............uuuuUUu',
  '...............uuuuuUu',
  '..............LLLLLLLL', //    leather band
  '....HHHHHHHHHHHHHHHHHH', //    flat brim
  '..hhhhhhhhhhhhhhhhhhhh', // 10
  '............GGtttttttt', //    brim shadow
  '............GSSSssssss',
  '............GyyyyyyyyY', //    aviator bar
  '...........sGsnnnnnnnS',
  '...........tgsnnnnnnNs', // 15
  '...........sgssNNNNNNs',
  '............gsssmmmmss',
  '............gsssssssss',
  '............gSssssssss',
  '............ssssssssss', // 20
  '............ssssssssss',
  '............ssssssssss',
  '............ssssssssss',
  '.............sssssssss', //    square chin
  '...........ACCCCCAttee', // 25 collar + tie knot
  '........EEEEECCCCCAAeE', //    epaulettes
  '........EEEEECCCCCCAAE',
  '........CCCCCxCCCCCCAE', //    ironed crease
  '........CCCCCxCCCCCCCE',
  '........CCCCCxCCCCCCCE', // 30
  '........CCCCCxCCCCCCCE',
  '........CCcccccccCCCCE', //    pocket flap
  '........CCcccYcccCCCCE',
  '........CCxxxxxxxCCCCE',
  '........CCCCCxCCCCCCCE', // 35
  '........CCCCCxCCCCCCCE',
  '........CCCCCxCCCCCCCe',
  '.........CcccccccCCCCe',
  '.........CCCCxCCCCCCCC',
  '.........CCCCxCCCCCCCC', // 40
  '.........CCCCxCCCCCCCC',
  '.........DDDDDDDDDDDDD', //    belt
  '.........DDDDDDDDDDDDD',
  '..........JJJJJJJJJJJJ',
  '..........JJJJIJJJJJJJ', // 45 pant crease
  '..........JJJJIJJJJJJJ',
  '..........JJJJIJJJJi..',
  '..........JJJJIJJJJi..',
  '..........JJJJIJJJJi..',
  '..........JJJJIJJJJi..', // 50
  '..........JJJJIJJJJi..',
  '..........JJJJIJJJJi..',
  '.........BbbBBBBBBBD..', //    polished boots
  '........BBBBBBBBBBBD..',
  '........DDDDDDDDDDDD..', // 55
];

// Viewer-left arm: hand gripping the clipboard of sale papers at his hip.
const THORNE_ARM_L = [
  '.....CCC..',
  '....ACCCo.',
  '....ACCCo.',
  '...ACCCCo.',
  '...ACCCCo.',
  '...ACCCco.',
  '...ACCCco.',
  '...ACCCco.',
  '...gGGg...',
  'pPPgqgPPP.',
  'PWWWWWWWWp',
  'PWllllllWp',
  'PWWWWWWWWp',
  'PWllllWWSS',
  'PWWWWWWSSs',
  'PWRRRRWWts',
  'PWRWWRWWWp',
  'PWRRRRWWWp',
  'PWWWWWWWWp',
  'PWlllllWWp',
  'PWWWWWWWWp',
  'pppppppppp',
];
// Viewer-right arm: fist planted on his hip, elbow out.
const THORNE_ARM_R = [
  '..cCc.....',
  '.oCCCc....',
  '.oCCCcc...',
  '..oCCCcc..',
  '...CCCCcc.',
  '...CCCCccx',
  '....CCCccx',
  '....CCCccx',
  '....cCCccx',
  '...cCCccx.',
  '..cCCccx..',
  '.cCCccx...',
  'xxxxxx....',
  'sSSst.....',
  'Sssst.....',
  'ttttt.....',
];
const THORNE_STAR = [
  '...Z...',
  'ZZZYYyy',
  '.ZYYYy.',
  '.YYyYy.',
  '.Y...y.',
];
const THORNE_SMIRK = [
  '.......ot',
  'ooooooo..',
  '.ttttt...',
];

const THORNE_BATTLE = (() => {
  let r = mirror(THORNE_HALF, { U: 'u', u: 'v', S: 's', A: 'C', G: 'g', E: 'e', e: 'f' });
  r = rim(r, { C: 'c', c: 'x', s: 't', e: 'f', E: 'e', J: 'i', g: 'q', G: 'g', h: 'j', H: 'h', u: 'v', U: 'u', B: 'D' }, 2);
  r = stamp(r, THORNE_ARM_L, 0, 26);
  r = stamp(r, THORNE_ARM_R, 34, 26);
  r = stamp(r, THORNE_STAR, 24, 27);
  r = stamp(r, ['DwDwwD'], 12, 30);                 // name bar
  r = stamp(r, ['Y'], 12, 26); r = stamp(r, ['y'], 31, 26); // epaulette buttons
  r = stamp(r, ['ZYYy', 'Yyyy'], 20, 42);           // belt buckle
  r = stamp(r, ['..wm', '.w..', 'w...'], 17, 14);  // diagonal lens glint
  r = stamp(r, ['w.', '.m'], 28, 14);
  r = stamp(r, ['ggggq'], 24, 12);                  // one raised brow
  r = stamp(r, ['St', 'St', 'tt'], 21, 18);         // nose
  r = stamp(r, THORNE_SMIRK, 18, 21);
  return r;
})();

// Overworld: facing right, clipboard tucked under the arm. 18 x 24.
const THORNE_OW_A = [
  '........Uv........',
  '.......UUvv.......',
  '......uUUuvv......',
  '......LLLLLLL.....',
  '..HHHHHHHHHHHHHHH.',
  '.hhhhhhhhhhhhhhhhj',
  '.....gGtttttttt...',
  '.....gGsyyyyyyyY..',
  '.....gtssSnnnnnS..',
  '.....gtsssnwNNNs..',
  '.....gsssssNmmmss.',
  '......sssssssoost.',
  '......tsssssssst..',
  '.......CCtttEc....',
  '.....CCeeeCCEYc...',
  '...ggPPCCCCPEcc...',
  '..PWWWWCCCCWEcc...',
  '..PWlllCCCCWEcc...',
  '..PWWWWcCCcWEc....',
  '..pppppSSsspEc....',
  '.....DDDDDDYDD....',
  '......JJJIJJJJi...',
  '......JJJI.JJJi...',
  '.....BBBBD.BBBBD..',
];
const THORNE_OW_B = patch(THORNE_OW_A, {
  21: '......JJJIJJJi....',
  22: '.......JJIJJi.....',
  23: '......BBBBBBD.....',
});

export const VILLAIN_THORNE = {
  chief_thorne: {
    colors: THORNE_C,
    ow: [THORNE_OW_A, lift(THORNE_OW_B, 3)],
    battle: THORNE_BATTLE,
  },
};

// park_critters enemies (see enemies.js for the def format, kit.js for helpers).
import { mirror, patch, stamp, lift, hflip, recolor, shift, rim } from './kit.js';

// Square off rows after stamps that poke past the right edge.
const pad = rows => { const w = Math.max(...rows.map(r => r.length)); return rows.map(r => r.padEnd(w, '.')); };
const blank = (w, h) => Array.from({ length: h }, () => '.'.repeat(w));

// ------------------------------------------------------------ wasp
// Angry Wasp: striped abdomen + stinger, pale wings, V brows, tiny fists.
const WASP_C = {
  L: '#fff09a', Y: '#f2d24a', y: '#c89a28',   // yellow, light -> shade
  D: '#3e3050', d: '#2b1d3a',                 // black stripes / thorax
  V: '#e6f6ff', v: '#b8ccff',                 // wings (pale blue-white) + veins
  S: '#8a88a6',                               // stinger
};

const WASP_OW_A = [
  '..VVV.......',
  '.VVVVv......',
  '.VVVVv..DDD.',
  '..VVvDDDDDDD',
  '.LDYD.DYYwoY',
  'SYDYDyDYYwkY',
  '.yDyD.DyYooY',
  '......D.yyyY',
  '.....D.Y....',
  '............',
];
// Frame B: wings sweep down over the abdomen, body bobs up 1px.
const WASP_OW_B = [
  '............',
  '............',
  '........DDD.',
  '..VVVDDDDDDD',
  'VVVVvVDYYwoY',
  'SVVVvyDYYwkY',
  '.yDyD.DyYooY',
  '......D.yyyY',
  '.....D.Y....',
  '............',
  '............',
];

const WASP_BATTLE_HALF = [
  '......DD.......',
  '.......DD......',
  '........DD.....',
  '.........D.....',
  '.VVVV....DDDDDD',
  'VVVVVV..DDDDDDD',
  'VVvVVVV.YooYYYY',
  'VVVvVVVVYYYoooY',
  '.VVVvVVVYwwkwYY',
  '..VVVvVVYwwkkYY',
  '...VVVvVyYYYYYY',
  '....VVVVVyYoooo',
  '..VVVVVVVVyowow',
  '.VVvVVVVV.yoooo',
  '..VVvVVV..DDDDD',
  '...VVVvV.DDYDDD',
  '....VVV..DDDDDD',
  '..........DDDDD',
  '............DDD',
  '...........LYYY',
  '..........LYYYY',
  '..........DDDDD',
  '..........DDDDD',
  '..........LYYYY',
  '..........YYYYY',
  '...........DDDD',
  '...........DDDD',
  '............YYY',
  '............yYY',
  '.............DD',
  '..............S',
  '..............S',
];
// Asymmetric extras: one fist raised and shaking, a kinked antenna.
const WASP_FIST_L = [
  '.LYY.',
  'LYoYy',
  'YoYyy',
  '.yyy.',
  '..D..',
  '..DD.',
  '...DD',
];
const WASP_FIST_R = [
  'DD...',
  '.DD..',
  '.LYY.',
  'LYoYy',
  '.yyy.',
];

// ------------------------------------------------------------ bush
// Reorganized Bush: a walking shrub of leaf clusters, eyes in the gap.
const BUSH_C = {
  L: '#a8e27a', G: '#72c65c', g: '#46a04c', d: '#2f7a42', D: '#1f5a3a',  // leaves
  T: '#94603e', t: '#6e4230',                                            // twigs
  E: '#c4ef8c',                                                          // trimmed top face
};

const BUSH_OW_A = [
  '........G.....',
  '.EEEE..LGG.G..',
  '.GGGg.LGGGgGG.',
  '.GGGgLGGGGGgG.',
  'LGGGgGGGgGGggG',
  '.GGGgdGGGggdg.',
  'LGgdDDDDDDDdGG',
  'GGgDDDwwDwwDgg',
  '.GgDDDwkDwkdg.',
  'LGGgdGGgdGGGgG',
  '.gGGgdgGGgdggg',
  '..gd.dgd.dgd..',
  '....T....T....',
  '...tT...tT....',
];
// Frame B: one twig leg steps forward, leaves sway.
const BUSH_OW_B = patch(BUSH_OW_A, {
  0: '.........G....',
  1: '.EEEE..LGGG.G.',
  12: '.....T..T.....',
  13: '....tT..tT....',
});

const LEAF_BIG = [
  '....L.G....',
  '..LLGGGG.G.',
  '.LGGGGGGGG.',
  'LGGGGGGGGgG',
  '.GGGGGGGggg',
  'GGGGGGGgggd',
  '.gGGgggggd.',
  '..dgd.dgd..',
];
const LEAF_SM = [
  '..L.G..',
  '.LGGGG.',
  'LGGGGgG',
  'GGGGggg',
  '.gGggd.',
  '..d.d..',
];
const BUSH_GAP = [
  '...DDDDDDDDDD...',
  '.DDDDDDDDDDDDDD.',
  'DDDwwkDDDDDwwkDD',
  'DDDwkkDDDDDDDDDD',
  '.DDDDDDDDDDDDDD.',
  '...DDDDDDDDDD...',
];
const BUSH_CUBE = [
  'EEEEEEEEEE',
  'EEEEEEEEEE',
  'GGGGGGGGGg',
  'GGGGGGGGGg',
  'GGGGGGGGGg',
  'GGGGGGGGGg',
  'gggggggggd',
];
const BUSH_LEGS = [
  '.....T..........T.....',
  '.....T..........T.....',
  '.....tT........tT.....',
  '......T........T......',
  '......T........T......',
  '...TTtT.....TTtT......',
];
let bushB = blank(38, 40);
bushB = stamp(bushB, LEAF_BIG, 14, 0);
bushB = stamp(bushB, LEAF_SM, 25, 3);
bushB = stamp(bushB, LEAF_BIG, 22, 6);
bushB = stamp(bushB, LEAF_BIG, 2, 10);
bushB = stamp(bushB, LEAF_BIG, 12, 7);
bushB = stamp(bushB, LEAF_BIG, 26, 13);
bushB = stamp(bushB, LEAF_BIG, 0, 18);
bushB = stamp(bushB, LEAF_BIG, 10, 16);
bushB = stamp(bushB, LEAF_BIG, 20, 17);
bushB = stamp(bushB, LEAF_SM, 30, 21);
bushB = stamp(bushB, BUSH_GAP, 11, 14);
bushB = stamp(bushB, LEAF_BIG, 4, 24);
bushB = stamp(bushB, LEAF_BIG, 14, 25);
bushB = stamp(bushB, LEAF_BIG, 23, 24);
bushB = stamp(bushB, BUSH_CUBE, 3, 7);
bushB = stamp(bushB, BUSH_LEGS, 8, 32);
const BUSH_BATTLE = rim(bushB.filter(r => /[^.]/.test(r)), { G: 'g', L: 'G', g: 'd' }, 2);

// ------------------------------------------------------------ frisbee
// Feral Frisbee: a tilted red disc with angry eyes, a toothy rim grin,
// a bite out of its edge and speed lines trailing behind.
const FRIS_C = {
  L: '#ffb468', A: '#f06844', B: '#c04440',   // top face: lip/ridge light, mid, ridge shade
  R: '#d0444a', r: '#a02e3e', q: '#741e36',   // rim band, light -> shade
  G: '#ffe2b0',                               // glint edge
  M: '#fbeec8',                               // speed lines
};

// Overworld: flat disc (lip, ring, V brows, 2px eyes, teeth on the rim),
// hovering 2px off the ground; frames tilt the disc one way then the other.
const FRIS_OW = [
  '...LLLLLLLL...',
  '.LLAoAAAAoA.B.',
  'LAAAAoAAoAAABB',
  'LABAwkAAkwABBq',
  'RLABBBBBBBBAqq',
  '.RRowowowowoq.',
  '...RRrrrrrq...',
];
// Raise columns [c0, c1) by 1px; adds a row on top, keeps 2 hover rows below.
const tilt = (rows, c0, c1) => {
  const w = rows[0].length, out = ['.'.repeat(w), ...rows, '.'.repeat(w)].map(r => r.split(''));
  for (let y = 0; y < out.length - 1; y++) for (let x = c0; x < c1; x++) out[y][x] = out[y + 1][x];
  return [...out.map(r => r.join('')), '.'.repeat(w)];
};
const FRIS_OW_A = tilt(FRIS_OW, 7, 14);   // leading edge up
const FRIS_OW_B = tilt(FRIS_OW, 0, 7);    // trailing edge up

const FRIS_BATTLE = pad([
  '.......................LLLLLBB............',
  '...................LLLLAAAAAAB............',
  '................LLLAAAAAAAAAABBBBBB.......',
  '..............wwAAAAAAAALLLLLAAAAABB......',
  '............wwAAAAAALLLLBBBBBLLLLAABBBBB..',
  '..........GwLAAAAALLBBBBAAAAABBBBLAAAAAAB.',
  '...........LAAAALLBBAAAAAAAAAAooABLLAAAAB.',
  '..........LAAAALooAAAAAAAAAAoooAAABLAAAAAB',
  'MMMMM....LAAAALBAoooAAAAAAoowwwAAAABLAAAAB',
  '.........LAAAALBAwwwooAAAAAkkwwAAAALBAAAAB',
  '........LAAAALBAAwwkkAAAAAAkkwAAAAALBAAAAB',
  '........LAAAALBAAAwkkAAAAAAAAAAAAAALBAAAAB',
  '........LAAAALLAAAAAAAAAAAAAAAAAAALBAAAABq',
  'MMMMM...LAAAABLAAAAAAAAAAAAAAAAAALLBAAAABq',
  '........LAAAAABLAAAAAAAAAAAAAAAALBBAAAABqq',
  '.........LAAAAABLLAAAAAAAAAAALLLBAAAAABqqq',
  '........RLAAAAAABBLLLLLLLLLLLBBBAAAAABqqqq',
  '.........RLAAAAAAABBBBBBBBBBBAAAAAABBqqqq.',
  '.MMMM....RRLLAAAAAAAAAAAAAAAAAAAABBrrqqqq.',
  '.........RRRRLLAAAAAAAAAAAAAAAABBorrrqqq..',
  '..........RRRRRBBBBBAAAAAABBBBBrrorrrqq...',
  '...........RRRRoRRRRBBBBBBrrrrrowrrrr.....',
  '............RRRoowwoRRrrrrwwoww##rrr......',
  '..............RR##w#wwowwo#w##wrrr........',
  '................RRRR#w##w#rrrrr...........',
  '.....................Rrrrr................',
]);

export const PARK_CRITTERS = {
  wasp: {
    colors: WASP_C,
    ow: [WASP_OW_A, WASP_OW_B],
    battle: pad(stamp(stamp(stamp(rim(mirror(WASP_BATTLE_HALF), { Y: 'y', V: 'v', L: 'Y' }, 2),
      WASP_FIST_L, 3, 12), WASP_FIST_R, 21, 15), ['..DD', '.D..', '.D..', 'D...'], 18, 0)),
  },
  bush: {
    colors: BUSH_C,
    ow: [BUSH_OW_A, BUSH_OW_B],
    battle: pad(BUSH_BATTLE),
  },
  frisbee: {
    colors: FRIS_C,
    ow: [FRIS_OW_A, FRIS_OW_B],
    battle: FRIS_BATTLE,
  },
};

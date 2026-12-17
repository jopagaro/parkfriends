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
  '..VVV......D',
  '.VVVVv....D.',
  '.VVVVv..LYY.',
  '..VVvDDLoYYY',
  '.YDYYDDYYooY',
  'YDYDYDYYYwkY',
  'yDyDyDDyYooY',
  'SDyy.D.Y.Y..',
  '............',
];
const WASP_OW_B = [
  '...........D',
  '..........D.',
  '...VVv..LYY.',
  '.VVVVDDLoYYY',
  'VVVVvDDYYooY',
  'YDYDYDYYYwkY',
  'yDyDyDDyYooY',
  'SDyy.D.Y.Y..',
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
  '..VVVVVVVyYowow',
  '.VVvVVVVDDyoooo',
  '..VVvVVDDDDDYDD',
  '...VVVvYDDDDDYD',
  '....VYoYDDDDDDD',
  '......YoY...DDD',
  '...........YYYY',
  '.........LYYYYY',
  '........LYYYYYY',
  '........DDDDDDD',
  '........DDDDDDD',
  '........LYYYYYY',
  '........YYYYYYY',
  '.........DDDDDD',
  '.........DDDDDD',
  '..........YYYYY',
  '...........YYYY',
  '............DDD',
  '.............SS',
  '..............S',
];

// ------------------------------------------------------------ bush
// Reorganized Bush: a walking shrub of leaf clusters, eyes in the gap.
const BUSH_C = {
  L: '#a8e27a', G: '#72c65c', g: '#46a04c', d: '#2f7a42', D: '#1f5a3a',  // leaves
  T: '#94603e', t: '#6e4230',                                            // twigs
  E: '#c4ef8c',                                                          // trimmed top face
};

const BUSH_OW_A = [
  '.......L...G..',
  '......LGG.GG..',
  'EEEEE.GGgGGgG.',
  'LGGGGLGgggGgGG',
  'GGGGGGgdGGLGgg',
  'GGGGgdGGGGGGgG',
  'GGGgdDDDDDDDgG',
  'GGGgDwkDDwkDgg',
  'gGGgDDDDDDDdgG',
  'gggGdGGgGGGggg',
  'gggGGgGgggGgg.',
  '.gg.ggg.ggg.g.',
  '....T....T....',
  '...tT...tT....',
];
const BUSH_OW_B = [
  '.......L...G..',
  '......LGG.GG..',
  'EEEEE.GGgGGgG.',
  'LGGGGLGgggGgGG',
  'GGGGGGgdGGLGgg',
  'GGGGgdGGGGGGgG',
  'GGGgdDDDDDDDgG',
  'GGGgDwkDDwkDgg',
  'gGGgDDDDDDDdgG',
  'gggGdGGgGGGggg',
  'gggGGgGgggGgg.',
  '.gg.ggg.ggg.g.',
  '.....T..T.....',
  '....tT..tT....',
];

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
  'DDDwwkDDDDwwkDDD',
  'DDDwwkDDDDwwkDDD',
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
bushB = stamp(bushB, BUSH_CUBE, 2, 4);
bushB = stamp(bushB, BUSH_LEGS, 8, 32);
const BUSH_BATTLE = rim(bushB.filter(r => /[^.]/.test(r)), { G: 'g', L: 'G', g: 'd' }, 2);

// ------------------------------------------------------------ frisbee
// Feral Frisbee: a tilted red disc with angry eyes, a toothy rim grin,
// a bite out of its edge and speed lines trailing behind.
const FRIS_C = {
  L: '#f8b860', A: '#e8604a', B: '#b83c44',   // top face light / mid / shade
  R: '#d84850', r: '#9c2c3c', q: '#6e1e34',   // rim
  M: '#fbeec8',                               // speed lines
};

const FRIS_OW_A = [
  '........LLL..',
  '....LLLAAAA..',
  '.LLAoAAAoAAq.',
  'LAAwkAAAkwABq',
  'RAAAAAAAABBq.',
  'RRowowowowq..',
  '..Rrrrrr.....',
  '.............',
  '.............',
];
const FRIS_OW_B = [
  '..LLL........',
  '..LLLLAAAA...',
  '.LLoAAAoAAA..',
  'LAAwkAAAkwAB.',
  'RLAAAAAAABBBq',
  '.RRowowowowqq',
  '.....Rrrrrq..',
  '.............',
  '.............',
];

const FRIS_BATTLE = pad([
  '.....................LLLLLLLLLL..........',
  '.................LLLLLLLLLLLLLLLAA.......',
  '..............LLLLLLAAAAAAAAAAAAAAA......',
  '...........LLLLLLAAAAAAAAAAAAAAAAAA......',
  '..........LLLLAAAAAAAAAAAAAAAooAAqq......',
  '........LLLLAooAAAAAAAAAAAooooAAAAq......',
  'MMMM...LLLLAAAooooAAAAAAAAkkwwAAABq......',
  '......LLLLAAAAwwkkAAAAAAAAwkwwAAABAq.....',
  '......LLLAAABAwwkwAAAAAAAAAwwAAAABAAqqqq.',
  '.MMMMMLLLLAABAAAwwAAAAAAAAAAAAAAAABAABBBq.',
  '.....LLLLAABAAAAAAAAAAAAAAAAAAAABAABBBBq.',
  '.....LLLLAABAAAAAAAAAAAAAAAAAAABAABBBBqq.',
  'MMM..RLLAAABBAAAAAAAAAAAAAAAAABAABBBBqqq.',
  '.....RAAAAAABBAAAAAAAAAAAAABBAABBBBqqqq..',
  '.....RRAAAAAAAABBBAAAABBBBAABBBBBBqqqqq..',
  '.MMM.RRRAAAAAAAAAAAAAAAAABBBBBBqqqqqqq...',
  '......RRRRRAAAABBBBBBBBBBBBBrrqqqqqqq....',
  '......RRRRooooooooooooooooooooqqqqq......',
  '.......RRRwwowwowwowwowwowwowwqqqq.......',
  '........RR#o#####o####o####o#rq..........',
  '...........RRRRrrrrrrrrrrrrr.............',
  '..............Rrrrrrrrrr.................',
]);

export const PARK_CRITTERS = {
  wasp: {
    colors: WASP_C,
    ow: [WASP_OW_A, WASP_OW_B],
    battle: rim(mirror(WASP_BATTLE_HALF), { Y: 'y', V: 'v', L: 'Y' }, 2),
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

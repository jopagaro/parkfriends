// park_chief enemies (see enemies.js for the def format, kit.js for helpers).
import { mirror, patch, stamp, lift, hflip, recolor, shift, rim } from './kit.js';

// ============================================================ PIGEON CREW CHIEF
// Chapter 1 boss. Same plumage as the park pigeon (PIGEON_C in park.js), but
// a younger, leaner, scrappier bird than Big Sal: backwards red ball cap,
// thin gold chain with a little acorn charm, puffed chest, one wing on his
// hip and the stolen acorn clamped under the other like a trophy.
const CHIEF_C = {
  A: '#c4c2da', B: '#9896b6', C: '#6c6888',   // body grays, light -> dark
  N: '#4fae8e', n: '#7a58a4',                 // iridescent neck green / purple
  R: '#f08a3a', K: '#4e4460', b: '#ece8f4',   // eye, beak, cere
  F: '#e8788a', f: '#b84a6a',                 // feet
  Y: '#f6d84a', y: '#c8962a', Z: '#fff09a',   // gold chain
  H: '#f07a6a', Q: '#d84850', q: '#9c2c3c',   // red ball cap (palette red2/1/0)
  W: '#f2ead8',                               // snapback strap
  U: '#eaa860', u: '#c47a3c', v: '#8e4e2e',   // acorn nut
  T: '#a8845a', t: '#76583a', m: '#4e3a28',   // acorn cap
};

// Head + torso only (wings are stamped on separately so the two sides can
// do different things). Left half, mirrored; 14 cols -> 28 wide.
const CHIEF_HALF = [
  '.........QQQQq',
  '.......QHHQQQq',
  '......QHHHQQQq',
  '.....QHHQQQQQq',
  '.....QHQQQQQQq',
  '....QQQQQQQQQq',
  '....qqqqqqqqqq',
  '.....AAAAAAAAA',
  '.....AAAAAAAAA',
  '.....AAAAAAAAA',
  '.....AAAAAAAAA',
  '.....AAAAAAAAA',
  '.....AAAAAAAAA',
  '......AAAAAAAA',
  '......AAAAAAAA',
  '.......AAAAAAA',
  '......nNNNNNNN',
  '.....nnNNNNNNN',
  '....nnnnNNNNNN',
  '...nnnnnnnNNNN',
  '..BnnnnnnnnnNN',
  '.BBBBnnnnnnnnn',
  'BBBBAAAnnnnnnn',
  'BBBAAAAAAAnnnn',
  'BBBAAAAAAAAAAA',
  'BBAAAAAAAAAAAA',
  'BBAAAAAAAAAAAA',
  'BBAAAAAAAAAAAA',
  'BBAAAAAAAAAAAA',
  'BBAAAAAAAAAAAA',
  'BBBAAAAAAAAAAA',
  '.BBAAAAAAAAAAA',
  '.BBoAAAAAAAAAA',
  '..BBooAAAAAAAA',
  '..BBBBoooAAAAA',
  '...BBBBBBooooo',
  '...CBBBBBBBBBB',
  '...CBBBBBBBBBB',
  '....CBBBBBBBBB',
  '....CCBBBBBBBB',
  '.....CCBBBBBBB',
  '......CCCBBBBB',
  '.......CCCCCCC',
  '.........CC.CC',
];

let CHIEF_BATTLE = rim(mirror(CHIEF_HALF), { A: 'B', B: 'C', N: 'n', Q: 'q', H: 'Q' }, 3);
// widen the canvas: 7 cols each side for the wings, legs underneath
CHIEF_BATTLE = CHIEF_BATTLE.map(r => '.......' + r + '.........');
CHIEF_BATTLE = [...CHIEF_BATTLE, ...Array.from({ length: 8 }, () => '.'.repeat(44))];

// backwards cap: snapback opening + strap on the front, bill poking out
// the back toward the upper right, a little crooked
CHIEF_BATTLE = stamp(CHIEF_BATTLE, [
  '....qq....',
  '...oooo...',
  '..oBBBBo..',
  '.oBBBBBBo.',
  '.qWWWWWWq.',
], 16, 2);
// scrappy: a couple of head feathers sticking out from under the cap
CHIEF_BATTLE = stamp(CHIEF_BATTLE, ['A..', 'AAA', '.A.'], 9, 6);
// squatchee button on top
CHIEF_BATTLE = stamp(CHIEF_BATTLE, ['.qq.'], 18, 0);
CHIEF_BATTLE = stamp(CHIEF_BATTLE, [
  '..QQQQ..',
  'QQQQQQQQ',
  'qqqqqqqq',
  '..qqqq..',
], 31, 3);
// eyes: heavy smug lids, the left brow cocked a pixel higher
CHIEF_BATTLE = stamp(CHIEF_BATTLE, [
  'BBBBB............BBBB.',
  'ooooo............BBBB.',
  'RRkwR............oooo.',
  '.RRR.............RkwR.',
  '..................RR..',
], 11, 9);
// beak: cere lumps over a short bill
CHIEF_BATTLE = stamp(CHIEF_BATTLE, [
  '.bb.',
  'bbbb',
  'KKKK',
  '.KKK',
  '..K.',
], 19, 11);
// thin gold chain, sagging crooked, little acorn charm
CHIEF_BATTLE = stamp(CHIEF_BATTLE, [
  'Y....................Y',
  '.Yy................yY.',
  '...YyY..........YyY...',
  '......YyYyYyYyYy......',
  '............y.........',
  '...........yyy........',
  '...........YZY........',
  '............Y.........',
], 10, 20);
// right wing (viewer's right): planted on the hip, elbow cocked out
CHIEF_BATTLE = stamp(CHIEF_BATTLE, [
  '.BB...........',
  '.oBBB.........',
  '..oBBBB.......',
  '...oBBBBB.....',
  '....oBBBBB....',
  '.....oBBBBB...',
  '.......BBBBC..',
  '........BBBCC.',
  '........BBBCC.',
  '.......BBBCC..',
  '......BBBCC...',
  '.....BBBCC....',
  '....oBBCC.....',
  '...oBBCC......',
  '...oBCCCC.....',
  '...oCC.CC.C...',
  '....C...C.....',
], 29, 19);
// left wing (viewer's left): clamped down over the stolen acorn
CHIEF_BATTLE = stamp(CHIEF_BATTLE, [
  '........BBB.',
  '......BBAAAo',
  '....BBAAAABo',
  '...BAAAABBBo',
  '..BAAABBBBBo',
  '..BBBBBBBBBo',
  '.BCCCCBBBBBo',
  '.BBBBBBBBBBo',
  '.BBBBBBBBBo.',
  '.BCCCCCBBBo.',
  'BBBBBBBBBBo.',
  'BBBBBBBBBBo.',
  'CBBBBBBBBo..',
  'CCBBBBBBBo..',
  'CCCBBBBBo...',
  'CCCCBBBo....',
  '.CCCCCo.....',
  '.CCCCC......',
  '..CCCC......',
  '..CCC.......',
], 1, 19);
// the prize: a fat acorn tucked under the wing
CHIEF_BATTLE = stamp(CHIEF_BATTLE, [
  '....mt....',
  '..TTTTTt..',
  '.TtTTtTTt.',
  'TTTtTTtTtt',
  'tttttttttt',
  '.UUUUUuuv.',
  '.UZUUUuuv.',
  '.UUUUuuuv.',
  '.UUUUuuuv.',
  '..UUuuuv..',
  '..uuuuvv..',
  '...uuvv...',
  '....vv....',
], 6, 29);
// wingtip primaries cupped under the acorn, holding it up
CHIEF_BATTLE = stamp(CHIEF_BATTLE, [
  'CBBBBBo.....',
  '.CCBBBBBBo..',
  '..CCCCCCCCo.',
  '...C.CC.CC..',
], 3, 39);
// legs: wide cocky stance, one foot turned out
CHIEF_BATTLE = stamp(CHIEF_BATTLE, [
  '.FF.........FF.',
  '.Ff.........fF.',
  '.FF.........FF.',
  '.Ff.........fF.',
  '.Ff..........FF',
  'FFFF........FFFF',
  'F.F.F......F.F.F',
], 14, 44);
// trim the working margins: 41 x 51
CHIEF_BATTLE = CHIEF_BATTLE.slice(0, 51).map(r => r.slice(1, 42));

// Overworld: facing right, cap bill pointing back over the tail.
const CHIEF_OW_A = [
  '.........QQQ.....',
  '.......QHQQQQ....',
  '..qqqQQQQQQQq....',
  '.......AAAAAA....',
  '.......AAAoooA...',
  '.......AAAARkAb..',
  '.......AAAAAAKKK.',
  '........AAAAA....',
  '.......nNNNAA....',
  '......nNnNNNA....',
  '.....BnnYyYYAA...',
  '...BBBBBBBYAAAA..',
  '..BBBBoBBBAAAAA..',
  'CCBBBBBoTTtAAAA..',
  '.CCCBBBoUUuAAA...',
  '...CCCCCUuvAA....',
  '........F..F.....',
  '.......FF.FF.....',
];
const CHIEF_OW_B = patch(CHIEF_OW_A.map((r, i) => (i < 10 ? '.' + r.slice(0, -1) : r)), {
  16: '.........FF......',
  17: '........FF.......',
});

export const PARK_CHIEF = {
  crewchief: {
    colors: CHIEF_C,
    ow: [CHIEF_OW_A, CHIEF_OW_B],
    battle: CHIEF_BATTLE,
  },
};

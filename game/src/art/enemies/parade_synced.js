// parade_synced enemies (see enemies.js for the def format, kit.js for helpers).
// Bellwether Day parade, mid-Synergy Signal: townsfolk zoned out into a
// glassy-eyed corporate conga line. They wandered off without their clothes;
// cartoon censor bars (BASE '#') keep it a sitcom gag. Ken-doll bodies only.
import { mirror, patch, stamp, lift, hflip, recolor, shift, rim } from './kit.js';

// Right-pad every row to width w (so drafts never come out ragged).
const pad = (rows, w) => rows.map(r => r.padEnd(w, '.'));
// Stamp a list of [rows, dx, dy] layers in order.
const layers = (base, list) => list.reduce((acc, [rows, dx, dy]) => stamp(acc, rows, dx, dy), base);
// Left half + a different right half (mirrored), for asymmetric poses.
const join = (L, R) => L.map((r, i) => r + R[i].split('').reverse().join(''));

// Shared parade-human tones (office skin, so they match the Lumen staff).
const SKIN = { s: '#ffd4ac', S: '#eeac80' };
const GLASSY = { E: '#c4f2ea', e: '#8ad8cc' };   // flat pale-teal eyes, no pupils

// ------------------------------------------------------------ SYNCED CITIZEN
const SYNCED_C = {
  ...SKIN, ...GLASSY,
  h: '#8a6448', H: '#5c3e2c', g: '#c4bece',   // mousy hair, gray temples
  L: '#34a0a0', Y: '#fffdf4', y: '#c8c4d8', G: '#6ad4c8', // Lumen lanyard + badge
  J: '#fffdf4', j: '#d8d4e4', n: '#8a88a6',   // quarterly report, staple/text
  B: '#7a98ee', b: '#4a6ad0',                 // bar chart
};

const SYNCED_OW_A = pad([
  '....hhhhh......',
  '...hhhhhhhs....',
  '..hhhhhhssss...',
  '..ghhhssoooo...',
  '..gSssswEEeo...',
  '..sSssssoooss..',
  '...sssosssss...',
  '....sssowwwo...',
  '.....SSSooo....',
  '....ssLsss.....',
  '...ssssLssJJ...',
  '...ssssYYsJJn..',
  '...sossYGsJBs..',
  '...sossssJBBs..',
  '...ssoosssJj...',
  '....sssssss....',
  '...########....',
  '...########....',
  '....sss.sS.....',
  '....sss.sS.....',
  '...ssss.sSS....',
], 15);
const SYNCED_OW_B = lift(patch(SYNCED_OW_A, {
  18: '....ss.ssS.....',
  19: '...sss..sS.....',
  20: '...sss..ssSS...',
}), 3);

const SYNCED_HALF = [
  '................',
  '..........hhhhhh',
  '........hhhhhhhh',
  '.......hhhhhhhhh',
  '......hhhhhhhhhh',
  '......hhhhhhhsss',
  '......hhhhhsssss',
  '......ghhsssssss',
  '.....sghssssssss',
  '.....sSgssssssss',
  '.....sSsssssssss',
  '.....sSsssssssss',
  '.....Sssssssssss',
  '......ssssssssss',
  '......ssssssssss',
  '.......sssssssss',
  '.......sssssssss',
  '........ssssssss',
  '..........ssssss',
  '...........SSSSS',
  '...........sssss',
  '.......sssssssss',
  '.....sssssssssss',
  '....ssssssssssss',
  '...sssosssssssss',
  '..ssssosssssssss',
  '..ssssosssssssss',
  '..ssssosssssssss',
  '..ssssosssssssss',
  '..ssssosssssssss',
  '..ssssooooosssss',
  '..ssssssssssssss',
  '..SSSSSSSSssssss',
  '...ooooooossssss',
  '.......sssssssss',
  '.......sssssssss',
  '.......sssssssss',
  '......##########',
  '......##########',
  '......##########',
  '......##########',
  '........sssssss.',
  '........sssssss.',
  '........sssssss.',
  '.........ssssss.',
  '.......ssssssss.',
  '.......sosossss.',
];
// Blissful arched brows, heavy flat lids, glassy teal eyes (no pupils).
// The right eye droops one row lower: zoned out, not quite aligned.
const SYNCED_FACE = [
  '.ooo..........ooo.',
  '..................',
  '..ooo........ooo..',
  '.owEEo......ooooo.',
  '.oEEeo......owEeo.',
  '..ooo........ooo..',
  '........SS........',
  'o................o',
  '.oowwwwwwwwwwwwoo.',
  '...oooooooooooo...',
]
const SYNCED_LANYARD = [
  'L......L',
  'L......L',
  '.L....L.',
  '..L..L..',
  '.YYYYYy.',
  '.YGGGGy.',
  '.YYYYYy.',
];
const SYNCED_REPORT = [
  'nnJJJJJJJJJJJj',
  'JnJnnnnnnJJJJj',
  'JJJJJJJJJJJJJj',
  'JJJJJJJJJJBbJj',
  'JJJJJJJBbJBbJj',
  'JJJJBbJBbJBbJj',
  'JBbJBbJBbJBbJj',
  'JBbJBbJBbJBbJj',
  'JnnnnnnnnnnnJj',
  'JJJJJJJJJJJJJj',
  'jjjjjjjjjjjjjj',
];
// Hands pinching the report's sides, fingers curled over the front.
const SYNCED_HANDS = [
  'sss..........SSS',
  'soo..........ooS',
  'sss..........SSS',
  'soo..........ooS',
  'SSS..........SSS',
];
const SYNCED_BATTLE = (() => {
  let body = rim(mirror(SYNCED_HALF), { s: 'S', h: 'H', g: 'H' }, 2);
  body = recolor(body, { g: 'h' });
  body = layers(body, [
    [['hh', '.hh'], 12, 0],          // cowlick
    [SYNCED_FACE, 7, 7],
    [SYNCED_LANYARD, 12, 19],
    [SYNCED_REPORT, 9, 25],
    [SYNCED_HANDS, 7, 29],
  ]);
  return body;
})();

// ------------------------------------------------------------ SYNCED MANAGER
const SYNCBIG_C = {
  ...SKIN, ...GLASSY,
  h: '#6e4230', H: '#4a2c24',                 // combover strands
  R: '#d84850', r: '#9c2c3c',                 // the one item of clothing
  M: '#c4c2d4', m: '#6c6888', N: '#3e3c50',   // laser pointer: silver / gunmetal / lens
  Z: '#ff3c48', z: '#ffd0d6',                 // laser beam + dot, pale-pink hot core
};

// Arm raised up and FORWARD, clear of the face; pointer aimed at the sky.
const SYNCBIG_OW_A = pad([
  '....................Z',
  '...................M.',
  '................sss..',
  '.....hhhhh......ssS..',
  '...hhssshhh.....ssS..',
  '..hhssssssh......sS..',
  '..hsssoooos......sS..',
  '..sSssowEEo......sS..',
  '..sSsssooos......sS..',
  '..ssssssssso.....sS..',
  '...sssoooooo....ssS..',
  '....ssswwwsoo..ssS...',
  '....SSSSSSsssssSS....',
  '...ssRssssssssSS.....',
  '..sssRRsssssss.......',
  '..ssoRRssssssss......',
  '..ssoRRsssssssss.....',
  '..sssRsssssssssS.....',
  '..sssssssssssSSS.....',
  '...SSSSSSSSSSSS......',
  '...###########.......',
  '...###########.......',
  '....sssss.sSS........',
  '...ssssss.sSSS.......',
], 21);
const SYNCBIG_OW_B = lift(patch(SYNCBIG_OW_A, {
  0: '...................Z.',
  22: '....sssSSS...........',
  23: '...ssss..sSSS........',
}), 2);

// Left half (pointer arm hangs) and right half (arm raised, torso side bare).
const SYNCBIG_L = [
  '.....................',
  '.....................',
  '.....................',
  '.....................',
  '..............sssssss',
  '............sssssssss',
  '...........ssssssssss',
  '..........sssssssssss',
  '..........sssssssssss',
  '.........hsssssssssss',
  '.........hhssssssssss',
  '........shhssssssssss',
  '........sShssssssssss',
  '........sSsssssssssss',
  '........sSsssssssssss',
  '.........Ssssssssssss',
  '.........ssssssssssss',
  '..........sssssssssss',
  '..........sssssssssss',
  '...........ssssssssss',
  '...........ssssssssss',
  '............SSSSSSSSS',
  '.......ssssssssssssss',
  '....sssssssssssssssss',
  '...ssssssssssssssssss',
  '..sssssssssssssssssss',
  '..sssssosssssssssssss',
  '.ssssssosssssssssssss',
  '.ssssssosssssssssssss',
  '.ssssssosssssssssssss',
  '.ssssssosssssssssssss',
  '.ssssssosssssssssssss',
  '.sssssossssssssssssss',
  '.sssssossssssssssssss',
  '.sssssossssssssssssss',
  '.ssssosssssssssssssss',
  '.ssssosssssssssssssss',
  '.sosoosssssssssssssss',
  '..SS.osssssssssssssss',
  '.....Ssssssssssssssss',
  '.....SSssssssssssssss',
  '......SSSSSSSSSSSSSSS',
  '.......oooooooooooooo',
  '.....################',
  '.....################',
  '.....################',
  '.....################',
  '.........ssssssssss..',
  '..........sssssssss..',
  '..........sssssssss..',
  '..........sssssssss..',
  '..........sssssssss..',
  '........sssssssssss..',
  '........sosossssss...',
];
// Right side: the arm is up, so the bare torso edge and paunch show instead.
const SYNCBIG_R = SYNCBIG_L.map((r, i) => {
  if (i >= 26 && i <= 31) return '.......' + 's'.repeat(14);
  if (i >= 32 && i <= 38) return '.....' + 's'.repeat(16);
  return r;
});

// Blissful arched brows, ringed blank eyes (no pupils; the right lid droops),
// and a grin that goes all the way to the ears.
const SYNCBIG_FACE = [
  '...oooo........oooo...',
  '..o..............o....',
  '......................',
  '...oooo........oooo...',
  '..owEEEo......oooooo..',
  '..oEEEeo......owEEeo..',
  '...oooo........oooo...',
  '..........SS..........',
  'oo..................oo',
  '.ooowwwwwwwwwwwwwwooo.',
  '....oooooooooooooo....',
];
const SYNCBIG_COMB = [
  '......hhhhhhhh.......',
  '...hhhhh.......hhh...',
  '.hhh...hhhhhhhh..hH..',
  'hh..hhhh.......hhHH..',
];
const SYNCBIG_TIE = [
  'RRRRRRRRRRRRRRRRRR',
  '.......RRr........',
  '.......RRr........',
  '......RRRrr.......',
  '......rRRRr.......',
  '......RrRRr.......',
  '......RRrRr.......',
  '......RRRrr.......',
  '......rRRRr.......',
  '......RrRRr.......',
  '......RRrRr.......',
  '.......RRr........',
  '........r.........',
];
// Raised right arm gripping a silver laser pointer angled outward; the beam
// (red, pale-pink hot core) runs from its lens to a little red dot.
const SYNCBIG_ARM = [
  '.................Z.',
  '................ZzZ',
  '................ZZ.',
  '...............Z...',
  '..............z....',
  '.............z.....',
  '............Z......',
  '..........MN.......',
  '.........Mm........',
  '........Mm.........',
  '.......Mm..........',
  '......Mm...........',
  '..sssMmS...........',
  '.ssssssSS..........',
  '.sooooosS..........',
  '.ssssssSS..........',
  '.soooossS..........',
  '.ssssssSS..........',
  '..ssssSS...........',
  '..sssssS...........',
  '..sssssSS..........',
  '..sssssSS..........',
  '.ssssssSS..........',
  '.ssssssSS..........',
  'sssssssS...........',
  'sssssssS...........',
  'ossssssS...........',
  '.osssssS...........',
  '..ossSS............',
];
const SYNCBIG_BATTLE = (() => {
  let body = rim(join(SYNCBIG_L, SYNCBIG_R), { s: 'S', h: 'H' }, 2);
  body = layers(body, [
    [SYNCBIG_COMB, 10, 4],
    [SYNCBIG_FACE, 10, 8],
    [SYNCBIG_TIE, 12, 21],
  ]);
  // Two rows of sky and room on the right for the beam (56 tall keeps the
  // parade encounter at 2x scale in battle).
  body = pad(['', '', ...body], 54);
  return stamp(body, SYNCBIG_ARM, 35, 0);
})();

export const PARADE_SYNCED = {
  synced: { colors: SYNCED_C, ow: [SYNCED_OW_A, SYNCED_OW_B], battle: SYNCED_BATTLE },
  synced_big: { colors: SYNCBIG_C, ow: [SYNCBIG_OW_A, SYNCBIG_OW_B], battle: SYNCBIG_BATTLE },
};

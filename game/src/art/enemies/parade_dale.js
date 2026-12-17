// parade_dale enemies (see enemies.js for the def format, kit.js for helpers).
// Bellwether Day parade: Dale (VP of Compliance, see office.js) stood too close
// to his own Synergy Signal transmitter. Now Fully Aligned: glassy keynote
// grin, arms up like a TED talk, a signal antenna on his headset. His suit
// wandered off; only the lanyard stayed loyal. Ken-doll body, cartoon censor
// bar (BASE '#'). Same head, colors and headset as office `dale`.
import { mirror, patch, stamp, lift, hflip, recolor, shift, rim } from './kit.js';

// Right-pad every row to width w (so drafts never come out ragged).
const pad = (rows, w) => rows.map(r => r.padEnd(w, '.'));
// Stamp a list of [rows, dx, dy] layers in order.
const layers = (base, list) => list.reduce((acc, [rows, dx, dy]) => stamp(acc, rows, dx, dy), base);

// ------------------------------------------------------ DALE, FULLY ALIGNED
const ALIGNED_C = {
  s: '#ffd4ac', S: '#eeac80', i: '#fff0dc',   // Dale's office pallor
  h: '#b4b2c8', H: '#8a88a6',                 // thinning gray hair
  M: '#3e3a50', m: '#5e5a72', N: '#2b1d3a',   // headset, mic foam
  E: '#c4f2ea', e: '#8ad8cc',                 // glassy signal glow (eyes, waves)
  L: '#34a0a0', Y: '#fffdf4', G: '#6ad4c8', x: '#8a88a6', // Lumen lanyard + badge
  Z: '#ff5a5a', z: '#b82838',                 // antenna bulb
};

// Battle: left half (26 cols), mirrored, then the asymmetric bits stamped on.
const ALIGNED_HALF = pad([
  '..........................', // 0
  '..........................',
  '..........................',
  '...s.s....................',
  '.s.s.s.s..................',
  '.s.s.s.s..................', // 5
  '.s.s.s.s.s................',
  '.sssssss.s................',
  '.sssssssss................',
  '..sssssssS................',
  '..ssssssS.................', // 10
  '...ssssS..................',
  '...ssssS..................',
  '...ssssS..................',
  '....ssssS.................',
  '....ssssS.................', // 15
  '....ssssS.................',
  '.....ssssS................',
  '.....ssssS................',
  '.....sssssS...............',
  '......sssssS..............', // 20
  '.......sssssS.............',
  '........sssssS............',
  '.........sssssS...........',
  '..........sssssS..........',
  '...........sssssS.........', // 25
  '............sssssS........',
  '.............sssssS.......',
  '..............sssssS......',
  '..............ssssssssssss',
  '..............ssssssssssss', // 30
  '...............Sssssssssss',
  '................Ssssssssss',
  '.................Sssssssss',
  '.................sssssssss',
  '.................sssssssss', // 35
  '.................sssssssss',
  '.................sssssssss',
  '..................ssssssss',
  '..................ssssssss',
  '..................ssssssss', // 40
  '..................ssssssss',
  '.................sssssssss',
  '.................sssssssss',
  '.................sssssssss',
  '.................sssssssss', // 45
  '.................sssssssss',
  '.................sssssssss',
  '.................sssssssss',
  '.................ssssssS..',
  '.................ssssssS..', // 50
  '.................ssssssS..',
  '.................ssssssS..',
  '.................ssssssS..',
  '.................sssssS...',
  '.................sssssS...', // 55
  '.................sssssS...',
  '.................sssssS...',
  '.................sssssS...',
  '..................ssssS...',
  '..................ssssS...', // 60
  '..................ssssS...',
  '..................ssssS...',
  '..................ssssS...',
  '..................ssssS...',
  '..................sssS....', // 65
  '..................sssS....',
  '..................sssS....',
  '................ssssssS...',
  '................sSsSsss...',
], 26);

const ALIGNED_SYM = mirror(ALIGNED_HALF);
const ALIGNED_SHADED = [
  ...rim(ALIGNED_SYM.slice(0, 29), { s: 'S' }, 1),
  ...rim(ALIGNED_SYM.slice(29), { s: 'S' }, 2),
];

// Dale's office head (same grid as office.js DALE_BODY rows 0-19), re-aligned:
// arched brows, glassy no-pupil eyes, open keynote grin, mic still on.
const ALIGNED_HEAD = [
  '...........mmmmmmmm',
  '.........mmssssssssmm',
  '........mssiissssssssM',
  '.......mssissssssssssSM',
  '.......MsssssssssssssSM',
  '.......MhsssssssHHHsShM',
  '.......MhhsssssssssShhM',
  '.......MhhooossssooohhM',
  '.......MhhsssssssssShhM',
  '.....MMMhhooossssooohhMMM',
  '.....mMMhswEEsssswEEShMMM',
  '.....mMMhsEEessSsEEeShMMM',
  '.....mMMsssssssSssssSsMMM',
  '......MMsssssssSSsssSsMM',
  '........sssosssssssoSSM',
  '........sssowwwwwwwoSSM',
  '.........ssso#####osNNM',
  '..........sssoooooNN',
  '...........ssssssSS',
  '...........SSSSSSSS',
  '............SSSSSS',
];

const ALIGNED_BT = layers(ALIGNED_SHADED, [
  [ALIGNED_HEAD, 11, 8],
  [[                    // antenna: bulb, mast, clamp on the headband
    '.wZ.',
    'wZZz',
    'ZZzz',
    '.zz.',
    '..m.',
    '..m.',
    '..m.',
    '.MMM',
  ], 26, 0],
  [['.e', 'e.', 'e.', '.e'], 21, 0],                 // broadcast waves
  [['e.', '.e', '.e', 'e.'], 33, 0],
  [['e..', '.e.', '..e', '..e', '.e.'], 36, 0],
  [[                    // lanyard strands into the badge clip
    '.L....L.',
    '..L..L..',
    '..L..L..',
    '...LL...',
    '...MM...',
  ], 22, 28],
  [[                    // Lumen ID badge, hung a hair off-center
    'oooooooo',
    'oGGGGGGo',
    'oxxYYYYo',
    'oxxYooYo',
    'oYYYYYYo',
    'oYooooYo',
    'oYYYYYYo',
    'ooooooooS',
    '.SSSSSSS',
  ], 22, 33],
  [Array(6).fill('#'.repeat(24)), 14, 43],          // cartoon censor bar
]);

// Overworld: side head (office dale OW), 3/4 body, arms up in a V.
const ALIGNED_OW_A = pad([
  '.........wZ.........',
  '.........Zz.........',
  'S.S......M......s.s.',
  'SSS......M......sss.',
  'SSS....hssss....ssS.',
  '.SS...hssssss...sS..',
  '.SS..hhssssoos..sS..',
  '..SS.MhssssssS..sS..',
  '..SS.MhssssEEsM.sS..',
  '...SSMhsssssssM.sS..',
  '...SS.sssowwMMM.sS..',
  '....SS.SSS##...sS...',
  '.....SS.SSS...sS....',
  '......sssLssLsSS....',
  '......ssssLLssS.....',
  '......sssGGGsS......',
  '......sssYYYsS......',
  '......sssYoYsS......',
  '.....##########.....',
  '.....##########.....',
  '.....##########.....',
  '.......Ss..sS.......',
  '.......Ss..sS.......',
  '.......Ss..sS.......',
  '.......Ss..sS.......',
  '.......SSs.sss......',
], 20);
// Frame B: arms pump higher, bulb blinks off.
const ALIGNED_OW_B = pad(patch(ALIGNED_OW_A, {
  0: 'S.S......zz.....s.s.',
  1: 'SSS......zz.....sss.',
  2: 'SSS......M......ssS.',
  3: '.SS......M......sS..',
  4: '.SS....hssss....sS..',
  5: '.SS...hssssss...sS..',
  6: '..SS.hhssssoos..sS..',
  7: '..SS.MhssssssS..sS..',
  8: '..SS.MhssssEEsM.sS..',
}), 20);

export const PARADE_DALE = {
  aligned_dale: { colors: ALIGNED_C, ow: [ALIGNED_OW_A, ALIGNED_OW_B], battle: ALIGNED_BT },
};

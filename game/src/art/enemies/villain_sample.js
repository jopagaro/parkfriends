// villain_sample enemies (see enemies.js for the def format, kit.js for helpers).
// Korvac Krisps street team: loud orange polo, purple trim, a K on everything,
// and a tray of "totally normal" free samples.
import { mirror, patch, stamp, lift, hflip, recolor, shift, rim } from './kit.js';

// Right-pad every row to width w (so drafts never come out ragged).
const pad = (rows, w) => rows.map(r => r.padEnd(w, '.'));
// Stamp a list of [rows, dx, dy] layers in order.
const layers = (base, list) => list.reduce((acc, [rows, dx, dy]) => stamp(acc, rows, dx, dy), base);

// ------------------------------------------------------------ FREE SAMPLE REP
const REP_C = {
  s: '#ffd4ac', S: '#eeac80', R: '#f07a6a',               // skin, blush
  h: '#b07a44', H: '#7c4a26', i: '#d29c5c',               // hair
  U: '#f47a50', O: '#e8582a', Q: '#a8361a',               // Korvac red polo (matches korvac_stand / korvac_bag)
  V: '#f6c838', v: '#fde27a', q: '#c89a28',               // Korvac yellow trim + visor
  Z: '#f2d24a',                                           // lanyard
  X: '#b8301c',                                           // red K on the yellow visor
  g: '#5e5a72', G: '#3e3a50',                             // slacks
  e: '#4e4460', f: '#6c6888',                             // shoes
  T: '#dcdae6', t: '#b4b2c8', x: '#8a88a6',               // steel tray
  C: '#fffdf4', c: '#d8d4e4',                             // paper cups
  Y: '#f8b860', y: '#c89a28', K: '#fff09a',               // krisps
  p: '#ecc485',                                           // toothpick
  n: '#ec7aa8',                                           // "additive" sparkle
  L: '#fff09a', l: '#c89a28',                             // coupons
};

// Battle: front-facing. Head (22 wide) over torso (24 wide), both mirrored
// halves, then the K logos, lanyard, coupon hand and sample tray stamped on.
const REP_HEAD = rim(mirror([
  '.......hhhh',
  '.....hhhhhh',
  '....hiihhhh',
  '...hiihhhhh',
  '..VVVVVVVVV',
  '..VVVVVVVVV',
  '..VVVVVVVVV',
  'vvvvvvvvvvv',
  '.qqqqqqqqqq',
  '..hSSHHHHSS',
  '..hsswwwwss',
  '..hsswwkwss',
  '..hsswwkwss',
  '..hsswwwwss',
  '..hRossssss',
  '..hssoooooo',
  '...sowwwwww',
  '....so#####',
  '.....sooooo',
  '......sssss',
], { i: 'h' }), { s: 'S', h: 'H', V: 'q', v: 'V' }, 1);

const REP_TORSO = rim(mirror([
  '........vvss',
  '....UUUUvvvs',
  '..UUUUUUUvvs',
  '.UUUUUUUOOvo',
  '.UUUUUOOOOOo',
  'vvvUUOOOOOOO',
  '...UOOOOOOOO',
  '...UOOOOOOOO',
  '...UOOOOOOOO',
  '...UOOOOOOOO',
  '...UOOOOOOOO',
  '...OOOOOOOOO',
  '...eeeeeeeee',
  '...ggggggggg',
  '...gggggggGG',
  '....gggggG..',
  '....gggggG..',
  '....gggggG..',
  '....gggggG..',
  '....gggggG..',
  '....gggggG..',
  '...feeeeee..',
  '...eeeeeee..',
], { U: 'O', G: 'g', f: 'e' }), { O: 'Q', g: 'G', U: 'O' }, 2);

const REP_BODY = pad([
  ...pad(shift(REP_HEAD, 1), 24),
  ...REP_TORSO,
], 40);

const K_LOGO = ['X.X', 'XX.', 'X.X'];
const K_CHEST = ['V.V', 'VV.', 'V.V'];

const REP_BT = layers(REP_BODY, [
  [K_LOGO, 11, 4],                         // visor K
  [['S', 'S'], 12, 13],                    // nose
  [K_CHEST, 16, 23],                       // chest K
  [[                                       // lanyard + badge
    'Z..Z',
    '.ZZ.',
    'CCCc',
    'CVVc',
    'Cccc',
  ], 10, 21],
  [[                                       // coupon hand at the hip
    'sS......',
    'sS......',
    'sSoooooo',
    'sSLooolo',
    'ssLLLLlo',
    'sSLoooLo',
    '.SoooLlo',
    '...oLlLo',
  ], 0, 26],
  [[                                       // the tray of samples
    '..........n.....',
    '.........nwn....',
    '..........n..KY.',
    '..K...K...K..YYy',
    '.KYy.KYy.KYy.yp.',
    '.CCc.CCc.CCc..p.',
    '.CCc.CCc.CCc..p.',
    '.Ccc.Ccc.Ccc..p.',
    'TTTTTTTTTTTTTTTT',
    'txxxxxxxxxxxxxxt',
  ], 24, 18],
  [[                                       // tray arm: elbow down, palm up under the tray
    'sSS.......',
    'sSS.....s.',
    'sSSsssssssS',
    '.SSSSSSSSS.',
  ], 21, 26],
]);

// Overworld: facing right, tray held out front.
const REP_OW_A = pad([
  '...hhhhh........',
  '..hiihhhh.......',
  '.VVVVVVXVV......',
  '.VVVVVVVVvvvv...',
  '.hhhSSSSSq......',
  '.hhhsswwws......',
  '.hhHsswwks......',
  '..hHsssssss.....',
  '...Rswwwww......',
  '....ssoooo......',
  '.....SSS....n...',
  '...OOvvO...nYn..',
  '..UOOOOVv.YyYK..',
  '..UOOOOOSsCCCCc.',
  '..UOVOOOsTTTTTTt',
  '..UOOOOO..xxxx..',
  '...OOOOO........',
  '...eeeee........',
  '...ggggG........',
  '...gggGg........',
  '...ggGgg........',
  '...eeeeee.......',
], 16);
const REP_OW_B = pad(patch(REP_OW_A, {
  18: '...gg.gG........',
  19: '..ggg..gG.......',
  20: '..gG....gG......',
  21: '.eee....eee.....',
}), 16);

export const VILLAIN_SAMPLE = {
  free_sample_rep: { colors: REP_C, ow: [REP_OW_A, REP_OW_B], battle: REP_BT },
};

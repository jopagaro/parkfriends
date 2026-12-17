// villain_meatloaf enemies (see enemies.js for the def format, kit.js for helpers).
import { mirror, patch, stamp, lift, hflip, recolor, shift, rim } from './kit.js';

// ------------------------------------------------------------ MEATLOAF
// The Chief Ranger's basset hound. Long, low, droopy, on guard in name only.
const MEATLOAF_C = {
  T: '#e8a860', t: '#c47a40', u: '#8e5232',   // tan coat light -> shade
  W: '#fffdf4', V: '#e2d2bc',                 // white chest / muzzle / paws
  K: '#3e3a50', L: '#5e5a72',                 // black back patch
  R: '#ec6a72',                               // droopy red lower lids
  G: '#5e9a48', g: '#3e7036',                 // ranger-green bandana
  Y: '#f2d24a', y: '#c89a28',                 // gold tag
};

const MEATLOAF_OW_A = [
  '.W.............TTTT...',
  'WW............tTTTTT..',
  '.T...........ttTooTTT#',
  '.Tt..........tttwkTWW#',
  '..TTTLLLLLTTotttRRWWWW',
  '..tttKKKKKttottuTWooo.',
  '..ttttKKKtttottuGWWV..',
  '..ttttttttttotuuGYV...',
  '..tWWWWWWWWWouuuW.....',
  '...VVVVVVVVVV.uuW.....',
  '...WWV........WW......',
  '..WWWVV........WWW....',
];
const MEATLOAF_OW_B = patch(MEATLOAF_OW_A, {
  0: 'W..............TTTT...',
  8: '..tWWWWWWWWWWouuu.....',
  9: '...VVVVVVVVVV..uu.....',
  10: '....WWV.......WW......',
  11: '...WWWV......WWW......',
});

// Battle: 3/4 view. Head is a mirrored half (odd centre column), body
// stretches off to the right behind the right ear, tail up with a white tip.
const MEATLOAF_HEAD_HALF = [
  '...........TTTT',
  '.........TTTTTT',
  '........TTTTTTW',
  '.....TTTTTTTTTW',
  '...TTTTtTTTTTWW',
  '..TTtttoTTTooWW',
  '.TTttttoTooTTWW',
  '.TttttuoTTTTTWW',
  '.TttttuoTooooWW',
  '.TttttuoTwkkwWW',
  '.TttttuoTwkkwWW',
  'TTttttuoTRRRRWW',
  'TTttttuoTRRTWWW',
  'TtttttuoTWWLLKK',
  'TttutttoTWKLKKK',
  'TttuttuoWWK##KK',
  'TttuttuoWWWKKKK',
  'TttuttuoWWWWWWo',
  'TttuttuoWWWWooV',
  'TttuttuoWWWoVVV',
  'TttuttuoWWoVVVV',
  'TttuttuoVVogggg',
  'TttuttuoGGGGGGG',
  'TttuttuogGGGGGG',
  'TttuttuoWWgGGGG',
  'TtttttuoWWWWgGG',
  'TtttttuoWWWWWgG',
  'TtttttuoWWWWWWg',
  '.TttttuoWWWWWWW',
  '.tttttuoWWWWWWW',
  '..uuuuuoVWWWWVV',
  '...uuu...WWWV..',
  '.........WWWV..',
  '.......WWWWWV..',
  '......WWoWoWV..',
  '......VVVVVVV..',
];
const MEATLOAF_HEAD = stamp(stamp(
  rim(rim(mirror(MEATLOAF_HEAD_HALF, null, true), { T: 't', t: 'u', W: 'V', G: 'g' }, 2), { t: 'u' }, 1),
  ['TTTT', 'oooo', 'wkkw'], 16, 8),            // right lid sags lower: sleepier
  ['.Y.', 'YYy', 'Yyy'], 14, 27);              // gold tag, hung off-centre

const MEATLOAF_BODY = [
  '....................................WW..',
  '...................................WWV..',
  '...................................WWV..',
  '...................................Ttu..',
  '..................................Ttu...',
  '..................................Ttu...',
  '..................................Ttu...',
  '.................................Ttu....',
  '.................................Ttu....',
  '.................................Ttu....',
  '................................TTtu....',
  '................................TTtu....',
  '...............................TTttu....',
  '...TTTTTTTTTLLLLLLLLLLLLLTTTTTTTTTT.....',
  '..TtttttttttKKKKKKKKKKKKKKtttttttttt....',
  '.TttttttttttKKKKKKKKKKKKKKKKttttttttt...',
  'TtttttttttttKKKKKKKKKKKKttttttttttttt...',
  'ttttttttttttttKKKKKKKKttttttttttttttt...',
  'ttttttttttttttttttttttttttttttttttttt...',
  'ttttttttttttttttttttttttttttoooottttt...',
  'ttttttttttttttttttttttttttooTTTTttttt...',
  'WWWWtttttttttttttttttttttoTTttttttttt...',
  'WWWWWWWWWtttttttttttttttoTttttttttttt...',
  'WWWWWWWWWWWWWWWWttttttttotttttttttttt...',
  'WWWWWWWWWWWWWWWWWWWWWWWWotttttttttttt...',
  'WWWWWWWWWWWWWWWWWWWWWWWWotttttttttttt...',
  'WWWWWWWWWWWWWWWWWWWWWWWWWotttttttttt....',
  'VVVVVVVVVVVVVVVVVVVVVVVVVVotttttttt......',
  '....VVVVVVVVVVVVVVVVVVuuuu..tttttt......',
  '......................uuuu..tttttt......',
  '......................uuuu...ttttt......',
  '......................uuuu...WWWWW......',
  '......................VVVV..WWWWWW......',
  '.....................VVVVV.WWWWWWW......',
  '.....................VoVoV.WWoWoWW......',
  '.....................VVVVV.VVVVVVV......',
];

const pad = (rows, w) => rows.map(r => r.padEnd(w, '.').slice(0, w));
const MEATLOAF_BATTLE = stamp(
  stamp(pad([], 60).concat(Array(36).fill('.'.repeat(60))),
    rim(pad(MEATLOAF_BODY, 40), { T: 't', t: 'u', W: 'V' }, 2), 20, 0),
  MEATLOAF_HEAD, 0, 0);
// ink seam where the right ear hangs in front of the body
const MEATLOAF_BATTLE_SEAMED = stamp(MEATLOAF_BATTLE, [...Array(15).fill('.o'), 'o'], 28, 13);

export const VILLAIN_MEATLOAF = {
  meatloaf: {
    colors: MEATLOAF_C,
    ow: [MEATLOAF_OW_A, MEATLOAF_OW_B],
    battle: MEATLOAF_BATTLE_SEAMED,
  },
};

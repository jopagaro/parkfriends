// villain_mayor enemies (see enemies.js for the def format, kit.js for helpers).
// MAYOR JOHNSON: parade boss, silver pompadour, campaign grin, navy suit,
// red sash + gold medal, giant ceremonial ribbon-cutting scissors.
import { mirror, patch, stamp, lift, hflip, recolor, shift, rim } from './kit.js';

const pad = (rows, w) => rows.map(r => r.padEnd(w, '.'));
const blank = (w, h) => Array.from({ length: h }, () => '.'.repeat(w));
// Stamp a list of [rows, dx, dy] layers in order.
const layers = (base, list) => list.reduce((acc, [rows, dx, dy]) => stamp(acc, rows, dx, dy), base);

const MAYOR_C = {
  h: '#eceaf4', H: '#b4b2c8', j: '#7e7c9c',   // silver pompadour
  E: '#5c5a78',                               // eyebrows
  s: '#ffd4ac', S: '#eeac80', t: '#c47a58',   // skin
  v: '#cfc8dc',                               // tooth gaps
  A: '#4c5fb8', B: '#36439a', C: '#283276',   // navy suit
  W: '#fffdf4', V: '#d8d0e0',                 // shirt
  G: '#34a0a0', g: '#1e6a6a', D: '#fff09a',   // teal polka-dot tie
  R: '#e04850', r: '#9c2c3c',                 // red sash / ribbon
  Y: '#f2d24a', y: '#c89a28', Z: '#fff8c8',   // gold
  L: '#f4f4fa', M: '#b4b2c8', m: '#7e7c9c',   // silver blades
  F: '#4e4460', f: '#6c6888',                 // shoes
};

// ------------------------------------------------------------ BATTLE
const HEAD = [
  '.....hhhhhhhH',
  '...hhhhhhhhhhhHH',
  '..hhhhhhhhhhhhhhhHj',
  '..hhhhhhhhhhhhhhhhhHHj',
  '..hhhHHHHHHhhhhhhhhhhHj',
  '..hhHjjjjjjHHHhhhhhhhHHj',
  '..hhhhhhhhhhhjjHHhhhhhHj',
  '..HhhhhhhhhhhhhjjHhhhhHjj',
  '...HhhhhhhhhhhhhhjHhhHjj',
  '...HHhhhhhhhhhhhhhjHHjjj',
  '...HHHHHHHHHHHHHHHHHjjj',
  '...HHssssshHssssEEEEsjj',
  '...HHsEEEEssHssEssssEjj',
  '...HHsssssssssssssssSjj',
  '...sSsoooossssssoooosSt',
  '...sSswwkwsssssswwkwsSt',
  '...sSswkkwsssSsswkkwsSt',
  '...sSssssssssSsssssssSt',
  '....sosssssSStssssssoS',
  '....ssoooooooooooooosS',
  '....ssowwvwwwwwwvwwoSt',
  '.....SSowwvwwwwvwwoSt',
  '......SSooooooooooSt',
  '.......sssssssssSSt',
  '........SSSSSSSStt',
];

const TORSO = [
  '.AAAAAAAWWWSSSSSSWWWBBBBBBB',
  'AAARRRAAoWWWGGGGWWWoBBBBBBBB',
  'AAAARRRAAoWWGGggWWoBBBBBBBBC',
  'AAAAAARRRAoWWGDgWWoBBBBBBBBC',
  'AAAAAAARRRAoWGGgWoBBBBBBBBBC',
  'AAAAAAAAARRRoWGDWoBBBBBBBBBC',
  'AAAAAAAAAoRRRWGgWoBBBBBBBBBC',
  'AAAAAAAAAoARRRRgoBBBBBBBBBBC',
  'AAAAAAAAAAoAARRRRoBBBBBBBBBC',
  'AAAAAAAAAAAoAAGRRRRBBBBBBBBC',
  'AAAAAAAAAAAAoAGDBRRRRBBBBBBC',
  'AAAAAAAAAAAAAoGgBBBRRRRBBBBC',
  'AAAAAAAAAAAAAoyBBBBBBRRRRBBC',
  'AAAAAAAAAAAAAoBBBBBBBBBRRRRC',
  'AAAAAAAAAAAAAoyBBBBBBBBBBRRr',
  'AAAAAAAAAAAAAoBBBBBBBBBBBBRr',
  '.AAAAAAAAAAAAoBBBBBBBBBBBBC',
];

// Medal hangs from the sash on a short red ribbon.
const MEDAL = [
  '.Rr..',
  '.Rr..',
  '.ZYy.',
  'ZYoYy',
  'YoooY',
  'YYoyy',
  '.yyy.',
];

const LEGS = [
  '.AAAAAAAoBB..BBBBBBBC',
  '.AAAAAAAoB...BBBBBBBC',
  '.AAAAAAAB....BBBBBBC.',
  '.AAAAAAAB....BBBBBBC.',
  '.AAAAAAAB....BBBBBBC.',
  '.AAAAAAAB....BBBBBBC.',
  '.AAAAAAAB....BBBBBBC.',
  '.AAAAAAAB....BBBBBBC.',
  '.AAAAAAAB....BBBBBBC.',
  '.AAAAAAAB....BBBBBBC.',
  '.AAAAAAAB....BBBBBBC.',
  'ffFFFFFFFF...FFFFFFFFF',
  'FFFFFFFFFF...FFFFFFFFF',
];

// Viewer's left: thumbs-up, elbow out.
const ARM_L = [
  '.ss..',
  '.sS..',
  '.sS..',
  'sssS.',
  'soooS',
  'ssssS',
  'soooS',
  'sSSSt',
  'WWWV.',
  'AAAB.',
  'AAAB.',
  'AAAB.',
  'AAAB.',
  'AAAAAoA',
  'AAAAAoA',
  'AAAAAoA',
  'BBBBBBA',
];

// Viewer's right: hoists the giant ceremonial scissors.
const ARM_R = [
  '.....sssss',
  '.....soooS',
  '.....ssssS',
  '.....soooS',
  '.....SSSSt',
  '......WWWV',
  '......BBBC',
  '......BBBC',
  '......BBBC',
  '......BBBC',
  'oBBBBBBBBC',
  'oBBBBBBBBC',
  'oBBBBBBBBC',
  'CCCCCCCCC.',
];

const SCISSORS = [
  '.....Lm.....',
  '....LLMm....',
  '....LLoMm...',
  '....LLoMm...',
  '....LLoMm...',
  '....LLoRRr..',
  '....LLoMRRR.',
  '....LLoMmRrR',
  '...LLLoMmm.r',
  '...LLLoMmm..',
  '...LLLoMmm..',
  '...LLZYYmm..',
  '....YYoyy...',
  '.ZYYYYoyyyy.',
  'ZY##YyoY##yy',
  'YY##YyoY##yy',
  '.YYYy..yyyy.',
];

const MAYOR_BT = layers(blank(44, 55), [
  [HEAD, 6, 0],
  [TORSO, 5, 25],
  [MEDAL, 12, 31],
  [recolor(LEGS, { A: 'B', B: 'C' }), 9, 42],
  [ARM_L, 0, 14],
  [SCISSORS, 32, 0],
  [ARM_R, 30, 16],
]);

// ------------------------------------------------------------ OVERWORLD
// Side view facing right: pompadour, grin, sash, scissors held up front.
const MAYOR_OW_A = pad([
  '....hhhhhH.........',
  '..hhhhhhHHHj.......',
  '.hhhHHHhhhHj....L..',
  '.hHHhhhHHHjj...LM..',
  '.jHHHHHjjjj....LM..',
  '.jjHssssssss...LM..',
  '.jjHsssoEEss...LM..',
  '.jjsSsswkss....LoM.',
  '..jsSssskkss...YYy.',
  '...sssssssssS.Y##y.',
  '....soooooooo.sYYy.',
  '....Sowvwwvwo.ss...',
  '.....SSoooooSWW....',
  '......SSSSSSAAA....',
  '....AAAWRRGAAA.....',
  '...AAAAAWRRGBB.....',
  '...AAAAAAWRRBB.....',
  '...AAAAAAAYRRB.....',
  '...AAAAAABoBRR.....',
  '...AAAAAAABBBC.....',
  '....AAAAABBBC......',
  '....AAAB.BBC.......',
  '....AAAB.BBC.......',
  '...FFFFF.FFFF......',
], 19);
const MAYOR_OW_B = pad(patch(MAYOR_OW_A, {
  20: '....AAAAABBBC......',
  21: '.....AAABBC........',
  22: '.....AABBC.........',
  23: '....FFFFFFF........',
}), 19);

export const VILLAIN_MAYOR = {
  mayor_johnson: {
    colors: MAYOR_C,
    ow: [MAYOR_OW_A, MAYOR_OW_B],
    battle: MAYOR_BT,
  },
};

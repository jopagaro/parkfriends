// Park zone enemies (see enemies.js for the def format, kit.js for helpers).
import { mirror, patch, stamp, lift, hflip, recolor, shift, rim } from './kit.js';

// ------------------------------------------------------------ shared birds
const PIGEON_C = {
  A: '#c4c2da', B: '#9896b6', C: '#6c6888',   // body grays, light -> dark
  N: '#4fae8e', n: '#7a58a4',                 // iridescent neck green / purple
  R: '#f08a3a', K: '#4e4460', b: '#ece8f4',   // eye, beak, cere
  F: '#e8788a', f: '#b84a6a',                 // feet
  Y: '#f6d84a', y: '#c8962a',                 // gold chain
};

const PIGEON_OW_A = [
  '.........AAA...',
  '........AAAAA..',
  '........ARkAAb.',
  '........AAAAKKK',
  '.......nNNAA...',
  '......nNNnNA...',
  '...BBBnnYyYAA..',
  '..BBBBBBBAAAA..',
  'CCCBBoBBBAAAA..',
  '.CCCCCoBBBAA...',
  '...CCCCCBBA....',
  '.......F..F....',
  '......FF.FF....',
];
const PIGEON_OW_B = [
  '..........AAA..',
  '.........AAAAA.',
  '.........ARkAAb',
  '.........AAAAKK',
  '.......nNNAA...',
  '......nNNnNA...',
  '...BBBnnYyYAA..',
  '..BBBBBBBAAAA..',
  'CCCBBoBBBAAAA..',
  '.CCCCCoBBBAA...',
  '...CCCCCBBA....',
  '........FF.....',
  '.......FF......',
];

// Front-facing pigeon: built as a left half, mirrored (right side one shade darker).
const PIGEON_BATTLE_HALF = [
  '............AAAAA',
  '..........AAAAAAA',
  '.........AAAAAAAA',
  '.........ACCCCAAA',
  '.........wRkRAAAb',
  '.........ARRRAAAK',
  '..........AAAAAAK',
  '...........AAAAAK',
  '............AAAAA',
  '..........nnNNNNN',
  '.........nnnNNNNN',
  '.......BBnnnnNNNN',
  '.....BBBBBnnnnnNN',
  '....BBBBBBoAnnnnn',
  '...BBBBBBBoAAAAAA',
  '...BBBBBBoAAAAAAA',
  '...CCCCBBoAAAAAAA',
  '...BBBBBBoAAAAAAA',
  '...BBCCCCoAAAAAAA',
  '...BBBBBBoAAAAAAA',
  '...CCoCCCoAAAAAAA',
  '...CCoCCoAAAAAAAA',
  '...CCoCCoAAAAAAAA',
  '....CoCCoAAAAAAAA',
  '....CoCCoBAAAAAAA',
  '....CoCCoBAAAAAAA',
  '.....oCCoBBAAAAAA',
  '.....CCCoBBBAAAAA',
  '......CCoBBBBBAAA',
  '......C.CoBBBBBBB',
  '........C.CBBBBBB',
  '..........CBBBBBB',
  '...........CBBBBB',
  '............CCCCC',
  '............FF.CC',
  '............FF.CC',
  '...........FFFF.C',
  '..........FF.F.F.',
];
const PIGEON_RIM = { A: 'B', B: 'C', N: 'n' };

// Gold chain slung around the neck, pendant hanging a pixel off-center.
const PIGEON_CHAIN = [
  'Y........Y',
  '.yY....Yy.',
  '...YyYYy..',
  '.....YY...',
  '....YyyY..',
  '....YYYY..',
];

export const PARK = {
  pigeon: {
    colors: PIGEON_C,
    ow: [PIGEON_OW_A, PIGEON_OW_B],
    battle: stamp(rim(mirror(PIGEON_BATTLE_HALF), PIGEON_RIM, 3), PIGEON_CHAIN, 12, 10),
  },
};

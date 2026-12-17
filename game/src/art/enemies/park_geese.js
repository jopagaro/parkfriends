// park_geese enemies (see enemies.js for the def format, kit.js for helpers).
import { mirror, patch, stamp, lift, hflip, recolor, shift, rim } from './kit.js';

// Square off rows after stamps / hand-typed rows of uneven length.
const pad = rows => { const w = Math.max(...rows.map(r => r.length)); return rows.map(r => r.padEnd(w, '.')); };

// ------------------------------------------------------------ shared goose palette
// White/cream domestic goose with lavender-gray wings, orange beak and feet.
const GOOSE_C = {
  A: '#fffdf4', B: '#e8dcc4', C: '#b8a8a8',   // body: white, cream shade, warm gray shadow
  E: '#e4e0ee', F: '#b4acc8', G: '#7e7498',   // wing feathers: light / mid / dark
  O: '#f8b860', R: '#e88838', r: '#b8582a',   // beak + feet
  T: '#ec7aa8',                               // hissing tongue
};

// ------------------------------------------------------------ goose (overworld)
// Facing right: tail up at the back, long S-neck (chest bulges forward, mid-neck
// pulls back, small head thrust forward), open hissing beak.
const GOOSE_OW_A = [
  '..........AAA...',
  '.........AAokOO.',
  '.........BAA#T..',
  '..........BARRr.',
  '..........AB....',
  '.........AB.....',
  '........AAB.....',
  '........AAB.....',
  'C.......AAAB....',
  'CB......AAAAB...',
  'BBBAAAAAAAAAAB..',
  'CBEEEEEEAAAAAB..',
  '.CFFoFFoEAAAAB..',
  '..CCFFFFFBBBB...',
  '....CCCCCBBC....',
  '.....r....R.....',
  '....rr...RR.....',
];
// Frame B: head and upper neck lunge forward a pixel (hiss), feet swap.
const GOOSE_OW_B = patch(GOOSE_OW_A.map((r, i) => (i < 6 ? '.' + r.slice(0, -1) : r)), {
  15: '.......rR.......',
  16: '......rr.RR.....',
});

// ------------------------------------------------------------ goose (battle)
// 3/4 view facing the party, long S-neck, wings held out in a threat display.
const GOOSE_BATTLE = pad([
  '..................AAAAA',
  '...............AAAAAAAAB',
  '..............AAAAAAAAAAB',
  '.............AAAAAAAAAAABB',
  '............AAAAAAAAAAAABB',
  '...........AAoooooAAAAAABB',
  '...........AoBkwkoAAAAAABB',
  '........OOOAAoooAAAAAAAABB',
  '......OOOOOOAAAAAAAAAAAABB',
  '....OOOOOOOOOAAAAAAAAAABB',
  '...RROOOOOOR#AAAAAAAAABB',
  '....RR###TTT#AAAAAAAABB',
  '.....rr##TT#BAAAAAAABB',
  '......rrrRRRBAAAAAABB',
  '.........rrrAAAAAABB',
  '............AAAAAABB',
  '.............AAAAAABB',
  '..............AAAAAABB',
  '..............AAAAAABB',
  '.............AAAAAABB',
  '.........EEE.AAAAAABB.......FFF',
  '......EEEEEEEBAAAAAABBEFFFFFFFF',
  '...EEEEEEEEEEBAAAAAAABBFFFFFFFFFF',
  '.EEEEEEEEEEEBAAAAAAAAABBFFFFFFFFFFG',
  'EEEEEEEEEEEBAAAAAAAAAAABBFFFFFFFFFFFG',
  'ooooooooEEEBAAAAAAAAAAAABBFFFFFoooooooG',
  'FFFFFFFFoooBAAAAAAAAAAAABBoooooFFFFFFGG',
  'FFFFFFoooFFBAAAAAAAAAAAABBFFGGooooFFFGG',
  'FFFFooFFFFFBAAAAAAAAAAAABBGGFFFFGGooFGG',
  'FFooFFFFooG.BAAAAAAAAAAABB.GooGGFFFGooG',
  'ooFFFFooFG...BAAAAAAAAAABB...GGooGGFFoo',
  'FFFFooFG.....BBAAAAAAAABBC.....GGooGGFF',
  'FFooFG........BBBAAAAABBBC.......GGooGG',
  'ooFG...........CBBBBBBBBCC.........GGoo',
  'FG..............CCCCCCCCC............GG',
  '.................R....R',
  '.................R....R',
  '................RR...RRr',
  '..............OORRr.OORRr',
  '.............OORRRr.ORRRr',
]);

// ------------------------------------------------------------ gerald (boss)
const GERALD_C = {
  ...GOOSE_C,
  Y: '#fff09a', y: '#f2d24a', z: '#c89a28',   // gold crown + medal
  S: '#f07a6a', s: '#d84850', q: '#9c2c3c',   // red sash
  J: '#7a98ee', P: '#ec7aa8',                 // crown jewels
};

// Overworld: big goose facing right, S-neck, crooked crown, sash with medal.
const GERALD_OW_A = [
  '..........Y.Y.Y.....',
  '.........YYyYyYy....',
  '.........zyJyPyz....',
  '.........AAAAAAA....',
  '........AAAoooAAOO..',
  '........AAAAokAOOOO.',
  '........BAAAAAARRRr.',
  '.........BAAAAB.....',
  '...........AAB......',
  '..........AAB.......',
  '.........AAB........',
  '.........AAAB.......',
  'C.......AAAAAB......',
  'CB.....AAAAAAAB.....',
  'BBBAAAAAAAAsSAAB....',
  'CBEEEEEEAAsSAAAAB...',
  '.CFFoFFoEsSYyAAAB...',
  '.CCFFFFoSSAyzAAB....',
  '..CCFFFSsABBBBBB....',
  '....CCCqCCBBBBC.....',
  '.......R....R.......',
  '......RR...RR.......',
];
const GERALD_OW_B = patch(lift(GERALD_OW_A, 2), {
  21: '.......RR..R........',
  22: '......RR..RR........',
});

// Battle: puffed chest, red sash + medal, crooked crown, one wing raised.
const GERALD_BODY = pad([
  '',
  '',
  '',
  '',
  '',
  '',
  '.....................AAAAAAA',
  '...................AAAAAAAAAAB',
  '.................AAAAAAAAAAAAABB',
  '................AAAAAAAAAAAAAAABB',
  '...............AAAAAAAAAAAAAAAABB',
  '..............AAAAAAAAAAAAAAAAABB',
  '..............AAAAAAAAAAAAAAAAABB',
  '.............AAAAAAAAAAAAAAAAAABB',
  '.............AAABBBBBBAAAAAAAAABB',
  '.............AAoooooooAAAAAAAAABB',
  '...........OOAAokkwwwoAAAAAAAAABB',
  '.........OOOOOAAoooooAAAAAAAAAABB',
  '.......OOOOOOOOAAAAAAAAAAAAAAAABB',
  '.....YOOOOOOOOOoAAAAAAAAAAAAAABB',
  '.....RoooooooooRBAAAAAAAAAAAAABB',
  '......rRRRRRRRRBAAAAAAAAAAAAABB',
  '........rrrrrrBAAAAAAAAAAAAABB',
  '...............BAAAAAAAAAAABB',
  '................AAAAAAAAAAABB',
  '................AAAAAAAAAAABB',
  '................AAAAAAAAAAABB',
  '...............AAAAAAAAAAAABB',
  '..............AAAAAAAAAAAAABBB',
  '............AAAAAAAAAAAAAAABBBB',
  '..........AAAAAAAAAAAAAAAAAABBBBB',
  '........AAAAAAAAAAAAAAAAAAAAABBBBBB',
  '.......AAAAAAAAAAAAAAAAAAAAAAABBBBBBB',
  '......AAAAAAAAAAAAAAAAAAAAAAAAABBBBBBBB',
  '.....AAAAAAAAAAAAAAAAAAAAAAAAAAABBBBBBBBB',
  '....AAAAAAAAAAAAAAAAAAAAAAAAAAAABBBBBBBBBB',
  '....AAAAAAAAAAAAAAAAAAAAAAAAAAAABBBBBBBBBBB',
  '...AAAAAAAAAAAAAAAAAAAAAAAAAAAAABBBBBBBBBBBB',
  '...AAAAAAAAAAAAAAAAAAAAAAAAAAAAABBBBBBBBBBBB',
  '...AAAAAAAAAAAAAAAAAAAAAAAAAAAAABBBBBBBBBBBB',
  '...AAAAAAAAAAAAAAAAAAAAAAAAAAAAABBBBBBBBBBBB',
  '...AAAAAAAAAAAAAAAAAAAAAAAAAAAAABBBBBBBBBBBC',
  '...AAAAAAAAAAAAAAAAAAAAAAAAAAAAABBBBBBBBBBBC',
  '...BAAAAAAAAAAAAAAAAAAAAAAAAAAABBBBBBBBBBBCC',
  '...BAAAAAAAAAAAAAAAAAAAAAAAAAAABBBBBBBBBBBCC',
  '....BAAAAAAAAAAAAAAAAAAAAAAAAAABBBBBBBBBBBCC',
  '....BBAAAAAAAAAAAAAAAAAAAAAAAABBBBBBBBBBBCC',
  '.....BBAAAAAAAAAAAAAAAAAAAAAABBBBBBBBBBCCC',
  '......BBBAAAAAAAAAAAAAAAAAABBBBBBBBBBCCC',
  '.......CBBBBAAAAAAAAAAAAABBBBBBBBBCCCC',
  '........CCBBBBBBBBBBBBBBBBBBBBBCCCC',
  '..........CCCCBBBBBBBBBBBBBCCCCC',
  '..............CCCCCCCCCCCCCC',
  '................R.......R',
  '................R.......R',
  '...............RR......RRr',
  '...............RR......RRr',
  '.............OORRr...OORRRr',
  '...........OOORRRRr.OOORRRRr',
  '..........OOOORRRRrOOOORRRRr',
]);

// Raised far wing behind the body in an oratorical sweep: white coverts along the
// arm, lavender flight feathers angled up-and-out, tips stepping down like stairs.
const GERALD_WING = [
  '....................EF',
  '................EEEEE.',
  '..............EEEEEE..',
  '............EEEEEEEoG.',
  '..........EEEEEEEEoGGG',
  '.........BEEEEEEEoFFGG',
  '........AABEEEEEoFFFG.',
  '.......AAAABEEEoFFFF..',
  '......AAAAAABEoFFFF...',
  '.....AAAAAAAAoFFFFoG..',
  '.....AAAAAAAoFFFFoGGG.',
  '....AAAAAAAoFFFFoFFGG.',
  '....AAAAAAoEEFFoFFFG..',
  '...AAAAAAABEEEoFFFF...',
  '...AAAAAAAABEoFFFF....',
  '..AAAAAAAAAAoFFFFoG...',
  '..AAAAAAAAAoFFFFoGGG..',
  '..AAAAAAAAoEFFFoFFGG..',
  '..AAAAAAABEEEFoFFFG...',
  '.AAAAAAAAABEEoFFFF....',
  '.AAAAAAAAAABoFFFF.....',
  '.AAAAAAAAAAoFFFFoG....',
  '.AAAAAAAAAoEFFFoGGG...',
  '.AAAAAAAABEEEFoFFGG...',
  '.AAAAAAAAABEEoFFFG....',
  'AAAAAAAAAAABoFFFF.....',
  'AAAAAAAAAAAoFFFF......',
  'AAAAAAAAAAoEEFF.......',
];

// Folded near wing on the flank, stepped tips trailing to the tail.
const GERALD_FOLD = [
  '......EEEEEE......',
  '...EEEEEEEEEEE....',
  '.EEEEEEEEEEEEEEE..',
  'EEEEEEEEEEEEEEEEF.',
  'EEEEEEEEEEEEEEFFFF',
  'ooooooEEEEEEFFFFFG',
  'FFFFFFooooooFFFFGG',
  'FFoFFFFFFFFFooooGG',
  'FFoFFFoFFFFFFFFGGG',
  '.FoFFFoFFFoFFFFGGG',
  '..oGFFoFFFoFFFoGGG',
  '...GG.oGFFoFFFoGGG',
  '.......GG.oGFFoGGG',
  '...........GG.oGGG',
  '...............GG.',
];

const GERALD_SASH = [
  'ySSSsy',
  '.ySSSsy',
  '..ySSSsy',
  '...ySSSsy',
  '....ySSSsy',
  '.....ySSSsy',
  '......ySSSsy',
  '.......ySSSsy',
  '........ySSSsy',
  '.........ySSSsy',
  '..........ySSSsy',
  '...........ySSSsy',
  '............ySSsqy',
  '.............ySSsqy',
  '..............ySSsqy',
  '...............ySSsqy',
  '................ySSsqy',
  '.................ySSsqy',
  '..................ySSsqy',
];

const GERALD_MEDAL = [
  '..oSo..',
  '..oso..',
  '.oYYYo.',
  'oYYwYyo',
  'oYwYyyo',
  'oYYyyzo',
  '.ozzzo.',
  '..ooo..',
];

// Tilted a few degrees: the band steps up to the right, one jewel askew.
const GERALD_CROWN = [
  '...........Y..',
  '......Y...YY..',
  '.Y...YY..YYy..',
  '.YY.YYYyYYyy..',
  'YYYYYyYYyJyz..',
  'YJyYyPyyyyzz..',
  'Yyyyyyzzzz....',
  'zzzzz.........',
];

// Drop fully transparent rows from the top so the sprite box is tight.
const trimTop = rows => { let i = 0; while (i < rows.length - 1 && /^\.*$/.test(rows[i])) i++; return rows.slice(i); };

// Stamp `over` like stamp(), but ink the pixels of `under` that it borders, so a
// white body standing in front of the white wing still reads as two shapes.
const stampInked = (under, over, dx = 0, dy = 0) => {
  const out = stamp(under, over, dx, dy).map(r => r.split(''));
  const op = (rows, x, y) => y >= 0 && y < rows.length && x >= 0 && rows[y][x] && rows[y][x] !== '.';
  over.forEach((r, j) => [...r].forEach((ch, i) => {
    if (ch === '.') return;
    for (const [nx, ny] of [[i + 1, j], [i, j - 1]]) {
      if (op(over, nx, ny)) continue;
      const X = nx + dx, Y = ny + dy;
      if (op(under, X, Y)) out[Y][X] = 'o';
    }
  }));
  return out.map(r => r.join(''));
};

const GERALD_BATTLE = trimTop(pad(
  stamp(stamp(stamp(stamp(stampInked(stamp(
    [...Array(61)].map(() => '.'.repeat(56)),
    GERALD_WING, 31, 7),
    GERALD_BODY, 0, 0),
    GERALD_FOLD, 27, 34),
    GERALD_SASH, 8, 31),
    GERALD_MEDAL, 14, 38),
    GERALD_CROWN, 19, 1),
));


// ------------------------------------------------------------ royal guard goose
// Gerald's honor guard: the regular goose plus a tall bearskin hat, a red sash
// and a toy ceremonial baton. Same palette so the flock matches.
const GUARD_C = {
  ...GOOSE_C,
  H: '#2e2440', h: '#4e4066',                 // bearskin fur, upper-left sheen
  Y: '#f6d84a', y: '#c8962a',                 // gold band / knob
  S: '#e8484e', s: '#a8283c',                 // sash
  W: '#94603e',                               // baton stick
};
const GUARD_HAT_OW = [
  '.hHH.',
  'hhHHH',
  'hHHHH',
  'hHHHH',
  'HHHHH',
  'YyYyY',
];
const guardOw = (frame, hx) => {
  let rows = [...Array(5)].map(() => '.'.repeat(16)).concat(frame);
  rows = stamp(rows, GUARD_HAT_OW, hx, 0);
  // sash across the chest, baton held out front
  rows = stamp(rows, ['S....', '.S...', '..s..', '...s.'], 8, 13);
  rows = stamp(rows, ['Y', 'W', 'W', 'W', 'W', 'W', 'W'], 15, 11);
  return rows;
};
const GUARD_HAT = [
  '.....hhHH.H.....',
  '...hhhHHHHHH.H..',
  '..hhHHHHHHHHHH..',
  '.hhHHHHHHHHHHHH.',
  '.hHHHHHHHHHHHHH.',
  'hhHHHHHHHHHHHHHH',
  'hHHHHHHHHHHHHHHH',
  'hHHHHHHHHHHHHHH.',
  'hHHHHHHHHHHHHHHH',
  'HHHHHHHHHHHHHHHH',
  '.HHHHHHHHHHHHHHH',
  'HHHHHHHHHHHHHHHH',
  '.HHHHHHHHHHHHHH.',
  '.YYyYYyYYyYYyYY.',
];
const GUARD_SASH = [...Array(13)].map((_, i) => '.'.repeat(i) + 'SSs');
const GUARD_BATON = [
  '.YY.',
  'YyyY',
  '.yy.',
  '.oW.',
  '.oW.',
  '.oW.',
  '.oW.',
  '.oW.',
  '.oW.',
  '.oW.',
  '.oW.',
  '.oW.',
  '.oW.',
  '.oW.',
  '.oW.',
  '.YY.',
];
const GUARD_BATTLE = pad(stamp(stamp(stamp(
  [...Array(12)].map(() => '.'.repeat(39)).concat(GOOSE_BATTLE),
  GUARD_HAT, 11, 3),
  GUARD_SASH, 12, 32),
  GUARD_BATON, 31, 21));

export const PARK_GEESE = {
  goose: {
    colors: GOOSE_C,
    ow: [GOOSE_OW_A, GOOSE_OW_B],
    battle: GOOSE_BATTLE,
  },
  royalguard: {
    colors: GUARD_C,
    ow: [guardOw(GOOSE_OW_A, 9), guardOw(GOOSE_OW_B, 10)],
    battle: GUARD_BATTLE,
  },
  gerald: {
    colors: GERALD_C,
    ow: [GERALD_OW_A, GERALD_OW_B],
    battle: GERALD_BATTLE,
  },
};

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
// Facing right: tail up at the back, long S-neck, open hissing beak.
const GOOSE_OW_A = [
  '.........AAA....',
  '........AAAAA...',
  '........AAokAOO.',
  '........BAAAART.',
  '.........BARRr..',
  '.........AAB....',
  '........AAB.....',
  'C.......AAB.....',
  'CB......AAAB....',
  'BBBAAAAAAAAAB...',
  'CBEEEEEEAAAAAB..',
  '.CFFoFFoEAAAAB..',
  '..CCFFFFFBBBB...',
  '....CCCCCBBC....',
  '.....r....R.....',
  '....rr...RR.....',
];
// Frame B: neck dips forward a pixel (head bob) and the feet swap.
const GOOSE_OW_B = [
  '.........AAA....',
  '........AAAAA...',
  '........AAokAOO.',
  '........BAAAART.',
  '.........BARRr..',
  '........AAB.....',
  'C.......AAB.....',
  'CB......AAAB....',
  'BBBAAAAAAAAAB...',
  'CBEEEEEEAAAAAB..',
  '.CFFoFFoEAAAAB..',
  '..CCFFFFFBBBB...',
  '....CCCCCBBC....',
  '.......rR.......',
  '......rr.RR.....',
].map(r => '.' + r.slice(0, -1));

// ------------------------------------------------------------ goose (battle)
// 3/4 view facing the party, wings held out in a threat display.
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
  '.........rrrBAAAAABB',
  '............BAAAAABB',
  '.............BAAAAABB',
  '..............BAAAAABB',
  '.........EEE..BAAAAABB......GGG',
  '......EEEEEEEEBAAAAAABBFFFFFFFFG',
  '...EEEEEEEEEEBAAAAAAAABBFFFFFFFFFG',
  '.EEEEEEEEEEEBAAAAAAAAAABBFFFFFFFFFFG',
  'EEEEEEEEoEEBAAAAAAAAAAAABBFFoFFFFFFFFG',
  'EEEEEEoFFFoBAAAAAAAAAAAAABBFFFoFFFFFFFGG',
  'EEEEoFFFFoFBAAAAAAAAAAAAABBGFFFFoFFFFFFGG',
  'EEoFFFFoFFFBAAAAAAAAAAAAABBGGFFFFFoFFFFGGG',
  'EoFFFoFFFoFFBAAAAAAAAAAAABBGGGFFFFFFoFFGGG',
  'FFFFoFFFoFFFBAAAAAAAAAAAABBGGGGFFoFFFFoGGG',
  'FFFG.FFFG.FFBAAAAAAAAAAAABBCGGG.GGFFoGG.GG',
  '.FG...FG...GBBAAAAAAAAAABBBCC.G..GGG..G..G',
  '.............BBAAAAAAAAABBBCC.......GG.....',
  '..............BBBAAAAAABBBCCC',
  '...............CBBBBBBBBBCCC',
  '................CCCCCCCCCC',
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
  J: '#7a98ee',                               // crown jewel
};

const GERALD_OW_A = GOOSE_OW_A;
const GERALD_OW_B = GOOSE_OW_B;
const GERALD_BATTLE = GOOSE_BATTLE;

export const PARK_GEESE = {
  goose: {
    colors: GOOSE_C,
    ow: [GOOSE_OW_A, GOOSE_OW_B],
    battle: GOOSE_BATTLE,
  },
  gerald: {
    colors: GERALD_C,
    ow: [GERALD_OW_A, GERALD_OW_B],
    battle: GERALD_BATTLE,
  },
};

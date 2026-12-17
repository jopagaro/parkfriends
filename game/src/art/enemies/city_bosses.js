// city_bosses enemies (see enemies.js for the def format, kit.js for helpers).
import { mirror, patch, stamp, lift, hflip, recolor, shift, rim } from './kit.js';

// Empty transparent canvas to stamp parts onto.
const blank = (w, h) => Array.from({ length: h }, () => '.'.repeat(w));

// ============================================================ MAYOR TRASHLEY
const TRASH_C = {
  A: '#c4bccc', B: '#948aa6', C: '#665c7c',   // fur light -> dark
  M: '#4e4462',                               // bandit mask
  P: '#ec7aa8',                               // inner ear
  W: '#f6f0e4', V: '#d6ccbe',                 // cream muzzle / belly
  H: '#4a4660', h: '#34304a', I: '#77729a',   // top hat
  R: '#d84850', r: '#9c2c3c',                 // sash red / hat band
  S: '#fffdf4', s: '#d8d4e4',                 // sash white
  U: '#4a64c8', u: '#2a3a8a',                 // sash blue
  Y: '#f6d84a', y: '#c8962a', Z: '#fff09a',   // bottle-cap key gold
};

const TRASH_HAT = [
  '......IHHHHHHHHHHHhh..',
  '......IHHHHHHHHHHHhh..',
  '......IHHHHHHHHHHHhh..',
  '.....IHHHHHHHHHHHhh...',
  '.....IHHHHHHHHHHHhh...',
  '.....IHHHHHHHHHHHhh...',
  '....IHHHHHHHHHHHhh....',
  '....IHHHHHHHHHHHhh....',
  '....RRRRRRRRRRRRrr....',
  '....RRRRRRRRRRRRrr....',
  '....HHHHHHHHHHHHhh....',
  'I...HHHHHHHHHHHHhh...h',
  'IHHHHHHHHHHHHHHHHHHHHh',
  '.hhhhhhhhhhhhhhhhhhhh.',
];

const TRASH_HEAD_HALF = [
  '.CC.....AAAAAA',
  'CBBC..AAAAAAAA',
  'CPPBAAAAAAAAAA',
  'CPPBAAAAAAAAAA',
  '.CBAAAAAAAAAAA',
  '..AAAAAAAAAAAC',
  '.AAAAWWWWWAAAC',
  '.AAAWWWWWWWAAC',
  'AAMMMMMMMMMMAC',
  'AMMMMMMMMMMMMA',
  'AMMoooooooMMMA',
  'AMMMwwwwkwMMAW',
  'AMMMMwwwkkMMWW',
  'AAMMMMMMMMMWWW',
  'AAAMMMMMMMWWWW',
  'AAAAAMMWWWWWWW',
  '.AAAAWWWWWWW##',
  'AAAAWWWWWWWWW#',
  '..AAWWWWWWWWWo',
  '.....VWWWWWWWW',
  '......VVVVVVVV',
];
let TRASH_HEAD = rim(mirror(TRASH_HEAD_HALF), { A: 'B', W: 'V', B: 'C' }, 2);
TRASH_HEAD = stamp(TRASH_HEAD, [
  'wwwwkw',
  'wwwkkM',
], 18, 11);
// one eyebrow cocked
TRASH_HEAD = stamp(TRASH_HEAD, [
  '.WWWWW.',
  'WWWWWWW',
  'AAAAAAA',
], 17, 5);
// smug lopsided grin, right corner hitched up
TRASH_HEAD = stamp(TRASH_HEAD, [
  '...........o',
  '..........o.',
  'ooooooooo...',
], 10, 17);

const TRASH_BODY = [
  '..........AAAAAAAAAAAAAAAA........',
  '........AAAAAAAAAAAAAAAAAAAB......',
  '......AAAAAAAAAAAAAAAAAAAAAABB....',
  '....AAAAAAAWWWWWWWWWWWWAAAABBBB...',
  '...AAAAAAAWWWWWWWWWWWWWWAAoBBBB...',
  '..AAAAA.AAWWWWWWWWWWWWWWWAoBBBBB..',
  '.AAAAA..AWWWWWWWWWWWWWWWWAoBBBBB..',
  'AAAAA...AWWWWWWWWWWWWWWWWWAoBBBB..',
  'AABBB...AWWWWWWWWWWWWWWWWVAoBBBC..',
  'ABBBB...AWWWWWWWWWWWWWWWWVAoBBCC..',
  '.BBBBB..AWWWWWWWWWWWWWWWVVAoBCCC..',
  '..BBBBB.AWWWWWWWWWWWWWWWVVAoCCCC..',
  '...CoCoCAWWWWWWWWWWWWWWVVAAoCCC...',
  '....CCCCAAWWWWWWWWWWWWVVVAAoCCC...',
  '.......AAAWWWWWWWWWWWVVVAABBBB....',
  '.......AAAAWWWWWWWWWVVVAABBBBB....',
  '.......AAAAAAVVVVVVVVAAABBBBBB....',
  '........AAAAAAAAAAAAAAAABBBBB.....',
  '........AAAAAAAAoAAAAAAABBBB......',
  '.........AAAAAAAoAAAAAABBBB.......',
  '.........AAAAAA...AAAAABBB........',
  '.........BAAAAB...BAAABBC.........',
  '.........CCCCCC...CCCCCCC.........',
  '........CCoCoCC...CCoCoCCC........',
];

// diagonal mayoral sash, viewer-left shoulder to right hip
const TRASH_SASH = [
  'UUSR..................',
  'uUSSRR................',
  '.uUSSRR...............',
  '..uUSSRR..............',
  '...uUSSRR.............',
  '....uUSSRR............',
  '.....uUSSRR...........',
  '......uUSSRR..........',
  '.......uUSSRR.........',
  '........uUSSRR........',
  '.........uUSSRR.......',
  '..........uUSSRR......',
  '...........uUSSRR.....',
  '............uUSSRr....',
  '.............uUSsrr...',
  '..............uusrr...',
];

const TRASH_TAIL = [
  '.CC..........',
  'CAAC.........',
  'AAAA.........',
  'CCCC.........',
  'CAAAA........',
  '.AAAAC.......',
  '.CCCCCC......',
  '..AAAAAA.....',
  '...CCCCCCC...',
  '....AAAAAAAAA',
  '......CCCCCCC',
];

const TRASH_KEY = [
  '.yYyYy.',
  'yZYYYYy',
  'YYRRRYY',
  'yRRSRRy',
  'YYRRRYY',
  'yYYYYyy',
  '.yYyYy.',
  '...Yy..',
  '...Yy..',
  '...Yy..',
  '...Yy..',
  '...Yy..',
  '...YyYy',
  '...Yy..',
  '...YyYy',
];
const TRASH_ARM = [
  '.......CC.',
  '......CoCC',
  '......CoCC',
  '......BBBB',
  '......ABBB',
  '......ABBB',
  '.....AABBB',
  '....AAABBB',
  '..AAAABBB.',
  'AAAABBBB..',
  'AABBBB....',
];

let TRASH_BATTLE = blank(46, 57);
TRASH_BATTLE = stamp(TRASH_BATTLE, TRASH_TAIL, 0, 44);
TRASH_BATTLE = stamp(TRASH_BATTLE, TRASH_BODY, 5, 33);
TRASH_BATTLE = stamp(TRASH_BATTLE, TRASH_SASH, 12, 35);
TRASH_BATTLE = stamp(TRASH_BATTLE, TRASH_KEY, 37, 15);
TRASH_BATTLE = stamp(TRASH_BATTLE, TRASH_ARM, 32, 24);
TRASH_BATTLE = stamp(TRASH_BATTLE, TRASH_HEAD, 9, 12);
TRASH_BATTLE = stamp(TRASH_BATTLE, TRASH_HAT, 12, 0);

const TRASH_OW_A = [
  '.......IHHHHh.....',
  '.......IHHHHh.....',
  '....C.IHHHHh......',
  '...CBCRRRRRr......',
  '....IHHHHHHHHHh...',
  '...CBAAAAAAAA.....',
  '...BAAAAAWWWA.....',
  '...AAAAMMMMMMMW...',
  '...AAAMMwkMMWWWW..',
  '...AAAAMMMMWWWWW#.',
  '....AAAAAAWWWWoo..',
  '.....AAAAAWWWWW...',
  '.....USRAAAAAA.yYy',
  '....AAUSRAAAAAAYRY',
  'C...AAAUSRAAAAByYy',
  'AC..AAAAUSRAABBBY.',
  'CA..AAAAAUSRBBBYy.',
  '.CCAAAAAAAUSRBB...',
  '..AACAAAAAAURBB...',
  '...CAAAAAAAABB....',
  '.....AAAAABBB.....',
  '.....BBB.BBB......',
  '.....CCC.CCC......',
];


// ============================================================ BIG SAL
// Same plumage as the park pigeon, scaled up to a rooftop crime boss.
const SAL_C = {
  A: '#c4c2da', B: '#9896b6', C: '#6c6888',   // body grays, light -> dark
  N: '#4fae8e', n: '#7a58a4',                 // iridescent neck green / purple
  R: '#f08a3a', K: '#4e4460', b: '#ece8f4',   // eye, beak, cere
  F: '#e8788a', f: '#b84a6a',                 // feet
  Y: '#f6d84a', y: '#c8962a', Z: '#fff09a',   // gold chain
  T: '#9a7a5a', t: '#765a40', G: '#54402e',   // flat cap tweed
  D: '#f4d49a', d: '#d8a860', e: '#a8743c',   // breadstick
};

const SAL_HALF = [
  '................AAAAAAAAAA',
  '..............AAAAAAAAAAAA',
  '.............AAAAAAAAAAAAA',
  '.............AAAAAAAAAAAAA',
  '.............AAAAAAAAAAAAA',
  '.............AAAAAAAAAAAAA',
  '.............ACCCCCCAAAAAA',
  '.............ABBBBBBAAAAAA',
  '.............AooooooAAAAbb',
  '.............ARRkwRRAAAAKK',
  '.............AARRRRAAAAAKK',
  '..............AAAAAAAAAAKK',
  '..............AAAAAAAAAAAK',
  '...............AAAAAAAAAAA',
  '...............nNNNNNNNNNN',
  '..............nnNNNNNNNNNN',
  '.............nnnnNNNNNNNNN',
  '.......BBBBBBnnnnnNNNNNNNN',
  '....AAAAAAABBBnnnnnnnNNNNN',
  '..AAAAAAABBBBBBnnnnnnnnnNN',
  '.AAABBBBBBBBBBBAAnnnnnnnnn',
  'BBBBBBBBBBBBBBAAAAAAnnnnnn',
  'BBBBBBBBBBBBBAAAAAAAAAAAAA',
  'BBBBBBBBBBBBoAAAAAAAAAAAAA',
  'BBBBBBBBBBBoAAAAAAAAAAAAAA',
  'BBBBBBBBBBBoAAAAAAAAAAAAAA',
  'CBBBBBBBBBBoAAAAAAAAAAAAAA',
  'CBBBBBBBBBBoAAAAAAAAAAAAAA',
  'CCBBBBBBBBBBoAAAAAAAAAAAAA',
  'CCBBBBBBBBBBoAAAAAAAAAAAAA',
  'CCCBBBBBBBBBBoAAAAAAAAAAAA',
  'CCCBBBBBBBBBBoAAAAAAAAAAAA',
  'CCCBBBBBBBBBBBoAAAAAAAAAAA',
  'CCCBBBBBBBBBBBoAAAAAAAAAAA',
  'CCCBBBBBBBBBBBBoAAAAAAAAAA',
  'CCCCBBBBBBBBBBBBoAAAAAAAAA',
  'CCCCBBBBBBBBBBBBBoAAAAAAAA',
  'CCCCCBBBBBBBBBBBBBBAAAAAAA',
  '.CCCCCBBBBBBBBBBBBBBBBAAAA',
  '.CCCCCCCBBBBBBBBBBBBBBBBBB',
  '..CCCCCCCCCCCCCCCCCCCCCCCC',
  '...CCCAAAAAAAAAAAAAAAAAAAA',
  '...CCCAAAAAAAAAAAAAAAAAAAA',
  '....CCBAAAAAAAAAAAAAAAAAAA',
  '....CCBBAAAAAAAAAAAAAAAAAA',
  '.....CCBBAAAAAAAAAAAAAAAAA',
  '.....CCCBBBAAAAAAAAAAAAAAA',
  '......CCCBBBBBAAAAAAAAAAAA',
  '.......CCCCBBBBBBBBAAAAAAA',
  '........CCCCCCBBBBBBBBBBBB',
  '.......CCoCCCCCCCCCCCCCCCC',
  '.......C.C.......FF.......',
  '.................Ff.......',
  '...............FFFFF......',
  '..............FF.F.FF.....',
];
let SAL_BATTLE = rim(mirror(SAL_HALF), { A: 'B', B: 'C', N: 'n' }, 3);
// heavy-lidded eyes both glance the same way (right eye restamped)
SAL_BATTLE = stamp(SAL_BATTLE, ['RRkwRR', '.RRRR.'], 32, 9);
// wings folded like crossed arms: the left wing lies on top, its
// primaries fanned in steps; the right wing's tips peek out underneath
SAL_BATTLE = stamp(SAL_BATTLE, [
  '..AAAAAAAAAAAAAAAAAAAAAAAAA..........',
  'BBBBBBBBBBBBBBBBBBBBBBBBBBBBBo.......',
  'BBBBBBBBBBBBBBBBBBBBBBBBoooooBBo.....',
  'CBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBo...',
  'CCBBBBBBBBBBBBBBBBBBBBBBBBBooooBBBBo.',
  'CCCBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBo.',
  '.CCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCo..',
  '...ooooooooooooooooooooooooooooooo...',
], 2, 35);
// beak: cere lumps over a stubby hooked bill
SAL_BATTLE = stamp(SAL_BATTLE, [
  '.bb.',
  'KKKK',
  'KKKK',
  '.KK.',
], 24, 8);
// gold chain, slung crooked: the medallion has slid off-center
SAL_BATTLE = stamp(SAL_BATTLE, [
  'Yy..........................yY',
  '.yY........................Yy.',
  '..Yy......................yY..',
  '...yY....................Yy...',
  '....YyY................yYy....',
  '......yYyY..........YyYy......',
  '..........YyYyYyYyYy..........',
  '...........YY.................',
  '..........YZZYy...............',
  '.........YZYYYYy..............',
  '.........YZYYYYy..............',
  '.........YYYYYyy..............',
  '..........yYyyy...............',
], 10, 19);
// breadstick clamped in the beak like a stogie
SAL_BATTLE = stamp(SAL_BATTLE, [
  'DDDD................',
  'ddddDDDD............',
  '....deddDDDD........',
  '........ddedDDDD....',
  '............dddeDDDe',
  '................ddde',
], 28, 10);
// flat cap, pulled low and a hair off-center
const SAL_CAP = [
  '.........TTTTTTTTTt.........',
  '.....TTTTTTTTTTTTTTTTtt.....',
  '...TTTTTTTTTTTTTTTTTTTTttt..',
  '..TTTTTTTTTTTTTTTTTTTTTTttt.',
  '.TTTTTTTTTTTTTTTTTTTTTTTtttt',
  'TTTTTTTTTTTTTTTTTTTTTTTttttt',
  'tttttttttttttttttttttttttttt',
  '.GGGGGGGGGGGGGGGGGGGGGGGGGG.',
];
SAL_BATTLE = [...blank(52, 3), ...SAL_BATTLE];
SAL_BATTLE = stamp(SAL_BATTLE, SAL_CAP, 13, 0);

const SAL_OW_A = [
  '...........tTTTt......',
  '..........TTTTTTtt....',
  '..........ttttttttGG..',
  '..........AAAAAAAAA...',
  '..........AAAABBBBAb..',
  '..........AAAAooooAbK.',
  '..........AAAAAwkRAKKD',
  '..........nAAAAAAAADDd',
  '.........nNNAAAAAA..dd',
  '........nNNnNNYyYA....',
  '.....BBBnnYyYyYAAA....',
  '...BBBBBBBBBByAAAAA...',
  '.BBBBBoBBBBBBBAAAAAA..',
  'CCCBBBBoBBBBBBAAAAAA..',
  '.CCCCBBBoBBBBBAAAAAA..',
  'CCCCCCBBBoBBBAAAAAA...',
  '..CCCCCCBBBBBAAAAA....',
  '.....CCCCCBBBBBAA.....',
  '..........F...F.......',
  '.........FF..FF.......',
].map(r => r + '.');
const SAL_OW_B = patch(SAL_OW_A.map((r, i) => (i < 9 ? '.' + r.slice(0, -1) : r)), {
  18: '...........F.F.........',
  19: '..........FF.FF........',
});

// ============================================================ POSSESSED VENDING MACHINE
const VEND_C = {
  R: '#e05a5a', r: '#a83a48', d: '#7a2a3e', T: '#f49080', E: '#f07a6a', // cabinet
  y: '#fff09a', Y: '#f2d24a',                                         // marquee
  G: '#b8f4d8', h: '#3a9a96', H: '#2a6e70',                           // haunted glow glass
  s: '#dcdae6', S: '#8a88a6',                                         // coils
  a: '#f8b860', A: '#e88838', q: '#b8582a',                           // chips
  p: '#ffb4cc', P: '#ec7aa8',                                         // pink snack
  b: '#b8ccff', B: '#7a98ee',                                         // blue snack
  c: '#94603e', C: '#6e4230', u: '#c89a28',                           // candy bar
  m: '#4e4a62', M: '#8a88a6', n: '#3e3a50',                           // panel / buttons
  L: '#9bdc6e', l: '#58a84a',                                         // price LCD
  F: '#5e5a72',                                                       // flap
};

const VEND_BATTLE = [
  '....TTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTT',
  '..TTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTdd',
  'TTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTdddd',
  'ERRRRRRRRRRRRRRRRRRRRRRRRRRRRRRrrdddddd',
  'ERyyyyyrrryryyryyryyrrryryryyyyrrdddddd',
  'ERyyyyyryyyrryryryryryyyrryyyyyrrdddddd',
  'ERyyyyyrrryryrryrrryryyyryyyyyyrrdddddd',
  'ERyyyyyyyryryyryryryryyyrryyyyyrrdddddd',
  'ERyyyyyrrryryyryryryrrryryryyyyrrdddddd',
  'ERYYYYYYYYYYYYYYYYYYYYYYYYYYYYYrrdddddd',
  'ERRRRRRRRRRRRRRRRRRRRRRRRRRRRRRrrdddddd',
  'EooooooooooooooooooooooooRMmmmmrrdddddd',
  'EohGGGGGGGhhhhhGGGGGGGhhoRMmmmmrrdddddd',
  'EoGooooooGGhhhGoooooooGhoRMLLLmrrdddddd',
  'EoGwwwwkkwGhhhGooowkkwGhoRMLLlmrrdddddd',
  'EoGwwwwkkwGhhhGwwwwkkwGhoRMmmmmrrdddddd',
  'EohGwwwwwGhhhhhGwwwwwGhhoRMmmmmrrdddddd',
  'EohhGGGGGhhhhhhhGGGGGhhhoRMMmMmrrdddddd',
  'EoGGhhhhhhhhhhGhhhhhhhhhoRMnmnmrrdddddd',
  'EoGhhhhhhGhhhhhhhhhGhhhhoRMmmmmrrdddddd',
  'EohAaAaPpPpBbBbYyYyAaAahoRMMmMmrrdddddd',
  'EohaaaApppPbbbByyyYaaaAhoRMnmnmrrdddddd',
  'EohaqaApwpPbwbByryYaqaAhoRMmmmmrrdddddd',
  'EohaaaApppPbbbByyyYaaaAhoRMMmMmrrdddddd',
  'EosSsSsSsSsSsSsSsSsSsSsSoRMnmnmrrdddddd',
  'EoHHHHHHHHHHHHHHHHHHHHHHoRMmmmmrrdddddd',
  'EohhhhhhhhhhhhhhhhhhhhhhoRMMmMmrrdddddd',
  'EohhhhhhhhhhhhhhhhhhhhhhoRMnmnmrrdddddd',
  'EohYyYyBbBbAaAaPpPpYyYyhoRMmmmmrrdddddd',
  'EohyyyYbbbBaaaApppPyyyYhoRMmmmmrrdddddd',
  'EohyryYbwbBaqaApwpPyryYhoRMmmmmrrdddddd',
  'EohyyyYbbbBaaaApppPyyyYhoRMM#mmrrdddddd',
  'EosSsSsSsSsSsSsSsSsSsSsSoRMm#mmrrdddddd',
  'EoHHHHHHHHHHHHHHHHHHHHHHoRMm#mmrrdddddd',
  'EohhhhhhhhhhhhhhhhhhhhhhoRMm#Mmrrdddddd',
  'EohhhhhhhhhhhhhhhhhhhhhhoRMmmmmrrdddddd',
  'EohPpPpAaAahhhhBbBbPpPphoRMmmmmrrdddddd',
  'EohpppPaaaAhhhhbbbBpppPhoRM###mrrdddddd',
  'EohpwpPaqaAhhhhbwbBpwpPhoRMnnnmrrdddddd',
  'EohpppPaaaYccchbbbBpppPhoRMmmmmrrdddddd',
  'EosSsSsSsSscCcccsSsSsSsSoRMmmmmrrdddddd',
  'EoHHHHHHHHHHCCCccYHHHHHHoRMmmmmrrdddddd',
  'EohhhhhhhhhhhhCCChhhhhhhoRMnnnmrrdddddd',
  'EohhhhhhhhhhhhhhhhhhhhhhoRM###mrrdddddd',
  'EohhhhhhhhhhhhhhhhhhhhhhoRM###mrrdddddd',
  'EohhhhhhhhhhhhhhhhhhhhhhoRM###mrrdddddd',
  'EohhhhhhhhhhhhhhhhhhhhhhoRMmmmmrrdddddd',
  'EooooooooooooooooooooooooRMmmmmrrdddddd',
  'ERRRRRRRRRRRRRRRRRRRRRRRRRRRRRRrrdddddd',
  'ERRRRRRRRRRRRRRRRRRRRRRRRRRRRRRrrdddddd',
  'ERooooooooooooooooooooooRRrrrrrrrdddddd',
  'ERoFFFFFFFFFFFFFFFFFFFFoRRrMMMrrrdddddd',
  'ERo####################oRRrMnMrrrdddddd',
  'ERo####################oRRrMnMrrrdddddd',
  'ERo####################oRRrMMMrrrdddddd',
  'ERooooooooooooooooooooooRRrrrrrrrdddddd',
  'ERRRRRRRRRRRRRRRRRRRRRRRRRRRRRRrrdddddd',
  'Errrrrrrrrrrrrrrrrrrrrrrrrrrrrrrrdddd..',
  'Errrrrrrrrrrrrrrrrrrrrrrrrrrrrrrrdd....',
  '..mmmm......................mmmm.......',
  '..mmmm......................mmmm.......',
  '...mm........................mm........',
];

const VEND_OW_A = [
  '.TTTTTTTTTTTTT..',
  'dTTTTTTTTTTTTTTT',
  'ddERRRRRRRRRRRRr',
  'ddEyryryryryyyyr',
  'ddERRRRRRRRRRRRr',
  'ddEoooooooooMmmr',
  'ddEoGGGhGGGoMLLr',
  'ddEooooGooooMmmr',
  'ddEowwkGwwkoMnMr',
  'ddEowwwGwwwoMnMr',
  'ddEohGGhGGhoMmmr',
  'ddEosSsSsSsoM#mr',
  'ddEoaApPhBboM#mr',
  'ddEosSsScSsoMmmr',
  'ddEoooooooooMmmr',
  'ddERRRRRRRRRRRRr',
  'ddERoooooooRRRRr',
  'ddERo#####oRMMRr',
  'ddERoooooooRRRRr',
  'ddrrrrrrrrrrrrrr',
  '..mm........mm..',
];
// hop: the cabinet leaves the ground, stubby feet dangling
const VEND_OW_B = [
  ...VEND_OW_A.slice(0, 20),
  '...m........m...',
  '................',
  '................',
];

// ============================================================ OFFICER GRUMBLE
const GRUM_C = {
  U: '#4a64c8', V: '#7a98ee', u: '#2a3a8a',   // uniform blue
  P: '#3a4688', p: '#2a3266',                 // trousers
  T: '#262c52', b: '#b8ccff',                 // tie / hat band, collar
  K: '#3e3a50', G: '#6e6a88',                 // visor, belt, shoes
  s: '#eeac80', S: '#c47a58', z: '#ffd4ac',   // skin
  q: '#f39a86', Q: '#d06a5a',                 // big red nose
  M: '#8a5a32', m: '#5e3a22', j: '#b07a44',   // brows + mustache
  Y: '#f6d84a', y: '#c8962a', Z: '#fff09a',   // badge, pencil
  e: '#ec7aa8',                               // eraser
  W: '#fbeec8', l: '#b4b2c8', R: '#d84850', r: '#9c2c3c', // citation pad
};

const GRUM_BATTLE = [
  '...........VVVUUUUUUUUUUuuu...........',
  '........VVVUUUUUUUUUUUUUUUUuuu........',
  '......VVUUUUUUUUUUYYUUUUUUUUUuuu......',
  '.....VUUUUUUUUUUUYZYYUUUUUUUUUuuu.....',
  '....VUUUUUUUUUUUUYYyYUUUUUUUUUUuuu....',
  '....UUUUUUUUUUUUUYyyYUUUUUUUUUUuuu....',
  '.....uuuuuuuuuuuuuYyuuuuuuuuuuuuu.....',
  '.......TTTTTTTTTTTTTTTTTTTTTTTT.......',
  '.......TTTTTTTTTTTTTTTTTTTTTTTT.......',
  '......GKKKKKKKKKKKKKKKKKKKKKKKKK......',
  '.......KKKKKKKKKKKKKKKKKKKKKKKK.......',
  '........SSSSSSSSSSSSSSSSSSSSSS........',
  '........szmmmmssssssssssmmmmSS........',
  '......ssszssmmmmmssssmmmmmssSSSS......',
  '......SssssssssmmssssmmsssssSSSS......',
  '......sSssoooooossqqssooooosSSSs......',
  '......ssssossssssqzqqQwkkwsoSSSS......',
  '......ssssssssssqzqqqQssssssSSSS......',
  '........ssssssssqqqqQQssssssSS........',
  '........sssssssMMMMMMMMsssssSS........',
  '........ssssjjMMMMMMMMMMjMMsSS........',
  '........ssMjjMMMMMMMMMMMMMjMMS........',
  '.......MsMMMMMMMMMMMMMMMMMMMMmm.......',
  '.......mMMMMMmmMMmmmmmmMMmMMMmm.......',
  '........mMmmsmsmmssssssmmsmmmm........',
  '........m.SmSSSSooooooSSSSmS.m........',
  '.......UUUUUUUbobbTTbbobUUUUUUU.......',
  '....UUUUUUUUUUUbbbTTbbbUUUUUUUUUUU....',
  '...VVUUUUUUUUUUUUTTTTUUUUUUUUUUUUuu...',
  '...VVUUUoUUUeeUUUTTTTUUUUYUYUoUUUuu...',
  '...VVUUUoUuuueeUUTTTTUUUYZYYyoUUUuu...',
  '...VVUUUoUooooYyUUTTUUUUYYyYyoUUUuu...',
  '...VVUUUoUUUUzsssUUUUUUUUYyyUoUUUuu...',
  '...UUUUUUUUUossssyRRRRRRRRRUUoUUUuu...',
  '...UUUUUUUUUUsSSsYyrrrrrrrRUUoUUUuu...',
  '...uuuuuuuuuuUSSUUzzWWWWWWWUUoUUUuu...',
  '...UUUUUoUUUUUUUUUWkkllllWssSoUUUuu...',
  '...UUUUUUUUUUUUUUUWWWWWWWWsSSUUUUuu...',
  '..UUUUUUUUUUUUUUUUWlllllWWssSUUUUuuu..',
  '..UUUUUUUUUUUUUUUUWWWWWWWWsSSuUUUUou..',
  '..UUUUUUUUUUUUUUUUWllllWWWWUUuUUUUUo..',
  '..UUUUUUUUUUUUUUUUWWWWWWWWWUUuuuuuuu..',
  '..UUUUUUUUUUUUUUUUWlllllllWUUUUUUuuu..',
  '..UUUUUUUUUUUUUUUUWWWWWWWWWUUUUUUuuu..',
  '..UUUUUUUUUUUUUUUUlllllllllUUUUUUuuu..',
  '..UUUUUUUUUUUUUUUUUUUUUUUUUUUUUUUuuu..',
  '..KKKKKKKKKKKKKKKZYYYKKKKKKKKKKKKKKK..',
  '..KKKKKKKKKKKKKKKYkkYKKKKKKKKKKKKKKK..',
  '....PPPPPPPPPPPPPPPPPPPPPPPPPppppp....',
  '....PPPPPPPPPPPPPPPPPPPPPPPPPppppp....',
  '....PPPPPPPPPPPPPPooPPPPPPPPPppppp....',
  '....PPPPPPPPPPPPPPooPPPPPPPPPppppp....',
  '....PPPPPPPPPPPPPPooPPPPPPPPPppppp....',
  '.....PPPPPPPPPPppp..PPPPPPPPPppppp....',
  '.....PPPPPPPPPPppp..PPPPPPPPPppppp....',
  '.....PPPPPPPPPPppp..PPPPPPPPPppppp....',
  '...GGGKKKKKKKKKKK....GGGKKKKKKKKKK....',
  '...KKKKKKKKKKKKKK....KKKKKKKKKKKKKK...',
  '....KKKKKKKKKKKKK....KKKKKKKKKKKKK....',
  '......................................',
];

const GRUM_OW_A = [
  '.....VUUUUUu....',
  '....VUUUUUYUu...',
  '....UUUUUUUUu...',
  '....uuuuuuuuu...',
  '.....TTTTTTTKKK.',
  '.....MMsssssss..',
  '....sMMssssmmm..',
  '....sSMsssssoo..',
  '....sSsssssqqq..',
  '.....sssssMqQQ..',
  '.....ssMMMMMMMm.',
  '......sssmMoomm.',
  '.......SSSSSm...',
  '.....UUUUbTUU...',
  '....VUUUUUTUWWW.',
  '....UUUoUUUsWlW.',
  '....UUUUoUUsWWW.',
  '....UUUUUuuUWlW.',
  '....UUUUUUUuuu..',
  '....KKKKKYKKKK..',
  '.....PPPPPPPp...',
  '.....PPp.PPPp...',
  '.....PPp..PPp...',
  '....KKKK..KKKK..',
];
const GRUM_OW_B = patch(GRUM_OW_A, {
  20: '.....PPPPPPPp...',
  21: '......PPPPPp....',
  22: '......PPPPp.....',
  23: '.....KKKKKK.....',
});

// ============================================================ DEFS
export const CITY_BOSSES = {
  trashley: {
    colors: TRASH_C,
    ow: [TRASH_OW_A, lift(TRASH_OW_A, 2)],
    battle: TRASH_BATTLE,
  },
  bigsal: {
    colors: SAL_C,
    ow: [SAL_OW_A, SAL_OW_B],
    battle: SAL_BATTLE,
  },
  vending: {
    colors: VEND_C,
    ow: [VEND_OW_A, VEND_OW_B],
    battle: VEND_BATTLE,
  },
  grumble: {
    colors: GRUM_C,
    ow: [GRUM_OW_A, GRUM_OW_B],
    battle: GRUM_BATTLE,
  },
};

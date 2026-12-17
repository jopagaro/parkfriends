// Construction zone enemies (see enemies.js for the def format, kit.js for helpers).
import { mirror, patch, stamp, lift, hflip, recolor, shift, rim } from './kit.js';

const blank = (rows, n) => [...rows, ...Array(n).fill('.'.repeat(rows[0].length))];

// ------------------------------------------------------------ traffic cone
const CONE_C = {
  A: '#f8b860', B: '#e88838', C: '#b8582a',   // orange light / mid / shade
  W: '#fffdf4', V: '#d8d4e2', U: '#a8a2b4',   // reflective bands
  D: '#6e6a88', E: '#4e4a62', F: '#3a3650',   // rubber base
};
const CONE_OW_A = [
  '.....AB.....',
  '.....ABB....',
  '....AABBC...',
  '....WWWVV...',
  '...AoBBBoC..',
  '...ABoBoBC..',
  '...AwkBwkC..',
  '..AABoooBCC.',
  '..WWWWWWVVU.',
  '..AABBBBBBC.',
  '.AABBBBBBBCC',
  'DDDDDDDDDDEE',
  '.EEEEEEEEEE.',
];
// hop: whole cone leaves the ground, brows clench
const CONE_OW_B = blank(patch(CONE_OW_A, { 5: '...AooBooC..' }), 2);

const CONE_HALF = [
  '..............B',
  '..............B',
  '.............BA',
  '.............BA',
  '............BAB',
  '............BAB',
  '............WWW',
  '...........WWWW',
  '...........WWWW',
  '..........BAABB',
  '..........BAABB',
  '.........BAABBB',
  '.........BAABBB',
  '........BAABBBB',
  '........BAABBBB',
  '........BAABBBB',
  '.......BAABBBBB',
  '.......BAABBBBB',
  '......BAAABBBBB',
  '......BAAABBBBB',
  '.....BAAABBBBBB',
  '.....WWWWWWWWWW',
  '....WWWWWWWWWWW',
  '....WWWWWWWWWWW',
  '...BAAAABBBBBBB',
  '...BAAAABBBBBBB',
  '...BAAAABBBBBBB',
  '..BAAAABBBBBBBB',
  '..BAAAABBBBBBBB',
  '.BAAAABBBBBBBBB',  'DDDDDDDDDDDDDDD',
  'DDDDDDDDDDDDDDD',
  'EEEEEEEEEEEEEEE',
  '.EEEEEEEEEEEEEE',
];
const CONE_FACE = [
  '.oo........oo.',
  '...ooo..ooo...',
  '..www....www..',
  '..wkkw..wkkw..',
  '..wkkw..wkkw..',
  '..............',
  '....oooooo....',
  '...o......o...',
];
const CONE_SCUFF = [
  'C...',
  '.CC.',
  '...C',
];

// ------------------------------------------------------------ jackhammer
const JACK_C = {
  R: '#f07a6a', Q: '#d84850', q: '#9c2c3c',   // housing
  G: '#4e4a62', g: '#34304a',                 // rubber grips
  M: '#f4f2f8', S: '#dcdae6', s: '#b4b2c8', t: '#8a88a6', T: '#5c5a78', // steel
  h: '#f2d24a', H: '#c89a28',                 // air hose
};
const JACK_OW_A = [
  '....RRRRQQ....',
  'GG.RRRRQQQq.GG',
  'GG.RwkQQwkq.Gg',
  'GSSRQQQQQQqssg',
  '...RowowoQq...',
  '...qqqqqqqq...',
  '....SSSsst....',
  '......Ss......',
  '......Ss......',
  '......Ss......',
  '......St......',
  '.....TTTt.....',
  '......Tt......',
  '.......T......',
];
const JACK_OW_B = blank(patch(JACK_OW_A, {
  0: 'GG..RRRRQQ..Gg',
  1: 'GG.RRRRQQQq.Gg',
  2: 'GG.RooQQooq.Gg',
  4: '...RooooQQq...',
}), 2);

const JACK_HALF = [
  '.GG..........',
  'GGGg.........',
  'GGGg.........',
  'ooog.........',
  'GGGg.........',
  'ooog.........',
  'GGGg.....RRRR',
  'GGGg...RRRRRR',
  'GGGg..RRRRRRR',
  'GGGgSSRQQQQQQ',
  'ggggssRQQQQQQ',
  '......RQQQQQQ',
  '......RQQQQQQ',
  '......RQQQQQQ',
  '......RQQQQQQ',
  '......RQQQQQQ',
  '......RQQQQQQ',
  '......RQQQQQQ',
  '......RQQQQQQ',
  '......RQQQQQQ',
  '......RQQQQQQ',
  '......qqqqqqq',
  '........MSSSS',
  '........SSSSS',
  '.........tttt',
  '...........SS',
  '...........SS',
  '...........SS',
  '...........SS',
  '...........SS',
  '...........SS',
  '...........SS',
  '...........SS',
  '...........SS',
  '...........SS',
  '..........TTT',
  '..........TTT',
  '...........TT',
  '...........TT',
  '............T',
];
const JACK_FACE = [
  '..........ooo',
  'wwww.....www.',
  'wwkk.....www.',
  'wwkk.....kww.',
  'wwww.....kww.',
  '.............',
  'oooooooooo...',
  'owwowwowwo...',
  'oooooooooo...',
];
const JACK_VENTS = [
  'o.o.o.o',
  'o.o.o.o',
];
const JACK_HOSE = [
  '.hhh..',
  '...hh.',
  '....hh',
  '....hH',
  '....hH',
  '...hH.',
  '..hH..',
  '.hH...',
  '.hH...',
  '..hH..',
  '...TT.',
];

// ------------------------------------------------------------ empty hard hat
const HAT_C = {
  Y: '#fff09a', y: '#f2d24a', Z: '#c89a28',   // hat
  e: '#fff6b8',                               // eye glint in the dark
  P: '#ec7aa8',                               // sticker
};
const HAT_OW_A = blank([
  '....YYYYyy....',
  '..YYYyyyyyyZ..',
  '.YYyyyyyyyyyZ.',
  '.YyyyyyyyyyyZ.',
  '.yyyyyyyyyyyZ.',
  'yyyyyyyyyyyyyY',
  'ZZZZZZZZZZZZZZ',
  '..####eew#eew.',
  '...###ee##ee#.',
  '....######....',
], 2);
const HAT_OW_B = blank(HAT_OW_A.slice(0, 10), 3);

const HAT_HALF = [
  '.............yyyyyy',
  '..........yyyyyyyyy',
  '........yYYyyyyyyyy',
  '.......yYYyyyyyyyyy',
  '......yYYyyyyyyyyyy',
  '.....yYYyyyyyyyyyyy',
  '....yYYyyyyyyyyyyyy',
  '....yYyyyyyyyyyyyyy',
  '....yYyyyyyyyyyyyyy',
  '....yyyyyyyyyyyyyyy',
  '....yyyyyyyyyyyyyyy',
  '....yyyyyyyyyyyyyyy',
  '....ZZZZZZZZZZZZZZZ',
  'YYYYYYYYYYYYYYYYYYY',
  'yyyyyyyyyyyyyyyyyyy',
  '.ZZZZZZZZZZZZZZZZZZ',
  '...################',
  '....###############',
  '....###############',
  '.....##############',
  '......#############',
  '........###########',
  '...........########',
  '...............####',
];
const HAT_RIDGE = Array(13).fill('ZYYyyZ');
const HAT_EYES = [
  '.eeew.......eeew.',
  'eeeeee.....eeeeee',
  '.eeee.......eeee.',
];
const HAT_STICKER = [
  'PP.PP',
  'PPPPP',
  '.PPP.',
  '..P..',
];

// ------------------------------------------------------------ caution tape
const TAPE_C = {
  L: '#fff09a', Y: '#f2d24a', y: '#c89a28',   // printed front: light / mid / shade
  X: '#d8b440', x: '#b08a28',                 // the back side, seen in the folds
};
const TAPE_OW_A = [
  '............LL',
  '....LL......oo',
  '...LoYL....Lwk',
  '..LYyyYL..LYyy',
  'LLYy..yYLLYy..',
  'Yoy....yoYy...',
  'yy......yy....',
];
const TAPE_OW_B = [
  '............LL',
  '......LL....oo',
  'L....LYYL..Lwk',
  'YL..LoyyYLLYyy',
  'yYLLYy..yoYy..',
  '.yoYy....yy...',
  '..yy..........',
];
const TAPE_BT = [
  '..................................LLLLLLLL....',
  '......xxLLLLLLLLLLLLLLLLLLLLLLLLLLYYYYYYYY....',
  '.....xxxYYYYYYYYYYYYYYYYYYYYYYYYYYYYYYYYYY....',
  '....XxxxYYYYYYYYYYYYYYYYYYYYYYYYYYYYYYYYYY....',
  '...XXxx.YYYYYYYYYYYYYYYYYYYYYYYYYYYYYYYYYY....',
  '...XXx..YYYYYYYYYYYYYYYYYYYYYYYYYYYYYYYYYY....',
  '..XXXx..YYYYYYYYYYYYYYYYYYYYYYYYYYyyyyyyyy....',
  '..XXX...yyyyyyyyyyyyyyyyyyyyyyyyyy............',
  '..XXX.........................................',
  '..XXX.........................................',
  '..XXX.........................................',
  '..XXX...LLLLLLLLLLLLLLLLLLLLLLLLLLLLLLXX......',
  '..XXXx..YYoooYYoYYoYoYoooYoYoooYoYYoYYXXX.....',
  '...XXx..YYoYYYoYoYoYoYYoYYoYoYoYooYoYYXXXx....',
  '...XXxx.YYoYYYoooYoYoYYoYYoYoYoYoYooYY.XXxx...',
  '....XxxxYYoYYYoYoYoYoYYoYYoYoYoYoYYoYY..Xxx...',
  '.....xxxYYoooYoYoYoooYYoYYoYoooYoYYoYY..Xxxx..',
  '......xxyyyyyyyyyyyyyyyyyyyyyyyyyyyyyy...xxx..',
  '.........................................xxx..',
  '.........................................xxx..',
  '...LL....................................xxx..',
  '..YYYLLLLLLLLLLLLLLLLLLLLLLLLLLLLLLLLL...xxx..',
  '....YYYoooYYoYYoYoYoooYYYYYYYYYYYYYYYY..Xxxx..',
  '..YYYYYoYYYoYoYoYoYYoYYYYYYYYYYYYYYYYY..Xxx...',
  '...YYYYoYYYoooYoYoYYoYYYYYYYYYYYYYYYYY.XXxx...',
  '....YYYoYYYoYoYoYoYYoYYYYYYYYYYYYYYYYYXXXx....',
  '...yyYYoooYoYoYoooYYoYYYYYYYYYYYYYYYYYXXX.....',
  '.....yyyyyyyyyyyyyyyyyyyyyyyyyyyyyyyyyXX......',
];
const TAPE_FACE = [
  'ooo.ooo',
  'wkk.wkk',
  'www.www',
  '.......',
  '..ooo..',
];

// ------------------------------------------------------------ cement mixer
const MIX_C = {
  T: '#9ae6dc', t: '#4cb4ac', u: '#24807e',   // drum
  Y: '#f6d84a', y: '#c89a28',                 // painted stripe
  M: '#dcdae6', m: '#9894b0',                 // opening rim / yoke steel
  c: '#a8a2b4', C: '#7a7690',                 // wet cement
  R: '#e8604e', r: '#a83a3c',                 // stand
  N: '#4e4a62', n: '#a8a2b4',                 // tyres / hubs
};
const MIX_OW_A = [
  '...........MMMm',
  '..........MC##m',
  '........TTMC#cm',
  '...M.TTTTTTMccm',
  '..TMTTTTTTTtmm.',
  '.uTMwkTTwktttu.',
  '.uTMtttttttuu..',
  '.utMttooootuu..',
  '.utMtttttttu...',
  '..umuuuuuuu....',
  'N..m..Mm..NN...',
  '.RRRRRRRRNNNN..',
  '..Rr.....NnnN..',
  '..NN......NN...',
];
const MIX_BT = [
  '...............................MMMM..',
  '.............................MMmmmmM.',
  '............................MmC####m.',
  '...........................MmC####Cm.',
  '...........................MC####cCm.',
  '..........................MmC###cccm.',
  '........................TTMC###ccccm.',
  '.....................YYYTTMmCccccCmm.',
  '.................TTTTYYYTTTMmCccCmm..',
  '......MM.....TTTTTTTTYYYTTTMmmCmmm...',
  '.....MMMMTTTTTTTTTTTYYYTTTttmmcmm....',
  '.....TMMTTTTTTTTTTTTYYYTttttttc......',
  '....TToMTTTTTTTTTTTTYYYtttttuucc.....',
  '..uTTTMMTooooTTooootYYYtttttuu.c.....',
  '.uoTTTMMTwkkwttwkkwtYYYtttttuu.......',
  '.uoTTToMTwwwwttwwwwtYYYtttuuuu.......',
  '.uoTTtMMttttttttttttYYYtttuu.........',
  '.uoTttMMtttttttttttYYYttuuuu.........',
  '.uotttoMtttoooooottYYYttuuuu.........',
  '.uotttMMtttotttttttYYyuuuu...........',
  '.uotttMMtttttttttuuyyyuuuu...........',
  '.uouttoMtttttuuuuuuyyyuu.............',
  '.uouutMMtuuuuuuuuuuyyyuu.............',
  '.uouuummuuuuuuuuuuuyy................',
  '..uuuuomuuuuuuuuu....................',
  '....uummuuuuMMm......................',
  'NN...ummu...MMm......NNNN............',
  '.RR..mmmm...MMm.....NNNNNN...........',
  '..RR..mm....MMm....NNNnnNNN..........',
  '...RRRRRRRRRRRRRRRRNNnMMnNN..........',
  '...rrrrrrrrrrrrrrrrNNnMMnNN..........',
  '....Rr.............NNNnnNNN..........',
  '....Rr..............NNNNNN...........',
  '...NNNN..............NNNN............',
];

// recolor a vertical band of columns (the drum's painted stripe)
function band(rows, cols, map) {
  return rows.map(r => r.split('').map((ch, i) => (cols.includes(i) ? (map[ch] ?? ch) : ch)).join(''));
}
const STRIPE = { T: 'Y', t: 'Y', u: 'y' };

// ------------------------------------------------------------ dust bunny
const DUST_C = {
  A: '#e4e2ec', B: '#b8b6cc', C: '#8a88a6',   // fluff light / mid / shade
  n: '#ec7aa8',                               // nose
  b: '#4a64c8', d: '#2a3a8a',                 // a lost shirt button
  h: '#6e4230',                               // a stray hair
};
const DUST_OW_A = [
  '.......A..A..',
  '......AB.AB..',
  '......AB.AB..',
  '...A..ABBBB.A',
  '..AAAAABBkBB.',
  '.AABBBABBBBBn',
  'AABBBCBBCBBB.',
  '.ABBCBBBBCBB.',
  'AABCBBCBBBCB.',
  '.BCC.CC.CC.C.',
];
const DUST_OW_B = [
  '.......A...A.',
  '......AB..AB.',
  '...A..AB.AB..',
  '..AA..ABBBB..',
  '.AAAAAABBkBBA',
  'AAABBBABBBBBn',
  '.ABBBCBBCBBB.',
  'AABBCBBBBCBB.',
  '.ABCBBCBBBCB.',
  '.C.CC.CC.CC..',
];
// battle: a lopsided, flat-bottomed clump of four lint tufts (head in front,
// left base, big back-right lump, small front-right lump holding the button),
// one upright ear and one ear folded over at a sharp kink, stray lint + a hair.
const DUST_BT = [
  '.........A.......................',
  '........AB.......................',
  '........ABC......AAAB............',
  '........ABC......ABCBBC..........',
  '........ABC......ABC.BBC.........',
  '.........ABC.....ABC..BBC........',
  '.........ABC.....ABC...BBC.......',
  '...B.....ABC.....ABC....BC.......',
  '....B....ABC.....ABC.....C.......',
  '.....B.AAABC.AB..ABC.............',
  '......AAAABBAAABAAABBC...........',
  '.....ABBBBBBBBBBBBBBBC.AAB..AAC..',
  '....AABBBBBBBBBBBBBBBBCoBAAABBC..',
  '....ABBBBBBBBBBBBBBBBBCoBBBBBBC..',
  '...AABBBBBBBBBBBBBBBBBCoBBBBBCC..',
  '.B..ABBBBBBBBBBBBBBBBBCoBBBBCBCC.',
  '.AB..ABBBBBBBBBBBBBBBBCoBBBCBBC..',
  '.AAAA.ABBBBBBBBBBBBBBCoBBBCBCC...',
  '.ABBBBoACCCCCCCCCCCCoBBBBBBBBC...',
  '.ABBBBBBooooooooooooBBBBBBBBBC..A',
  '.ABBBBBBBCCBBBCoBBBBBBBBBBBBC..A.',
  'AABBBBBBBBBCCBBBoBBBBBBBoAAAAB.A.',
  '.ABBBBBBBBBBBBBCoBBBBBBoABBBBBBAB',
  '..ABBBCBBBBBBBBBBoBBBBoABBBBBBBBC',
  '.ABBBBCCBBBBBBBBCoBBBoABBBBBBBBBC',
  '.ABBBBBCBBBBBBBBCoBBoABBBBBBBBBBC',
  '.ABBBBBBBBBBBBBBBBoCoABBBBBBBBBBC',
  '.ABBBBBBBBBBBBBBBCoCoABBBBBBBBBBC',
  '.ACCCCCCCCCCCCCCCCoCCACCCCCCCCCCC',
];
const DUST_FACE = [
  'oo......oo',
  'wk......kw',
  '..........',
  '....nn....',
  '...o..o...',
];
// the lost shirt button, with one strand of fluff snagged across it
const DUST_BUTTON = [
  '..bbb.',
  'Bbbbbd',
  '.Bdbdd',
  '.bbbdd',
  '..ddd.',
];
const DUST_HAIR = [
  '...h',
  '..h.',
  '.h..',
  'h...',
];

// ------------------------------------------------------------ foreman rex (boss)
const REX_C = {
  H: '#fffdf4', h: '#dcdae6', j: '#a8a2b4',   // white hard hat
  S: '#ffd4ac', s: '#eeac80', t: '#c47a58',   // skin
  u: '#c49c98', U: '#9a7a84',                 // five o'clock shadow
  g: '#c890b4', G: '#9a6a92',                 // eye bags
  V: '#f8b860', v: '#e88838', x: '#b8582a',   // safety vest
  L: '#f4f2f8', l: '#b4b2c8',                 // reflective stripes
  C: '#7a98ee', c: '#4a64c8', n: '#2a3a8a',   // work shirt
  J: '#6a7cc0', i: '#4e5c98', I: '#384274',   // jeans
  K: '#94603e', d: '#6e4230', z: '#4a2c24',   // boots / belt
  Y: '#f2d24a', y: '#c89a28',                 // buckle / pencil
  e: '#ec7aa8',                               // pencil eraser
  T: '#6cc07a', q: '#3f9058', Q: '#2a6a44',   // thermos
  M: '#e4e2ec', m: '#9894b0',                 // thermos cap
  F: '#f4f2f8',                               // steam
};
const REX_OW_A = [
  '.....hhhhh......',
  '....hHHhhhhj....',
  '....hhhhhhhhj...',
  '..HHHHHHHHHHHHH.',
  '....stttttttt...',
  '...tsSoooSoooS..',
  '...tsSwwkSwwkS..',
  '....sSgggSgggSs.',
  '....uuuuuuuuuSs.',
  '....uuuuuooooU..',
  '.....uuuuuuuU.M.',
  '...VVVVVCCVVvMMm',
  '..CVVLVVVCVLvTTq',
  '.CCVVLVVVVVLvTTq',
  '.CCLLLLLLLLllTTq',
  '.CCVVVVVVVVccSSs',
  '.ssVVVVVVVVvvTTq',
  '.ssvvvvvvvvvvmmm',
  '..dddddYddddd...',
  '...JJJJ..JJJJ...',
  '...JJJi..JJJi...',
  '..KKKKd.KKKKKd..',
];
const REX_OW_B = patch(REX_OW_A, {
  19: '...JJJJ.JJJJ....',
  20: '..JJJi...JJJi...',
  21: '.KKKKd....KKKKd.',
});

const REX_HALF = [
  '..............hhhhhhhh',
  '...........hhHHHhhhhhh',
  '..........hHHHHhhhhhhh',
  '.........hHHHhhhhhhhhh',
  '.........hHHhhhhhhhhhh',
  '.........hHhhhhhhhhhhh',
  '.........hhhhhhhhhhhhh',
  '.........jjjjjjjjjjjjj',
  '.....HHHHHHHHHHHHHHHHH',
  '......jjjjjjjjjjjjjjjj',
  '...........ttttttttttt',
  '...........sSSSSooooss',
  '...........soooossssss',
  '.........ssSssssssssss',
  '.........stSooooooooss',
  '.........stSewwwwwwwsS',
  '.........stswwwkkwwwsS',
  '.........stswwwkkwwwsS',
  '.........stswwwwwwwwsS',
  '.........sssswwwwwwssS',
  '...........sggggggggsS',
  '...........ssGGGGGGstt',
  '...........uuuuuuuuuuu',
  '...........uuuuuuuuuuu',
  '...........uuuuuuooooo',
  '...........uuuuuouuuuu',
  '............uuuuuuuuuu',
  '.............uuuuuuuuu',
  '.................uuuuu',
  '...............CCuuuuu',
  '.........VVLLVVCCCCCCC',
  '.........VVLLVVVCCCCCC',
  '.........VVLLVVVVCCCCC',
  '.........VVLLVVVVVCCCC',
  '.........VVLLVVVVVVCCC',
  '.........VVLLVVVVVVVCC',
  '.........VVLLVVVVVVVVC',
  '.........VVLLVVVVVVVVV',
  '.........VVLLVVVVVVVVV',
  '.........LLLLLLLLLLLLL',
  '.........lllllllllllll',
  '.........VVVVVVVVVVVVV',
  '.........VVVVVVVVVVVVV',
  '.........VVVVVVVVVVVVV',
  '.........LLLLLLLLLLLLL',
  '.........lllllllllllll',
  '.........VVVVVVVVVVVVV',
  '.........VVVVVVVVVVVVV',
  '.........vvvvvvvvvvvvv',
  '.........ddddddddddddd',
  '.........zzzzzzzzzzzzz',
  '..........JJJJJJJJJJJJ',
  '..........JJJJJJJJJJJ.',
  '..........JJJJJJJJJJ..',
  '..........JJJJJJJJJ...',
  '..........JJJJJJJJJ...',
  '..........JJJJJJJJJ...',
  '..........JJJJJJJJJ...',
  '..........JJJJJJJJJ...',
  '..........JJJJJJJJJ...',
  '..........iiiiiiiii...',
  '........KKKKKKKKKKK...',
  '........KKKKKKKKKKK...',
  '........ddddddddddd...',
  '........zzzzzzzzzzz...',
];
const REX_ARM_L = [
  '...CCCCCCo',
  '.CCCCCCCCo',
  'CCCCCCCCco',
  'CCCCCCCCco',
  'CCCCCCCCco',
  'CCCCCCCCco',
  'CCCCCCCcco',
  'CCCCCCCcco',
  'CCCCCCCcco',
  'CCCCCCCcco',
  '.CCCCCCcco',
  '.cnccnccn.',
  '.SSssssst.',
  '.SSssssst.',
  '.SSssssst.',
  '.Sssssstt.',
  '.Sssssstt.',
  '.ssssssst.',
  'SSSSssstt.',
  'SoSoSosst.',
  'SoSoSosst.',
  'ssssssstt.',
  '.tttttt...',
];
const REX_ARM_R = [
  '...F.F........',
  '....F.........',
  '..MMMm........',
  '.MMMMMmocccc..',
  '.mmmmmmoccccc.',
  '.TTqqQQocccccn',
  '.TTqqQQocccccn',
  '.MMmmmmocccccn',
  '.TTqqQQocccccn',
  '.TTqqQQocccccn',
  '.TTqqQQocccccn',
  'sSSSSStoccnnnn',
  'oooooootSSssst',
  'sSSSSStsSsssst',
  'ooooooosssssst',
  'sSSSSStssssstt',
  'tttttttttttt..',
  '.TTqqQQ.......',
  '.TTqqQQ.......',
  '.mmmmmm.......',
];
const REX_RIDGE = Array(8).fill('jHHhhj');
const REX_TIRED_LID = [
  'ssssssss',
  'oooooooo',
];
const REX_PENCIL = ['eYYYYy'];
const REX_BUCKLE = ['YYYY', 'yYYy'];

// ------------------------------------------------------------ export
export const CONSTRUCTION = {
  cone: {
    colors: CONE_C,
    ow: [CONE_OW_A, CONE_OW_B],
    battle: stamp(stamp(stamp(
      rim(mirror(CONE_HALF, { A: 'B', W: 'V' }), { B: 'C', V: 'U', D: 'E', E: 'F' }, 3),
      CONE_FACE, 8, 11), CONE_SCUFF, 5, 25), ['C'], 15, 0),
  },
  jackhammer: {
    colors: JACK_C,
    ow: [JACK_OW_A, JACK_OW_B],
    battle: stamp(stamp(stamp(stamp(
      rim(rim(mirror(JACK_HALF, { R: 'Q', M: 'S', S: 's' }), { Q: 'q', G: 'g' }, 2), { s: 't' }, 1),
      JACK_FACE, 8, 10), JACK_HOSE, 19, 14), JACK_VENTS, 10, 7), ['M..........M'], 7, 20),
  },
  hardhat: {
    colors: HAT_C,
    ow: [HAT_OW_A, HAT_OW_B],
    battle: stamp(stamp(stamp(patch(
      rim(mirror(HAT_HALF, { Y: 'y' }), { y: 'Z' }, 2),
      { 13: 'YYYYYYYYYYYYYYYYYYYYYYYYYYYYYYYYYYYYyy' }),
      HAT_RIDGE, 16, 0), HAT_EYES, 10, 18), HAT_STICKER, 8, 5),
  },
  tape: {
    colors: TAPE_C,
    ow: [TAPE_OW_A, TAPE_OW_B],
    battle: stamp(TAPE_BT, TAPE_FACE, 34, 1),
  },
  mixer: {
    colors: MIX_C,
    ow: [band(MIX_OW_A, [6, 7], STRIPE), band(MIX_OW_A, [10, 11], STRIPE)],
    battle: MIX_BT,
  },
  dustbunny: {
    colors: DUST_C,
    ow: [DUST_OW_A, DUST_OW_B],
    battle: stamp(stamp(stamp(
      DUST_BT,
      DUST_FACE, 8, 12), DUST_BUTTON, 25, 23), DUST_HAIR, 29, 7),
  },
  rex: {
    colors: REX_C,
    ow: [REX_OW_A, REX_OW_B],
    battle: stamp(stamp(stamp(stamp(stamp(stamp(stamp(
      rim(mirror(REX_HALF, { S: 's', H: 'h', C: 'c', V: 'v', J: 'i', L: 'l', K: 'd' }),
        { h: 'j', s: 't', u: 'U', v: 'x', c: 'n', i: 'I', K: 'd' }, 2),
      REX_RIDGE, 19, 0), REX_TIRED_LID, 24, 14), REX_PENCIL, 5, 12),
      REX_BUCKLE, 20, 49), REX_ARM_L, 0, 30), REX_ARM_R, 30, 27), Array(13).fill('o'), 22, 36),
  },
};

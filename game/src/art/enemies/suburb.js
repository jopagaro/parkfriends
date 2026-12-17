// suburb zone enemies (see enemies.js for the def format, kit.js for helpers).
import { mirror, patch, stamp, lift, hflip, recolor, shift, rim } from './kit.js';

// Square off rows after stamps that poke past the right edge.
const pad = rows => { const w = Math.max(...rows.map(r => r.length)); return rows.map(r => r.padEnd(w, '.')); };

// ------------------------------------------------------------ sprinkler
// Brass pop-up sprinkler head on a green hose, deadpan, spraying sideways.
const SPRINKLER_C = {
  L: '#fff09a', Y: '#f2d24a', y: '#c89a28', z: '#8a6a1a',   // brass
  S: '#dcdae6', M: '#b4b2c8', m: '#8a88a6',                 // steel nozzle
  H: '#74c25a', h: '#3f8a3e',                               // hose
  V: '#9ad0f4', v: '#5aa4e8', W: '#e6f6ff',                 // water
  G: '#58a84a', g: '#3f8a3e', D: '#b07a44', d: '#8a5a32',   // lawn / dirt
};

const SPRINKLER_OW_A = [
  '.......WWW.....',
  '......WVVVW....',
  '.....SMv..VW...',
  '....SMm....vV..',
  '...LYMyz....vV.',
  '..YLYYYYyz...V.',
  '..YYyyYyyz...W.',
  '..YYwkYwkz.....',
  '..YYYYYYyz..V..',
  '..YYoooYyz..v..',
  '..zyyyyyyz.....',
  'HH.GgGGgGg.....',
  'hHHHHHHHHH.....',
];
// Frame B: the head ticks round and sprays back over its own head.
const SPRINKLER_OW_B = [
  '..WWW..........',
  '.WVVVW.........',
  '.WV.SM.........',
  '.Vv..SMm.......',
  '.V.LYMMz.......',
  'V.YLYYYYyz.....',
  '..YYyyYyyz.....',
  '..YYwkYwkz.....',
  '..YYYYYYyz.....',
  '..YYoooYyz.....',
  '..zyyyyyyz.....',
  'HH.GgGGgGg.....',
  'hHHHHHHHHH.....',
];

const SPRINKLER_BATTLE = pad([
  '......................WWWW',
  '....................WWVVVVWW',
  '..................SSVvvvvvVVW',
  '.................SMmv......vVW',
  '................SMm.........vVW',
  '...............SMm...........vVW',
  '..............SMm.............vV',
  '............LYYMmyyyz..........vV',
  '...........LYYYYYYYyyz.........vV',
  '..........zyyyyyyyyyyzz........vV',
  '.........YLYYYYYYYYYYyyz........V',
  '.........YLyyyyYYYyyyyyz',
  '.........YLoooooYYoooooz.......WV',
  '.........YLwwkkYYYwwkkyz.......Vv',
  '.........YLwwkwYYYwwkwyz',
  '.........YLYYYYYYYYYYyyz',
  '.........YLYYYYYYYYYYyyz.....WV',
  '.........YLYYYooooooYyyz.....Vv',
  '.........YLYYYYYYYYYoyyz',
  '...WWVV..YLYYYYYYYYYYyyz',
  '.WVvvvvVVzyyyyyyyyyyyyzz',
  'WV.....v.YLYYYYYYYYYYyyz',
  'V........YLYYYYYYYYYYyyz',
  '...HHHHSMYLYYYYYYYYYYyyz',
  '..HHhhhSMzzyyyyyyyyyyyzzz',
  '.HHh.G..G...G..G...G..G..G',
  '.Hh..GG.GG.GGG.GG.GGG.GG.GG',
  '.Hh..GGGGGGGGGGGGGGGGGGGGGG',
  '.HhH.GgGGgGGGgGGGgGGgGGGgGG',
  '..hHHHHHHgggggggggggggggggg',
  '...hhhhhh',
]);

// ------------------------------------------------------------ leafblower
const BLOWER_C = {
  O: '#f8b860', A: '#e88838', a: '#b8582a',                 // orange shell
  S: '#dcdae6', M: '#b4b2c8', m: '#8a88a6', n: '#5c5a78',   // steel tube / frame
  K: '#3e3a50',                                             // rubber grip / nozzle ring
  R: '#f07a6a', r: '#d84850', Y: '#fff09a', y: '#f2d24a',   // autumn leaves
  L: '#9bdc6e', l: '#58a84a',
};

const BLOWER_OW_A = [
  '....KKKKK..........',
  '...OKKKKKA.........',
  '...OA...OAa........',
  '.OOOOOOOOAAa.......',
  '.OAoAAAAoAAa.......',
  '.OAAooAooAAa....Yy.',
  '.OAwkkAkkwAa...yYY.',
  '.OAAAAAAAAAaSSSSMK.',
  '.OAowowowoAaMMMMMK.',
  '.OAAAAAAAAaamMMmmK.',
  '..aaaaaaaaaa.....rR',
  '..nn.....nn......rr',
];
const BLOWER_OW_B = [
  '....KKKKK..........',
  '...OKKKKKA.........',
  '...OA...OAa.......L',
  '.OOOOOOOOAAa.....Ll',
  '.OAoAAAAoAAa.......',
  '.OAAooAooAAa.......',
  '.OAwkkAkkwAa..RR...',
  '.OAAAAAAAAAaSSSSMK.',
  '.OAowowowoAaMMMMMK.',
  '.OAAAAAAAAaamMMmmK.',
  '..aaaaaaaaaa.....Yy',
  '...nn...nn.......yY',
];

// 3/4 view: engine face toward us, tube off to the right, leaves blasting out.
const BLOWER_BODY = [
  '..............KKKKKKKKKK',
  '.............KKKKKKKKKKKK',
  '............OOA........OAa',
  '............OAa........OAa',
  '............OAa........OAa',
  '.......YY...OAa........OAa',
  '......YYy...OAa........OAa',
  '......nnn.OOOAAOOOOOOOOAAaa',
  '.....OOOOOOOOOOOOOOOOOOOOOOaa',
  '....OOAAAAAAAAAAAAAAAAAAAAAAaa',
  '....OAAAAAAAAAAAAAAAAAAAAAAAAa',
  '...OOAAAooAAAAAAAAAAAooAAAAAAa',
  '...OAAAAAAooAAAAAAAooAAAAAAAAaa',
  '...OAAAAwwwwoAAAAAowwwwAAAAAAaa',
  '...OAAAAwwwkkAAAAAkkwwwAAAAAAaaSMSMSMSSS',
  '...OAAAAAwwwAAAAAAAwwwAAAAAAAaaSMSMSMMMMSSSS',
  '.K.OAAAAAAAAAAAAAAAAAAAAAAAAAaamMmMmMMMMMMMMKK',
  '.KoOAAAAAAAAAAAAAAAAAAAAAAAAAaamMmMmMMMMMMMMK#K',
  '.K.OAAAAoooooooooooooooAAAAAAaamMmMmmmmmMMMMK#K',
  'KKKOAAAAowowowowowowowoAAAAAAaamnmnmn.mmmmmK#K',
  '...OAAAAoooooooooooooooAAAAAAaa...........KK',
  '...OAAAAAAAAAAAAAAAAAAAAAAAAAaa',
  '...OAAAAAAAAAAAAAAAAAAAAAAAAAa',
  '....OAAAAAAAAAAAAAAAAAAAAAAAaa',
  '.....aaaaaaaaaaaaaaaaaaaaaaaa',
  '......nnnn...........nnnn',
  '.....nnnnn...........nnnnn',
];
const BLOWER_LEAVES = [
  '.......Y.....',
  '......YYy....',
  '.....YYYyy...',
  '......yy.....',
  '.............',
  '..R..........',
  '.RRRr.....L..',
  'RRRrr....LLl.',
  '.rr.....LLll.',
  '.........ll..',
  '.............',
  '....Y........',
  '...YYYy....R.',
  '..YYyyy...RRr',
  '...yy....RRrr',
  '..........rr.',
  '.............',
  '......L......',
  '.....LLl.....',
  '....LLll.....',
  '.....ll......',
];
const BLOWER_BATTLE = pad(stamp(BLOWER_BODY, BLOWER_LEAVES, 48, 6));

// ------------------------------------------------------------ chihuahua
const CHI_C = {
  T: '#ecc485', t: '#d29c5c', u: '#b07a44',                 // tan fur
  P: '#ffb4cc', p: '#ec7aa8',                               // inner ear
  J: '#6ad4c8', j: '#34a0a0', W: '#fffdf4',                 // teal sweater, stripe
  Q: '#f07a6a',                                             // tongue
};

const CHI_OW_A = [
  '.......t...T....',
  '.......tt..TT...',
  '.......tPt.TPT..',
  '.......tPPTTPT..',
  '........tTTTTTT.',
  '........TwwTTTT.',
  '.t......TwkTTTTk',
  '.tt.....tTTo##..',
  '..tJJJJJJtTTo#Q.',
  '..jJWJWJWJjt....',
  '..jjjjjjjjj.....',
  '..t.t....t.t....',
  '..u.u....u.u....',
];
const CHI_OW_B = [
  '.......t...T....',
  '.......tt..TT...',
  '.......tPt.TPT..',
  '.......tPPTTPT..',
  '........tTTTTTT.',
  '........TwwTTTT.',
  't.......TwkTTTTk',
  '.tt.....tTTTo...',
  '..tJJJJJJtTTo...',
  '..jJWJWJWJjt....',
  '..jjjjjjjjj.....',
  '...t.t..t.t.....',
  '...u.u..u.u.....',
];

const CHI_HALF = [
  'T............',
  'TT...........',
  'TPT..........',
  'TPPT.........',
  'TPPPT........',
  '.TPPPT.......',
  '.TPPPPT.TTTTT',
  '..TPPPPTTTTTT',
  '..tTPPTTTTTTT',
  '...ttTTTTTTTT',
  '....TTwwwTTTT',
  '....TwwwwwTTT',
  '....TwwwkkTTT',
  '....TwwwkkTTT',
  '....TTwwwTTTT',
  '.....TTTTTTTT',
  '.....tTTTTkkk',
  '......tTTTTo#',
  '......tTTo###',
  '.......tTo#QQ',
  '........ttooo',
  '.........tttt',
  '.......jJJJJJ',
  '......JJJJJJJ',
  '......WWWWWWW',
  '.....JJJJJJJJ',
  '.....JJJJJJJJ',
  '.....WWWWWWWW',
  '.....jJJJJJJJ',
  '......jjjjjjj',
  '.......tTT...',
  '.......tTT...',
  '......utTT...',
];
const CHI_BATTLE = pad(stamp(stamp(
  rim(mirror(CHI_HALF, null, true), { T: 't', P: 'p', J: 'j', W: 'J' }, 2),
  ['wkk', 'wkk'], 15, 12),                                   // derpy: right pupil drifts
  ['...T', '..Tt', '..T.', '.tT.', 'tt..'], 20, 22));        // quivering tail

// ------------------------------------------------------------ mole
const MOLE_C = {
  F: '#9a86a0', M: '#6e5a78', m: '#4e3e5a',                 // velvet fur
  P: '#ffb4cc', p: '#ec7aa8',                               // nose, paws
  g: '#b8ccff',                                             // shades glint
  D: '#d29c5c', d: '#b07a44', e: '#8a5a32',                 // dirt mound
  G: '#74c25a', h: '#3f8a3e',                               // grass
};

const MOLE_OW_A = [
  '.....FFF.......',
  '....FFMMM......',
  '...FFMMMMM.....',
  '...FMMMMMMm....',
  '...FM#g#o#g#...',
  '...FMM##M###PP.',
  '...FMMMMMMMMPpP',
  '...FMMMMMoMmm..',
  '.PPPMMMMMMmPPP.',
  'wwPPmMMMmmmPPww',
  'DDDDDDDDDDDDDDd',
  'DDdDDDDDdDDDDdd',
  '.dddeddddddedd.',
];
const MOLE_OW_B = [
  '.....FFF.......',
  '....FFMMM......',
  '...FFMMMMM.....',
  '...FM#g#o#g#...',
  '...FMM##M###PP.',
  '...FMMMMMMMMPpP',
  '...FMMMMMoMmm..',
  '...FMMMMMMMmm..',
  '.PPPMMMMMMmPPP.',
  'wwPPmMMMmmmPPww',
  'DDDDDDDDDDDDDDd',
  'DDdDDDDDdDDDDdd',
  '.dddeddddddedd.',
];

const MOLE_HALF = [
  '..................',
  '..................',
  '............FFFFFF',
  '..........FFFFFFFF',
  '.........FFMMMMMMM',
  '........FFMMMMMMMM',
  '........FMMMMMMMMM',
  '.......FFMMMMMMMMM',
  '.......FMMMMMMMMMM',
  '.......FMMoooooooo',
  '.......FMM#w####oo',
  '.......FMM######MM',
  '.......FMMM####MMM',
  '.......FMMMMMMMMMM',
  '......FFMMMMMMMMPP',
  '......FMMMMMMMMPPP',
  '......FMMMMMMMMPpP',
  '......FMMMMMMMMMPP',
  '......FMMMMMMMMMMo',
  '.....FFMMMMMMMMMMo',
  '.....FMMMMMMMMMMMM',
  '....FFMMMMMMMMMMMM',
  '...PPPPPPPMMMMMMMM',
  '..PPPPPPPPPMMMMMMM',
  '..PPpPPpPPpMMMMMMM',
  'DDwwDwwDwwDDDDDDDD',
  'DDwwDwwDwwDDDDDDDD',
  'DDDwDDwDDwDDDDDDDD',
  'DDdDDDDDDDDDDdDDDD',
  '.DDDDDdDDDDDDDDDDD',
  '..ddddddeddddddddd',
  '....dddddddddedddd',
];
const MOLE_BATTLE = pad(stamp(stamp(stamp(
  rim(mirror(MOLE_HALF), { F: 'M', M: 'm', P: 'p', D: 'd' }, 2),
  ['F...F', 'FF.F.', '.FFM.'], 15, 0),                       // cowlick
  ['ooooo', '.....o'], 17, 18),                              // one-sided smirk
  ['e', '.', '.', '.', '...................e'], 7, 26));     // pebbles

// ------------------------------------------------------------ hoaflyer
const HOA_C = {
  W: '#fffdf4', V: '#e4e0ec', U: '#b4b2c8',                 // paper
  R: '#d84850', r: '#9c2c3c',                               // NOTICE band
  L: '#8a88a6', X: '#d84850',                               // text, stamp
};

const HOA_OW_A = [
  'RRRRRRRRU..',
  'RWRWRWRRVU.',
  'rrrrrrrrVVU',
  'WWWWWWWWWWV',
  'WooWWWWooWV',
  'WWwkWWWkwWV',
  'WWWWWWWWWWV',
  'WWWWooooWWV',
  'WWWoWWWWoWV',
  'WLLLWLLLLWV',
  'WWWWWWWWWWV',
  'WLLLLLWXXWV',
  'WWWWWWWXXVV',
  'VVWWWVVVVV.',
  '..VVV......',
  '...........',
];
const HOA_OW_B = [
  'RRRRRRRRV..',
  'RWRWRWRRVU.',
  'rrrrrrrrUUU',
  'WWWWWWWWWWV',
  'WooWWWWooWV',
  'WWwkWWWkwWV',
  'WWWWWWWWWWV',
  'WWWWooooWWV',
  'WWWoWWWWoWV',
  'WLLLWLLLLWV',
  'WWWWWWWWWWV',
  'WLLLLLWXXWV',
  'WWWWWWWXXVV',
  '.VVWWWWVVVV',
  '......VVV..',
  '...........',
  '...........',
];

const HOA_BATTLE = [
  'RRRRRRRRRRRRRRRRRRRRRRRU....',
  'RWRRWRWWWRWWWRWRWWWRWWWVU...',
  'RWWRWRWRWRRWRRWRWRRRWRRVVU..',
  'RWRWWRWRWRRWRRWRWRRRWWRVVVU.',
  'RWRRWRWRWRRWRRWRWRRRWRRVVVVU',
  'RWRRWRWWWRRWRRWRWWWRWWWRRRRR',
  'RRRRRRRRRRRRRRRRRRRRRRRRRRRR',
  'rrrrrrrrrrrrrrrrrrrrrrrrrrrr',
  'WWWWWWWWWWWWWWWWWWWWWWWWWWWV',
  'WWWWooWWWWWWWWWWWWWWWWooWWWV',
  'WWWWWoooWWWWWWWWWWWWoooWWWWV',
  'WWWWWowwkkoWWWWWWokkwwoWWWWV',
  'WWWWWWwwkkWWWWWWWWkkwwWWWWWV',
  'WWWWWWWWWWWWWWWWWWWWWWWWWWWV',
  'WWWWWWWWWWooooooooWWWWWWWWWV',
  'WWWWWWWWWoWWWWWWWWoWWWWWWWWV',
  'WWWWWWWWWWWWWWWWWWWWWWWWWWWV',
  'WWLLLLLWLLLLLLWLLLWLLLLLLWWV',
  'WWWWWWWWWWWWWWWWWWWWWWWWWWWV',
  'WWLLLWLLLLLLLLWLLLLLWLLLLWWV',
  'WWWWWWWWWWWWWWWWWWWWWWWWWWWV',
  'WWLLLLLLLWLLLWLLLLLLLLWLLWWV',
  'WWWWWWWWWWWWWWWWWWWWWWWWWWWV',
  'WWLLLLWLLLLLLLWWWWWWWWWWWWWV',
  'WWWWWWWWWWWWWWWWWWWXXXXWWWWV',
  'WWWWWWWWWWWWWWWWWWXXWWXXWWWV',
  'WWoWWoWoooWWWWWWWWXWXXWXWWWV',
  'WWWooWoWWWWWWWWWWWXXWWXXWWWV',
  'WWWWWWWWWWWWWWWWWWWXXXXWWWVV',
  'VVWWWWWWWWWWWWWWWWWWWWWWWVVV',
  '.VVVVWWWWWWWWWWWWWVVVVVVVVV.',
  '....VVVVVVVVVVVVVV..........',
];

// ------------------------------------------------------------ gnome
const GNOME_C = {
  Q: '#f07a6a', R: '#d84850', r: '#9c2c3c',                 // hat
  W: '#fffdf4', V: '#dcdae6', U: '#b4b2c8',                 // beard
  S: '#ffd4ac', s: '#eeac80', N: '#f07a6a', n: '#d84850',   // skin / nose
  C: '#7a98ee', B: '#4a64c8', b: '#2a3a8a',                 // blue tunic
  K: '#6e4230', Y: '#f2d24a',                               // belt, buckle
  D: '#94603e', d: '#6e4230',                               // boots
  P: '#fbeec8', p: '#e8d4a0', T: '#b07a44', t: '#8a5a32',   // sign board / stick
  X: '#d84850',                                             // sign lettering
};

const GNOME_OW_A = [
  '..R...........',
  '..RR....PPPPPp',
  '..QRR...PXXXPp',
  '..QRRr..PPPPPp',
  '.QRRRr..PXPXXp',
  '.QRRRrr.ppppp.',
  'QRRRRRrr...t..',
  '.sSSSkSs...t..',
  '.WSSSSSNn..t..',
  '.WWWSSWNn..t..',
  '.WWWWWWWW.SS..',
  'BWWWWWWVBBSs..',
  'BBWWWWVVBb....',
  'BBKKKYKKKb....',
  '.BBBBBbbb.....',
  '.DD....Dd.....',
  'DDd...DDd.....',
];
const GNOME_OW_B = lift(patch(GNOME_OW_A, {
  15: '..DD..Dd......',
  16: '.DDd.DDd......',
}), 2);

// 3x5 letters for the strike sign.
const GNOME_BATTLE = [
  '...............PPPPPPPPPPPPPPPPPPPPPPP',
  '...............PPPPPPPPPXXXPXXXPPPPPPp',
  '.....R.........PPPPPPPPPXPXPXPXPPPPPPp',
  '.....RR........PPPPPPPPPXPXPXPXPPPPPPp',
  '....QRR........PPPPPPPPPXPXPXPXPPPPPPp',
  '....QRRr.......PPPPPPPPPXXXPXPXPPPPPPp',
  '...QQRRr.......PPPPPPPPPPPPPPPPPPPPPPp',
  '...QRRRrr......PXXXPXXXPXXPPXPXPXPXXXp',
  '..QQRRRRr......PXPPPPXPPXPXPXPXPXPXPPp',
  '..QRRRRRrr.....PXXXPPXPPXXPPXPXXPPXXPp',
  '.QQRRRRRRr.....PPPXPPXPPXPXPXPXPXPXPPp',
  '.QRRRRRRRrr....PXXXPPXPPXPXPXPXPXPXXXp',
  'QQRRRRRRRRrr...PPPPPPPPPPPPPPPPPPPPPPp',
  'QRRRRRRRRRRrr..ppppppppppppppppppppppp',
  'RRRRRRRRRRRRrr.........tTt............',
  '.rrrrrrrrrrrrr.........tTt............',
  '..SSSSSSSSSSSs.........tTt............',
  '..SrrrSSSrrrSs.........tTt............',
  '..SwkkSSSwkkSs.........tTt............',
  '..SSSSNNNSSSss.........tTt............',
  '..WSSNNNNnSSWs.........tTt............',
  '.WWWSNNNnnSWWV........SSTSS...........',
  '.WWWWWnnnWWWWV.......BSSSSs...........',
  'BWWWWWWWWWWWVVB.....BBsSSs............',
  'BWWWWWWWWWWVVVBB...BBb.tTt............',
  'BCWWWWWWWWVVVUBBBBBBb..tTt............',
  'BCBWWWWWWVVVUBBBBBbb...tTt............',
  'BCBBWWWWVVVUBBBBbb.....tTt............',
  'BCBBBWWVVVUbBBBbb......tTt............',
  'BCBBBBWVVUbbBBbbb......tTt............',
  'KKKKKKKKYYYKKKKKK......tTt............',
  'KKKKKKKKYKYKKKKKK......tTt............',
  'BBBBBBBBYYYBBBbbb.....................',
  '.BCBBBBBBBBBBbbb......................',
  '..BBBBBb..bBBbb.......................',
  '..DDDDd....DDdd.......................',
  '.DDDDDd....DDDdd......................',
  '.dddddd....ddddd......................',
];

// ------------------------------------------------------------ gnorman (boss)
// Gnorman, Shop Steward of Gnome Local 9: megaphone up, clipboard out.
const GNORMAN_C = {
  Q: '#f07a6a', R: '#d84850', r: '#9c2c3c',                 // hat
  W: '#fffdf4', V: '#dcdae6', U: '#b4b2c8',                 // beard / brows
  S: '#ffd4ac', s: '#eeac80', N: '#f07a6a', n: '#d84850',   // skin / nose
  E: '#72c65c', e: '#46a04c', f: '#2f7a42',                 // green work coat
  B: '#4a64c8', b: '#2a3a8a',                               // trousers
  K: '#4a2c24', Y: '#f2d24a', y: '#c89a28',                 // belt, gold
  D: '#94603e', d: '#6e4230',                               // boots
  G: '#f8b860', g: '#e88838', h: '#b8582a', H: '#fff09a',   // megaphone
  J: '#3e3a50',                                             // megaphone grip
  T: '#b07a44', t: '#8a5a32', P: '#fffdf4', p: '#e4e0ec',   // clipboard
  L: '#8a88a6', M: '#b4b2c8', m: '#8a88a6', X: '#d84850',
};

const GNORMAN_OW_A = [
  '...R................',
  '...RR...............',
  '..QRR...............',
  '..QRRr..............',
  '.QQRRr..............',
  '.QRRRrr.............',
  'QQRRRRrr............',
  'rrrrrrrrr...........',
  '.SWWSSSSS....HH.....',
  '.SSSwkoSSN..GGH.....',
  '.sSSSSSSNNGGGGH.....',
  '.WWWSSWWnGgggGH.....',
  'MWWWWWWWWEhJhhH.....',
  'TTTWWWWWWVESSH......',
  'TPPTWWWWVVEe........',
  'TLPTWWWVVEEe........',
  'TPPTEWWVEEe.........',
  'TLPTKKKYKKe.........',
  'TtttEEEEEe..........',
  '..BBB..BBb..........',
  '.DDDd..DDd..........',
  'DDDDd.DDDd..........',
];
const GNORMAN_OW_B = lift(patch(GNORMAN_OW_A, {
  20: '..DDDd.DDd..........',
  21: '.DDDd.DDDd..........',
}), 3);

const GNORMAN_HALF = [
  '...............R',
  '...............R',
  '..............QR',
  '..............QR',
  '.............QRR',
  '.............QRR',
  '............QQRR',
  '............QRRR',
  '...........QQRRR',
  '...........QRRRR',
  '..........QQRRRR',
  '..........QRRRRR',
  '.........QQRRRRR',
  '.........QRRRRRR',
  '........QQRRRRRR',
  '........QRRRRRRR',
  '.......QQRRRRRRR',
  '.......QRRRRRRRR',
  '......QQRRRRRRRR',
  '.....QQRRRRRRRRR',
  '....rrrrrrrrrrrr',
  '.....SSSSSSSSSSS',
  '....WWWSSSSSSSSS',
  '....SWWWWWSSSSSS',
  '....SSSoWWWWSSSS',
  '....SSwwkkoSSSSS',
  '....SSSwkkSSSSNN',
  '....sSSSSSSSSNNN',
  '...WWsSSSSSSNNNN',
  '..WWWWSSSSSSNNNN',
  '..WWWWWWSSSSnNNN',
  '.EEWWWWWWWWWWnnn',
  'EEEEWWWWWWWWWWWW',
  'EEEEWWWWWWWooooo',
  'EEEEEWWWWWWWWWWW',
  'EEEEEWWWWWWWWWWW',
  'EEEEEEWWWWWWWWWW',
  'EEEEEEWWWWWWWWWW',
  'EEEEEEEWWWWWWWWW',
  'EEEEEEEWWWWWWWWW',
  'EEEEEEEEWWWWWWWW',
  'EEEEEEEEEEWWWWWW',
  'EEEEEEEEEEEEWWWW',
  'EEEEEEEEEEEEEEWW',
  'EEEEEEEEEEEEEEEE',
  'EEEEEEEEEEEEEEEE',
  'KKKKKKKKKKKKKKYY',
  'KKKKKKKKKKKKKKYK',
  'EEEEEEEEEEEEEEYY',
  '.EEEEEEEEEEEEEEE',
  '..BBBBBBBBBBBBBB',
  '..BBBBBBBBBB....',
  '..BBBBBBBBB.....',
  '..BBBBBBBBB.....',
  '..DDDDDDDDD.....',
  '.DDDDDDDDDD.....',
  'DDDDDDDDDDD.....',
  'ddddddddddd.....',
];
const GNORMAN_MEGAPHONE = [
  'HH..................',
  'HGH.................',
  'HGGH................',
  'HGRGGH..............',
  'HGRGGGGH............',
  'HGRGGGGGGGGGGGGGMm..',
  'HGRGGGGGGGGGGGGGMmm.',
  'HgRggggggggggggggMm.',
  'HgRggggggggggggggMm.',
  'HhRhhhhhhhhhhhhhhMm.',
  'HhRhhhhh...JJ.......',
  'HhRhhH....SJJS......',
  'HhhH......SSSs......',
  'HH........sSSs......',
  '..........EEef......',
  '.........EEEef......',
  '........EEEEf.......',
];
const GNORMAN_CLIPBOARD = [
  '.....MMMm.....',
  'TTTTMmmmmmTTTt',
  'TPPPPPPPPPPPpt',
  'TPLLLLLLLLLPpt',
  'TPPPPPPPPPPPpt',
  'TPXPLLLLLLPPpt',
  'TPPXPPPPPPPPpt',
  'TPXPPLLLLLLPpt',
  'TPPPPPPPPPPPpt',
  'TPLLLLLLLPPPpt',
  'TPPPPPPPPPPPpt',
  'TPLLLLLLLLPPpt',
  'TPPPPPPPPPPPpt',
  'TPPPPPPPPPPPpt',
  'TpppppppppppTt',
  'tttttttttttttt',
];
const GNORMAN_BATTLE = pad(stamp(stamp(stamp(stamp(
  shift(rim(mirror(GNORMAN_HALF, { Q: 'r', E: 'e' }, true), { R: 'r', E: 'e', e: 'f', W: 'V', S: 's', N: 'n', B: 'b', D: 'd' }, 2), 10),
  GNORMAN_MEGAPHONE, 5, 24),
  GNORMAN_CLIPBOARD, 36, 38),
  ['SSs', 'SSs', 'sss'], 35, 42),                            // hand on clipboard
  ['.YY.', 'YXXy', 'YXXy', '.yy.'], 33, 33));                // Local 9 union pin

export const SUBURB = {
  sprinkler: {
    colors: SPRINKLER_C,
    ow: [SPRINKLER_OW_A, SPRINKLER_OW_B],
    battle: SPRINKLER_BATTLE,
  },
  gnome: {
    colors: GNOME_C,
    ow: [GNOME_OW_A, GNOME_OW_B],
    battle: GNOME_BATTLE,
  },
  leafblower: {
    colors: BLOWER_C,
    ow: [BLOWER_OW_A, BLOWER_OW_B],
    battle: BLOWER_BATTLE,
  },
  chihuahua: {
    colors: CHI_C,
    ow: [CHI_OW_A, CHI_OW_B],
    battle: CHI_BATTLE,
  },
  mole: {
    colors: MOLE_C,
    ow: [MOLE_OW_A, MOLE_OW_B],
    battle: MOLE_BATTLE,
  },
  hoaflyer: {
    colors: HOA_C,
    ow: [HOA_OW_A, HOA_OW_B],
    battle: HOA_BATTLE,
  },
  gnorman: {
    colors: GNORMAN_C,
    ow: [GNORMAN_OW_A, GNORMAN_OW_B],
    battle: GNORMAN_BATTLE,
  },
};

// office zone enemies (see enemies.js for the def format, kit.js for helpers).
// Lumen Development Corp: beige plastic, teal carpet, fluorescent pallor.
import { mirror, patch, stamp, lift, hflip, recolor, shift, rim } from './kit.js';

// Right-pad every row to width w (so drafts never come out ragged).
const pad = (rows, w) => rows.map(r => r.padEnd(w, '.'));
// Stamp a list of [rows, dx, dy] layers in order.
const layers = (base, list) => list.reduce((acc, [rows, dx, dy]) => stamp(acc, rows, dx, dy), base);

// Shared office-human tones.
const SKIN = { s: '#ffd4ac', S: '#eeac80' };
const SHOE = { e: '#4e4460', f: '#6c6888' };

// ------------------------------------------------------------ UNPAID INTERN
const INTERN_C = {
  ...SKIN, ...SHOE,
  h: '#b07a44', H: '#7c4a26',                 // hair
  t: '#b8ccff', T: '#7a98ee',                 // shirt (light blue)
  p: '#d8c49a', P: '#a89068',                 // khakis
  L: '#d84850', Y: '#fffdf4', G: '#34a0a0',   // lanyard, badge, Lumen teal
  D: '#6c6888', d: '#4e4460',                 // cup lids
  C: '#fffdf4', c: '#d8d0e0',                 // cups
  B: '#d29c5c', b: '#a8703c',                 // kraft sleeves
  W: '#9ad0f4',                               // sweat
};
const INTERN_OW_A = pad([
  '.............Dd.',
  '............DDDd',
  '............BBBb',
  '............CCCc',
  '....hhhhh...DDDd',
  '...hhhhhhh..BBBb',
  '..hhhhhhhhh.CCCc',
  '..hhhhsssss.DDDd',
  '..hhhssswws.BBBb',
  '..hhsssswks.CCCc',
  '...sssssssosDDDd',
  '....SSSSS...BBBb',
  '....tttLtt..CCCc',
  '...ttttLtt.DDDd.',
  '...tttYYTTsBBBbs',
  '...tttYYtt.CCCc.',
  '....TTtttt......',
  '.....pppp.......',
  '.....pppP.......',
  '.....ppPp.......',
  '.....ppPp.......',
  '.....eeeee......',
], 16);
const INTERN_OW_B = pad(patch(INTERN_OW_A, {
  0: '............Dd..',
  1: '...........DDDd.',
  2: '...........BBBb.',
  3: '...........CCCc.',
  5: '.W.hhhhhhh..BBBb',
  19: '....pp.pP.......',
  20: '....pp..pP......',
  21: '...eee...ee.....',
}), 16);

const INTERN_BODY = pad([
  '', '', '', '', '', '',
  '......hhhhhhhh',
  '....hhhhhhhhhhhH',
  '...hhhhhhhhhhhhhH',
  '..hhhhhhhhhhhhhhHH',
  '..hhhhhhhhhhhhhhhH',
  '..hhhshhhsshhhshhH',
  '..hhssshsssshssshH',
  '..hssssHssssHssssH',
  '..hssHHssssssHHssH',
  '.sssswwwsssswwwsssS',
  '.sssswkwsssswkwsssS',
  '..ssswwwsssswwwssS',
  '..sssSSsssSssSSssS',
  '..sssssssssssssssS',
  '...ssssssoossssSS',
  '....sssso##osssS',
  '......sssoosSS',
  '........SSSS',
  '.....ttCCssCCtT',
  '...tttttLttLttttT',
  '..ttttttLttLtttttT',
  '..ttottttLLtttttTT',
  '..ttotttYYYYttttTT',
  '..ttotttYGGYttttTT',
  '..ttotttYYYYttttT',
  '..ssotttttttttttT',
  '..ssotttttttttttT',
  '..ssoTtttttttttTT',
  '.sssoppppppppppP',
  '..ss.pppppppppPP',
  '.....pppp..pppP',
  '.....pppP..pppP',
  '.....pppP..pppP',
  '.....pppP..pppP',
  '......ppP..ppP',
  '.....feeee.feeee',
  '.....eeeee.eeeee',
], 30);
// Six cups, each a little further right than the one below: a precarious lean.
const CUP = ['DDDDDdd', '.CCCCc.', '.BBBBb.', '.CCCcc.'];
const INTERN_BT = layers(INTERN_BODY, [
  [['Dd'], 28 - 4, 0],
  [CUP, 23, 1], [CUP, 22, 5], [CUP, 22, 9], [CUP, 21, 13], [CUP, 20, 17], [CUP, 19, 21],
  [[                    // arm up under the stack, waiter style
    '....sssssS',
    'oTT.sS....',
    'oTTTsS....',
    'oTTssS....',
    '.ossS.....',
    '..SS......',
  ], 15, 25],
  [['W', 'W', '', '', 'W'], 0, 10],
]);

// ----------------------------------------------------------- MIDDLE MANAGER
const MANAGER_C = {
  ...SKIN, ...SHOE,
  h: '#6e4230', H: '#4a2c24', i: '#94603e',   // slicked hair + sheen
  W: '#f4f0e8', v: '#dcd6e4', V: '#aca6c0',   // white shirt
  R: '#d84850', r: '#9c2c3c',                 // tie
  L: '#34a0a0', Y: '#fffdf4', y: '#c8c4d8', G: '#6ad4c8',
  g: '#8a88a6', Q: '#5c5a78',                 // slacks
  M: '#fffdf4', m: '#c8c4d8',                 // the mug that says nothing
};
const MANAGER_OW_A = pad([
  '.....hhhhh.....',
  '....hiihhhhh...',
  '...hiihhhhhhh..',
  '...hhhhhsssss..',
  '...hhhssssoss..',
  '...hhsssssks...',
  '....ssssssoss..',
  '.....SSSSS.....',
  '.....WWRW......',
  '....WWWRLW.....',
  '....WWWRLW..MMm',
  '....WoWRYVVsMMm',
  '....WoWRYV..MMm',
  '....VVVVVV.....',
  '.....gggg......',
  '.....gggQ......',
  '.....ggQg......',
  '.....ggQg......',
  '.....ggQg......',
  '.....eeeee.....',
], 15);
const MANAGER_OW_B = pad(patch(MANAGER_OW_A, {
  16: '....gg.Qg......',
  17: '....gg..gQ.....',
  18: '....gQ..gQ.....',
  19: '...eee...ee....',
}), 15);

const MANAGER_BODY = pad([
  '......hhhhhhhH',
  '....hhiihhhhhhHH',
  '...hhiihhhhhhhhhH',
  '..hhiihhhhhhhshhhH',
  '..hhhhhhhhhhhsshhH',
  '..hhhhhhhhhhssssHH',
  '..hhhhhsssssssssHH',
  '..hhhssssssssssssH',
  '..hssHHHssssHHHsSH',
  '.ssssoooossooooossS',
  '.sssswkksssswkksssS',
  '..ssssssssSssssssS',
  '..sssssssSSssssssS',
  '..ssosssssssssossS',
  '..sssowwwwwwwwosSS',
  '...ssssoooooooosS',
  '....ssssssssssSS',
  '......SSSSSSSS',
  '.....WWWvRRvWWV',
  '...WWWWWvRRvWWWWV',
  '..WWWWWLWRRWLWWWWV',
  '.WWoWWWWLRRLWWWWWV',
  '.WWoWWWWWLLWWWWWWV',
  '.WWoWWWWYYYYWWWWVV',
  '.WWoWWWWYGGYWWWWVV',
  '.WWoWWWWYyyYWWWWVV',
  '.WWoWWWWYYYYWWWWVV',
  '.WWoWWWWWRRWWWWWVV',
  '.WvoWWWWWRRrWWWWVV',
  '.vvoWWWWWWrWWWWvVV',
  '.sseeeeeeeeeeeeee',
  '.ssogggggggggggQQ',
  '..s.ggggggggggQQ',
  '....ggggg..gggQ',
  '....ggggQ..gggQ',
  '....ggggQ..gggQ',
  '....ggggQ..gggQ',
  '....ggggQ..gggQ',
  '...feeeee.feeee',
  '...eeeeee.eeeee',
], 28);
// Arm raised, toasting with the blank mug.
const MANAGER_BT = stamp(MANAGER_BODY, [
  '.....MMMMMm',
  '....mMMMMMm',
  '....sMMMMMm',
  '...ssMMMMMm',
  '...WSmMMMmm',
  '..WWV.mmmm.',
  '.oWWV......',
  'oWWV.......',
  'oWV........',
  'oWV........',
], 16, 19);

// ---------------------------------------------------------- POSSESSED PRINTER
const PRINTER_C = {
  A: '#f0e2c0', B: '#d8c49a', C: '#a89068', c: '#7a6448',   // beige plastic
  J: '#fffdf4', j: '#d8d4e4', x: '#8a88a6',                 // paper + print
  R: '#f07a6a', r: '#d84850', Z: '#fff09a',                 // error light
  N: '#1e6a6a', e: '#6ad4c8',                               // LCD
  n: '#8a88a6', G: '#34a0a0',                               // rollers, brand stripe
};
const PRINTER_OW_A = pad([
  '...JJJJJ.....',
  '...JJJJj.....',
  '.AAAAAAAAAA..',
  'AAAAAAAAAAAC.',
  'BBoooBBNNNBCC',
  'Bo#RrBBBBBBCC',
  'BBBBBBBBBBBCC',
  'Bo########oCC',
  'BBBJJJJJJBBCc',
  'CCCJxxxxJCCcc',
  '...JJJJJJ....',
  '...JxxxxJ....',
], 13);
const PRINTER_OW_B = pad([
  '...JJJJJ.....',
  '...JJJJj.....',
  '.AAAAAAAAAA..',
  'AAAAAAAAAAAC.',
  'BBoooBBNNNBCC',
  'Bo#ZRBBBBBBCC',
  'BBBBBBBBBBBCC',
  'Bo########oCC',
  'BBBJJJJJJBBCc',
  'CCCJxxxxJCCcc',
  '...JJJJJJ....',
  '...JxxxxJ....',
  '...JJJJJJ....',
  '...JxxxJJ....',
  '....jJJJj....',
], 13);
const PRINTER_BT = pad([
  '..........JJJJJJJJJJJJ',
  '.........JJJJJJJJJJJJj',
  '........JJJxxxxxxxJJjj',
  '.....AAAAAAAAAAAAAAAAAAAAA',
  '...AAAAAAAAAAAAAAAAAAAAAAAC',
  '..AAAAAAAAAAAAAAAAAAAAAAAACC',
  '.AAAAAAAAAAAAAAAAAAAAAAAACCC',
  'AAAAAAAAAAAAAAAAAAAAAAAACCCC',
  'BBBBBBBBBBBBBBBBBBBBBBBBCCCC',
  'BBBBBBBBBBBBBBBBBBBBBBBBCCCC',
  'BBBBBBBBBBBNNNNNNNNNNNNNCCCC',
  'BBoooooooBBNeeeNeeeNeeeNCCCC',
  'Bo#ZRRRr#oBNeeNNeeNNeeNNCCCC',
  'Bo#RRRrr#oBNeeeNeNeNeNeNCCCC',
  'BBo#rrr#oBBNNNNNNNNNNNNNCCCC',
  'BBBoooooBBBBBBBBBBBBBBBBCCCc',
  'BBBBBBBBBBBBBGGGGGGGGGBBCCCc',
  'BBBBBBBBBBBBBBBBBBBBBBBBCCCc',
  'BBoooooooooooooooooooooBCCcc',
  'Bo#n#n#n#n#n#n#n#n#n#n#oCCcc',
  'Bo####JJJJJJJJJJJJJ####oCCcc',
  'BBooooJJJJJJJJJJJJJooooBCCcc',
  'CBBBBBJxxxxxxxxxxxJBBBBBCccc',
  'CCBBBBJJJJJJJJJJJJJBBBBCCccc',
  'CCCCCCJxxxxxxxxJJJJCCCCCcccc',
  '.CCCCCJJJJJJJJJJJJJCCCCcc...',
  '......JxxxxxxxxxxxJ.........',
  '......JJJJJJJJJJJJJ.........',
  '......JxxxxxxJJJJJJ.........',
  '......JJJJJJJJJJJJj.........',
  '.......JJJJJJJJJJjj.........',
  '........jjjJJJJjj...........',
], 28);

// ------------------------------------------------------------- OFFICE PLANT
const PLANT_C = {
  A: '#f0e2c0', B: '#d8c49a', C: '#a89068',   // beige pot
  L: '#9bdc6e', G: '#58a84a', g: '#3f8a3e',   // leaves
  Y: '#d8c46a', y: '#a8903a',                 // yellowing leaf
  U: '#6e4230',                               // soil
};
const PLANT_OW_A = pad([
  '....GG.....',
  '...LGGg....',
  '..LGg.Gg...',
  '.LGg..LGg..',
  '.Gg..LGGgg.',
  'Gg..LGg..gY',
  'g..LGg...yY',
  '..AAAAAAAB.',
  '..AoAAAoBB.',
  '..AkAAAkBB.',
  '..AAAooABB.',
  '...ABBBBB..',
  '...BBBBCC..',
], 11);
const PLANT_OW_B = pad([
  '...........',
  '....GGg....',
  '..LLGGGgg..',
  '.LGg.L.Ggg.',
  'LGg.LGg..gY',
  'Gg..Gg....Y',
  'g..LGg...yy',
  '..AAAAAAAB.',
  '..AoAAAoBB.',
  '..AkAAAkBB.',
  '..AAAooABB.',
  '...ABBBBB..',
  '...BBBBCC..',
], 11);
const PLANT_BT = pad([
  '...........GGg',
  '..........LGGGg',
  '.........LGGGGgg',
  '......LLLGGg.LGGgg',
  '....LLGGGGg..LLGGGgg',
  '...LGGGGgg..LGG..GGgg',
  '..LGGGgg...LGG.....GGg',
  '.LGGgg....LGGg......GGg',
  '.LGg.....LGGg........Ggg',
  'LGg......LGg..........Gg',
  'Gg.....LLGGgLL.........gY',
  'g.....LGGGGGGGGg.......YY',
  'g....LGGgLGgGGGGg......Yy',
  '....LGg..LGg..GGGg.....yy',
  '...LGg...LGg....GGg.....y',
  '...Gg....LGg.....Gg......',
  '...g...UUUUUUUUU..g......',
  '....AAAAAAAAAAAAAAAAB....',
  '...AAAAAAAAAAAAAAAAABB...',
  '...BBBBBBBBBBBBBBBBBCC...',
  '....AAAAAAAAAAAAAAABB....',
  '....AAAAAAAAAAAAAAABB....',
  '....AAoooAAAAAoooABB.....',
  '....AAAkkAAAAAAkkABB.....',
  '.....AABBAAAAAABBABB.....',
  '.....AAAAAAAAAAAABBB.....',
  '.....AAAAAooooAAABB......',
  '......AAAoAAAAoABBB......',
  '......AAAAAAAAAABBB......',
  '......BBBBBBBBBBBCC......',
  '.......CCCCCCCCCCC...Yy..',
], 25);

// ------------------------------------------------------------------ SYNERGY
// A smug little core orbited by business icons: sync arrows, lightbulb,
// gear, bar chart, growth arrow. Icons are separate layers so frame B can
// swing them around the core.
const SYN_C = {
  A: '#e8e0f8', B: '#c8b8e8', C: '#9a88c8',   // core
  T: '#6ad4c8', t: '#34a0a0',                 // sync arrows
  R: '#f07a6a', r: '#d84850', O: '#f8b860', P: '#e88838', U: '#7a98ee', u: '#4a64c8',
  Y: '#fff09a', y: '#f2d24a', z: '#c89a28',   // lightbulb
  N: '#dcdae6', n: '#8a88a6',                 // gear + bulb base
  G: '#9bdc6e', g: '#58a84a',                 // growth arrow
};
const SYN_BULB = [
  '..YYYYy..',
  '.YwwYYyy.',
  'YwYYYYyyz',
  'YwYYYYyyz',
  'YYYYYyyyz',
  'YYYzYzyyz',
  '.YYyzyyz.',
  '..yyyyz..',
  '...yyz...',
  '..NNNnn..',
  '..nnnnn..',
  '..NNNnn..',
  '...nnn...',
];
const SYN_GEAR = [
  '....NNn....',
  '.NN.NNn.nn.',
  '.NNNNNNnnn.',
  '..NNNNNnn..',
  'NNNNN#Nnnnn',
  'NNNN###nnnn',
  'NNNNn#nnnnn',
  '..NNnnnnn..',
  '.NNnnnnnnn.',
  '.nn.nnn.nn.',
  '....nnn....',
];
const SYN_BARS = [
  '.......Rr',
  '.......Rr',
  '....OP.Rr',
  '....OP.Rr',
  '.Uu.OP.Rr',
  '.Uu.OP.Rr',
  '.Uu.OP.Rr',
  'nnnnnnnnn',
];
const SYN_GROWTH = [
  '....GGGGg',
  '......GGg',
  '.....GGGg',
  '....GGgGg',
  '...GGg..g',
  '..GGg....',
  '.GGg.....',
  'GGg......',
];
const SYN_RING = [
  '.......TTTTTT.......',
  '.....TTTTTTTTTT.....',
  '......TTT..TTTTT....',
  '..T...........TTT...',
  '.TTT...........TTT..',
  'TTTTT...........ttt.',
  '.TT..............tt.',
  'TTT..............ttt',
  'TTT..............ttt',
  'TT................tt',
  'TT................tt',
  'TTT..............ttt',
  'TTT..............ttt',
  '.TT..............tt.',
  '.TTT...........ttttt',
  '..TTT...........ttt.',
  '...TTT...........t..',
  '....TTTTt...........',
  '.....tttttttt.......',
  '.......tttttt.......',
];
const SYN_CORE = [
  '...AAAAB...',
  '.AAAAAAAAB.',
  'AAAAAAAAABB',
  'AooAAAAooBB',
  'AwkAAAAwkBC',
  'AAAAAAAoABC',
  'AAAAoooABBC',
  '.BBBBBBBCC.',
  '...CCCCC...',
];
const SYN_BT = layers(pad(Array(32).fill(''), 34), [
  [SYN_RING, 7, 6],
  [SYN_CORE, 11, 11],
  [SYN_BULB, 0, 0],
  [SYN_GEAR, 23, 1],
  [SYN_BARS, 1, 24],
  [SYN_GROWTH, 24, 23],
]);
// Overworld: the same cluster in miniature. Frame B turns the icons one
// step clockwise around the core and bobs the core.
const SYN_MINI = {
  bulb: ['.YY.', 'YwYy', 'YYyz', '.yz.', '.nn.'],
  gear: ['.N.n.', 'NNNnn', '.N#n.', 'NNnnn', '.n.n.'],
  bars: ['....R', '..P.R', 'u.P.R', 'u.P.R', 'nnnnn'],
  grow: ['..GGG', '...GG', '..G.G', '.G...', 'G....'],
};
const SYN_OW_CORE = ['.AAAAB.', 'AAAAAAB', 'AkAAkBC', 'AAAoBBC', '.BBBCC.'];
const synOW = (tl, tr, br, bl, coreDy) => layers(pad(Array(14).fill(''), 15), [
  [SYN_MINI[tl], 0, 0], [SYN_MINI[tr], 10, 0], [SYN_MINI[br], 10, 9], [SYN_MINI[bl], 0, 9],
  [SYN_OW_CORE, 4, 4 + coreDy],
]);
const SYN_OW_A = synOW('bulb', 'gear', 'grow', 'bars', 0);
const SYN_OW_B = synOW('bars', 'bulb', 'gear', 'grow', -1);

// -------------------------------------------------------- MOTIVATIONAL POSTER
const POSTER_C = {
  F: '#b07a44', f: '#6e4230',                 // frame (light / dark edge)
  K: '#9ad0f4',                               // sky
  N: '#94603e', n: '#6e4230', L: '#72c65c',   // branch, leaf
  A: '#f8b860', a: '#e88838', Q: '#fbeec8', R: '#ec7aa8',   // kitten
  X: '#2a3a8a', x: '#fbeec8',                 // text band + letters
};
// Tiny 4-row font for the slogan.
const FONT = {
  H: ['x.x', 'xxx', 'x.x', 'x.x'], A: ['.x.', 'x.x', 'xxx', 'x.x'],
  N: ['xxx', 'x.x', 'x.x', 'x.x'], G: ['xxx', 'x..', 'x.x', 'xxx'],
  I: ['x', 'x', 'x', 'x'], T: ['xxx', '.x.', '.x.', '.x.'],
  E: ['xxx', 'xx.', 'x..', 'xxx'], R: ['xx.', 'x.x', 'xx.', 'x.x'],
  ' ': ['X', 'X', 'X', 'X'],
};
// Letters become 'x' on the 'X' band; dx centers the line in width w.
function slogan(text, w) {
  const rows = ['', '', '', ''];
  [...text].forEach((ch, i) => {
    const g = FONT[ch];
    for (let y = 0; y < 4; y++) rows[y] += (i ? 'X' : '') + g[y].replace(/\./g, 'X');
  });
  const lw = rows[0].length, l = Math.floor((w - lw) / 2);
  return rows.map(r => 'X'.repeat(l) + r + 'X'.repeat(w - lw - l));
}
const POSTER_ART = [
  'KKKKKKKKKKKKKKKKKKKKKKKK',
  'KKKKKKKKKKKKKKKKKKKKKLLK',
  'KKKKAAKKKKKKKKKKKKAAKLLL',
  'NNNAAAANNNNNNNNNNAAAANNN',
  'nnnnAAnnnnnnnnnnnnAAnnnn',
  'KKKKAAKKKKKKKKKKKKAAKKKK',
  'KKKKAAKKKAKKKKAKKKAAKKKK',
  'KKKKAAKKAAAKKAAAKKAAKKKK',
  'KKKKAAKAAAAAAAAAAKAAKKKK',
  'KKKKAAKAAaAaaAaAAKAaKKKK',
  'KKKKAAKAooAAAAooAKAaKKKK',
  'KKKKAAKAwkAAAAwkaKAaKKKK',
  'KKKKAAKAAAQQQQAAaKAaKKKK',
  'KKKKAAKAAQQRRQQAaKAaKKKK',
  'KKKKAAKKAQoQQoQaKKAaKKKK',
  'KKKKAAKKKaQooQaKKKAaKKKK',
  'KKKKKAAAAAAAAAAAAAaKKKKK',
  'KKKKKKAAAAQQQQAAAaKKKKKK',
  'KKKKKKKAAQQQQQQAaKKKKKKK',
  'KKKKKKKAAQQQQQQAaKKKKKKK',
  'KKKKKKKaAAQQQQAaaKKKKKKK',
  'KKKKKKKAAaAAAAaAAKKaKKKK',
  'KKKKKKKAAKKKKKKAAKaKKKKK',
  'KKKKKKKAaKKKKKKAaaKKKKKK',
  'KKKKKKKQQKKKKKKQQKKKKKKK',
  'XXXXXXXXXXXXXXXXXXXXXXXX',
  ...slogan('HANG IN', 24),
  'XXXXXXXXXXXXXXXXXXXXXXXX',
  ...slogan('THERE', 24),
  'XXXXXXXXXXXXXXXXXXXXXXXX',
];
const frame = (art) => {
  const w = art[0].length;
  return [
    'F'.repeat(w + 4),
    'FF' + 'F'.repeat(w) + 'Ff',
    ...art.map(r => 'FF' + r + 'ff'),
    'Ff' + 'f'.repeat(w) + 'ff',
    'f'.repeat(w + 4),
  ];
};
const POSTER_BT = frame(POSTER_ART);
const POSTER_OW = [
  'FFFFFFFFFFFF',
  'FKKKKKKKKKKf',
  'FNAANNNNAANf',
  'FKAKAKKAKAKf',
  'FKAAAAAAAAKf',
  'FKAokAAokAKf',
  'FKAAAQQAAAKf',
  'FKKAAoQAAKKf',
  'FKKKAAAAKKKf',
  'FKKKAKKAKKKf',
  'FXxxXxXxxXXf',
  'FXXxXxxXxXXf',
  'ffffffffffff',
];
// Hung crooked: shear the frame one way, then the other.
const POSTER_OW_A = pad(POSTER_OW.map((r, i) => '.'.repeat(i < 4 ? 0 : i < 9 ? 1 : 2) + r), 14);
const POSTER_OW_B = pad(POSTER_OW.map((r, i) => '.'.repeat(i < 4 ? 2 : i < 9 ? 1 : 0) + r), 14);

// --------------------------------------------------- DALE, VP OF COMPLIANCE
const DALE_C = {
  ...SKIN, ...SHOE, i: '#fff0dc',
  h: '#b4b2c8', H: '#8a88a6',                 // thinning gray hair
  A: '#b4b2c8', B: '#8a88a6', C: '#5e5a72',   // gray suit
  W: '#f4f0e8', V: '#c8c4d8',                 // shirt
  R: '#4a64c8', r: '#2a3a8a',                 // tie
  M: '#3e3a50', m: '#5e5a72', N: '#2b1d3a',   // headset, mic foam
  K: '#b07a44', Q: '#7c4a26',                 // clipboard
  J: '#fffdf4', x: '#8a88a6', G: '#46a04c',   // paper, lines, checks
};
const DALE_OW_A = pad([
  '.....hssss....',
  '....hssssss...',
  '...hhsssssss..',
  '...MhssssooS..',
  '...MhsssssksM.',
  '...MhsssssssM.',
  '....ssssooMMM.',
  '.....SSSSS....',
  '....BAWRAB....',
  '...BAAWRABB...',
  '...BAAWRAB.KJJ',
  '...BAoARABsKJx',
  '...BAoARABsKJJ',
  '...BAoAAABBKJx',
  '...BBoAAAB.KJJ',
  '...BsBBBBC....',
  '....BBBBBC....',
  '.....CCCC.....',
  '.....CCBC.....',
  '.....CCBC.....',
  '.....CCBC.....',
  '.....CCBC.....',
  '.....eeeee....',
], 14);
const DALE_OW_B = pad(patch(DALE_OW_A, {
  19: '....CC.BC.....',
  20: '....CC..BC....',
  21: '....CC..BC....',
  22: '...eee...ee...',
}), 14);
const DALE_BODY = pad([
  '...........mmmmmmmm',
  '.........mmssssssssmm',
  '........mssiissssssssM',
  '.......mssissssssssssSM',
  '.......MsssssssssssssSM',
  '.......MhsssssssssssShM',
  '.......MhhsssssssssShhM',
  '.......MhhsssssssHHHhhM',
  '.......MhhHHHssssssShhM',
  '.....MMMhhooossssooohhMMM',
  '.....mMMhswkksssswkkShMMM',
  '.....mMMhssssssSsssSShMMM',
  '.....mMMsssssssSssssSsMMM',
  '......MMsssssssSSsssSsMM',
  '........sssssssssssSSsM',
  '........sssosssssssoSSM',
  '.........sssooooooooNNM',
  '..........ssssssssNN',
  '...........SSSSSSSS',
  '............SSSSSS',
  '.......AAAAAWWRRWWAAAAB',
  '.....AAAAAAoWWRRWWoAAABBB',
  '.....AAAoAAAoWRRWoAAAoBBB',
  '.....AAAoAAAoWRRWoAAAoBBB',
  '.....AAAoAAAAoRRoAAAAoBBB',
  '.....AAAoAAAAoRRoAAAAoBBB',
  '.....AAAoAAAAAooAAAAAoBBB',
  '.....AAAoAAAAAAAAAABBoBBB',
  '.....AAAoAAAAAACAAABBoBBB',
  '.....AAAoAAAAAAAAAABBoBBB',
  '.....AAAoAAAAAAAAAABBoBBB',
  '.....AAAoAAAAAAAAAABBoBBB',
  '.....AAAoAAAAAACAAABBoBBB',
  '.....AAAoAAAAAAAAAABBoBBB',
  '.....AAAoAAAAAAAAAABBoBBB',
  '.....AAAoAAAAAAAAAABBoBBB',
  '.....AAAoAAAAAACAAABBoBBB',
  '.....AAAoAAAAAAAAAABBoBBB',
  '........oAAAAAAAAAABBoBBB',
  '........AAAAAAAAAABBBoWWW',
  '........AAAAAAAAAABBB.sss',
  '........BBBBBBBBBBBBC.sSs',
  '.........AAAAB..BBBBC..s.',
  '.........AAAAB..BBBBC',
  '.........AAAAB..BBBBC',
  '.........AAAAB..BBBBC',
  '.........AAAAB..BBBBC',
  '.........AAAAB..BBBBC',
  '.........AAAAB..BBBBC',
  '.........AAAAB..BBBBC',
  '.........AAAAB..BBBBC',
  '.........AAAAB..BBBBC',
  '.........AAAAB..BBBBC',
  '.........AAAAB..BBBBC',
  '.........AAAAB..BBBBC',
  '.........AAAAB..BBBBC',
  '.........AAAAB..BBBBC',
  '.........AAAAB..BBBBC',
  '.........AAAAB..BBBBC',
  '.........AAAAB..BBBBC',
  '.........AAAAB..BBBBC',
  '.........AAAAB..BBBBC',
  '.........AAAAB..BBBBC',
  '.........BBBBC..BBBBC',
  '........feeeee..feeeee',
  '........eeeeee..eeeeee',
], 30);
const DALE_BT = layers(DALE_BODY, [
  [[                    // clipboard hugged to the chest
    '....NmN....',
    'KKKNMmMNKKQ',
    'KJJJJJJJJJQ',
    'KJGJxxxxxJQ',
    'KJJJJJJJJJQ',
    'KJGJxxxxJJQ',
    'KJJJJJJJJJQ',
    'KJGJxxxxxJQ',
    'KJJJJJJJJJQ',
    'KJoJxxxJJJQ',
    'KJJJJJJJJJQ',
    'KJJJJJJJJJQ',
    'KQQQQQQQQQQ',
  ], 1, 25],
  [['ss', 'sS', 'sS'], 11, 31],
]);

export const OFFICE = {
  intern: { colors: INTERN_C, ow: [INTERN_OW_A, INTERN_OW_B], battle: INTERN_BT },
  manager: { colors: MANAGER_C, ow: [MANAGER_OW_A, MANAGER_OW_B], battle: MANAGER_BT },
  printer: { colors: PRINTER_C, ow: [PRINTER_OW_A, PRINTER_OW_B], battle: PRINTER_BT },
  plant: { colors: PLANT_C, ow: [PLANT_OW_A, PLANT_OW_B], battle: PLANT_BT },
  synergy: { colors: SYN_C, ow: [SYN_OW_A, SYN_OW_B], battle: SYN_BT },
  poster: { colors: POSTER_C, ow: [POSTER_OW_A, POSTER_OW_B], battle: POSTER_BT },
  dale: { colors: DALE_C, ow: [DALE_OW_A, DALE_OW_B], battle: DALE_BT },
};

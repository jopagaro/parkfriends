// Ambient critter defs (see ../critters.js for the format). Frames face RIGHT.
// Birds, pond life, bugs and the counter-top goldfish. Flat fills, 2-3 tones
// per material lit from the upper-left, 'o' ink only where parts meet.

// replace rows by index: patch(rows, {3: '...'})
const patch = (rows, map) => rows.map((r, i) => (i in map ? map[i] : r));

// ------------------------------------------------------------------ duck (mallard)
const DUCK_C = {
  G: '#3aa05a', g: '#22704a',               // green head
  Y: '#f2c43a', y: '#c8962a',               // bill
  W: '#fffdf4',                             // neck ring
  N: '#b0663c', n: '#7c4428',               // chestnut chest
  A: '#dcd8e6', B: '#b2aec6', C: '#8a86a2', // gray body light -> dark
  U: '#4a64c8',                             // blue wing patch
  T: '#3a3448',                             // black tail curl
  F: '#f08a3a',                             // feet
};
const DUCK_A = [
  '..........GGG...',
  '.........GGGGG..',
  '.........GGGkGYY',
  '.........gGGGGYy',
  '..........WWWW..',
  '.....AAAA.NNNN..',
  '.T.AAAAAAANNNNN.',
  'TTAAAAAAAAANNNN.',
  '.TBBBBBBUUANNNn.',
  '..CBBBBBBBBNNn..',
  '...CCCCCCCCCC...',
  '.......F...F....',
  '......FF..FF....',
];
const DUCK_B = patch(DUCK_A, {
  0: '................',
  1: '..........GGG...',
  2: '.........GGGGG..',
  3: '.........GGGkGYY',
  4: '.........gGGGGYy',
  5: '..........WWWW..',
  11: '........F.F.....',
  12: '.......FFFF.....',
});

// swimming variant: waterline cut below the flanks, whole bird bobs 1px
const DUCK_SWIM_A = DUCK_A.slice(0, 10).concat(['................']);
const DUCK_SWIM_B = DUCK_A.slice(0, 10);

// ------------------------------------------------------------------ duckling
const DUCKLING_C = { Y: '#fae46a', y: '#dcb444', F: '#f08a3a' };
const DUCKLING_A = [
  '....YYY..',
  '...YYYkFF',
  '...YYYY..',
  '.YYYYYYY.',
  'YYYyYYYY.',
  '.yyYYYYy.',
  '..yyyyy..',
  '...F..F..',
];
const DUCKLING_B = [
  '.........',
  '....YYY..',
  '...YYYkFF',
  '.YYYYYYY.',
  'YYYyYYYY.',
  '.yyYYYYy.',
  '..yyyyy..',
  '....FF...',
];

// ------------------------------------------------------------------ crow
const CROW_C = { A: '#5c5c8c', B: '#42426a', C: '#30304e', K: '#a8a4bc', L: '#6e6a86' };
const CROW_A = [
  '........AAA...',
  '.......AAAAA..',
  '.......AAwkKKK',
  '.......AAAAKK.',
  '......BAAAA...',
  '...BBBBBAAA...',
  '.BBBBBBBBAA...',
  'CCCBBoBBBBA...',
  '.CCCCCoBBB....',
  '...CCCCCC.....',
  '......L..L....',
  '.....LL.LL....',
];
const CROW_B = patch(CROW_A, {
  0: '..............',
  1: '........AAA...',
  2: '.......AAAAA..',
  3: '.......AAwkKKK',
  4: '......BAAAAKK.',
  10: '.......LL.....',
  11: '......LLLL....',
});

// ------------------------------------------------------------------ sparrow
const SPARROW_C = { N: '#b8804a', n: '#7e5030', G: '#c8c4d0', W: '#f6ead2', K: '#4a3a3a', F: '#c8906a' };
const SPARROW_A = [
  '.....NNN...',
  '....NNNNN..',
  '....nnkGKK.',
  'n..NNGGGW..',
  'nNNnNNNWWW.',
  '.NnNNnNWWW.',
  '..nnnnnWW..',
  '....F.F....',
];
const SPARROW_B = [
  '.....NNN...',
  '....NNNNN..',
  '....nnkGKK.',
  '...NNGGGW..',
  'nNNnNNNWWW.',
  'nNnNNnNWWW.',
  '..nnnnnWW..',
  '....F.F....',
];

// ------------------------------------------------------------------ seagull
const GULL_C = {
  W: '#fffdf4', V: '#dcd8e6', A: '#aeaec8', B: '#8a8aaa', K: '#3a3448',
  Y: '#f6d84a', R: '#e04848', F: '#f0a080',
};
const GULL_A = [
  '........WWW....',
  '.......WWWWW...',
  '.......WWkWWYYY',
  '.......WWWWWYR.',
  '.......WWWW....',
  '...AAAAAWWWW...',
  '.AAAAAAAAWWWW..',
  'KKAABBBAAWWWW..',
  '.KKBBBBAWWWWV..',
  '....VVVVVVVV...',
  '......F..F.....',
  '.....FF.FF.....',
];
const GULL_B = patch(GULL_A, {
  0: '..AA....WWW....',
  1: '.AAAA..WWWWW...',
  2: '.KAAAA.WWkWWYYY',
  3: '.KKAAAAWWWWWYR.',
  4: '...AAAAWWWW....',
  5: '....AAAAWWWW...',
  6: '.....AAAAWWWW..',
  7: '..VVVVVAAWWWW..',
  8: '...VVVVVWWWWV..',
});

// ------------------------------------------------------------------ owl
const OWL_C = {
  N: '#a8743c', n: '#7a4e28', F: '#e8c890', B: '#f0dcb0', b: '#c89c66',
  Y: '#f6d84a', K: '#e8a030', O: '#c8962a',
};
const OWL_A = [
  '.N......N.',
  '.NNNNNNNNn',
  'NFFFNNFFFn',
  'FYYYFFYYYF',
  'FYkYFFYkYF',
  'FYYYFFYYYF',
  'NFFFKKFFFn',
  '.NNNNKNNnn',
  'NNBBBBBBNn',
  'NNBbBBbBNn',
  'NNBBBBBBNn',
  '.nNBBBBNn.',
  '..nnnnnn..',
  '...O..O...',
];
const OWL_B = patch(OWL_A, {
  0: '..........',
  1: '.NNNNNNNNn',
  4: 'FYYkFFYYkF',
});

// ------------------------------------------------------------------ bat
const BAT_C = { A: '#8a7aa6', a: '#6a5a86', B: '#5a4a72', C: '#433656', P: '#f4a0b0' };
const BAT_A = [
  'B...........B',
  'BB..A...A..BB',
  'BBB.APAPA.BBB',
  '.BBBAkAkABBB.',
  '..BCAAAAACB..',
  '...CaAwAaC...',
  '....aaaaa....',
  '.....a.a.....',
  '.............',
  '.............',
  '.............',
];
const BAT_B = [
  '....A...A....',
  '....APAPA....',
  '....AkAkA....',
  '.BBBAAAAABBB.',
  'BBCCaAwAaCCBB',
  'BC..aaaaa..CB',
  'B....a.a....B',
  '.............',
  '.............',
  '.............',
  '.............',
];

// ------------------------------------------------------------------ parrot
const PARROT_C = {
  R: '#e84848', r: '#a82838', G: '#58c04a', g: '#3a8a3a', U: '#4a7ae0', u: '#2a4aa0',
  Y: '#f6d84a', K: '#f4ecd8', J: '#4e4460', O: '#8a86a2',
};
const PARROT_A = [
  '....RRR...',
  '...RRRRR..',
  '...RRwkKK.',
  '...rRRRKJ.',
  '....rRRJ..',
  '...GGGGG..',
  '..GGGGGGG.',
  '..YGGGGGG.',
  '.UUYGGGGg.',
  '.UuUGGGgg.',
  '..UuUgggg.',
  '..UUU.O...',
  '...Uu.....',
  '....u.....',
];
const PARROT_B = patch(PARROT_A, {
  0: '..........',
  1: '....RRR...',
  2: '...RRRRR..',
  3: '...RRwkKK.',
  4: '...rRRRKJ.',
  5: '...GrRRJ..',
  12: '..Uu......',
  13: '..u.......',
});

// ------------------------------------------------------------------ butterfly (big)
const FLY_C = { O: '#f49a3a', D: '#c8642a', Y: '#fad860', w: '#fffdf4', K: '#3a3448' };
const FLY_A = [
  '...o...o...',
  'OOO.o.o.OOO',
  'OwOO.K.OOwO',
  'ODOOOKOOODO',
  '.OOOOKOOOO.',
  '..YYYKYYY..',
  '.YYwYKYwYY.',
  '.YYY.K.YYY.',
  '..Y.....Y..',
  '...........',
  '...........',
  '...........',
];
const FLY_B = [
  '.OO.....OO.',
  '.OwO...OwO.',
  '.ODOo.oODO.',
  '..OOO.OOO..',
  '...OOKOO...',
  '....OKO....',
  '...YYKYY...',
  '..YwYKYwY..',
  '..YY.K.YY..',
  '...Y...Y...',
  '...........',
];

// ------------------------------------------------------------------ ladybug
const BUG_C = { R: '#e8484e', r: '#a8283c', K: '#3a3448', L: '#5a5070' };
const BUG_A = [
  '.L..L...',
  '.RRRR...',
  'RkRRkRKw',
  'ooooooKK',
  'RRkRRkKw',
  '.rrrr...',
  '.L..L...',
];
const BUG_B = patch(BUG_A, { 0: '..L..L..', 6: '..L..L..' });

// ------------------------------------------------------------------ koi (swims; map draws the water)
const KOI_C = { W: '#fffdf4', V: '#d8d4e4', O: '#f08a3a', D: '#c85a28', T: '#f8b070' };
const KOI_A = [
  '........V.....',
  'TT...WWWVWOO..',
  '.TTWOOWWWOOOk.',
  '..TWOOWWWWOOOO',
  '.TTWWWWOOWWWk.',
  'TT...WWWVWW...',
  '........V.....',
];
const KOI_B = [
  'T.......V.....',
  'TTT..WWWVWOO..',
  '..TWOOWWWOOOk.',
  '..TWOOWWWWOOOO',
  '...WWWWOOWWWk.',
  '.....WWWVWW...',
  '........V.....',
];

// ------------------------------------------------------------------ goldfish in a bowl
const BOWL_C = {
  G: '#e6f6ff', g: '#b8d8ec', B: '#9ad0f4', b: '#5aa4e8',
  O: '#f8902a', D: '#c85a28', S: '#8a7aa0', s: '#5c5078',
};
const BOWL_A = [
  '.GGGGGGGGG.',
  '..GBBBBBG..',
  '.GBBBBBBBG.',
  'GwBBBBBBBBG',
  'GwBDBOOBBBG',
  'GBBBDOOkBbG',
  'GBBDBOOBBbG',
  '.GBBBBBBbg.',
  '..gbbbbbg..',
  '.SSSSSSSSS.',
  '..sssssss..',
];
const BOWL_B = patch(BOWL_A, {
  4: 'GwBBBBBBBBG',
  5: 'GBBBBBDBOOG',
  6: 'GBBBBBBDOkG',
  7: '.GBBBBDBOg.',
});

// ------------------------------------------------------------------ frog
const FROG_C = { G: '#6ac850', g: '#3c8a3a', L: '#dcf2a4', P: '#f4c8d0' };
const FROG_A = [
  '.......GG..',
  '......GwkG.',
  '...GGGGGGGG',
  '..GGGGGGGGG',
  '.GGgGGGoooo',
  '.gGGGGLLLL.',
  'gGGgGGLLL..',
  'ggGGggGLG..',
  '.ggggGGGGG.',
];
const FROG_B = patch(FROG_A, {
  5: '.gGGGGLLLLL',
  6: 'gGGgGGLLLL.',
  7: 'ggGGggGLLG.',
});

// ------------------------------------------------------------------ small turtle
const TURT_C = {
  S: '#b07a40', s: '#7e5230', H: '#d8a860', y: '#6a4428',
  G: '#8ad070', g: '#5a9a48',
};
const TURT_A = [
  '...SSSSS.....',
  '..SHHSsSS....',
  '.SHSSsSSSsGG.',
  '.SSsSSSsSsGkG',
  'gyyyyyyyyyGGG',
  '..gG...gG....',
];
const TURT_B = [
  '...SSSSS.....',
  '..SHHSsSS..GG',
  '.SHSSsSSSsGkG',
  '.SSsSSSsSsGGG',
  'gyyyyyyyyyG..',
  '.gG...gG.....',
];

export const SKY_WATER = {
  duck: { colors: DUCK_C, ow: [DUCK_A, DUCK_B] },
  duck_swim: { colors: DUCK_C, ow: [DUCK_SWIM_A, DUCK_SWIM_B] },
  duckling: { colors: DUCKLING_C, ow: [DUCKLING_A, DUCKLING_B] },
  crow: { colors: CROW_C, ow: [CROW_A, CROW_B] },
  sparrow: { colors: SPARROW_C, ow: [SPARROW_A, SPARROW_B] },
  seagull: { colors: GULL_C, ow: [GULL_A, GULL_B] },
  owl: { colors: OWL_C, ow: [OWL_A, OWL_B] },
  bat: { colors: BAT_C, ow: [BAT_A, BAT_B] },
  parrot: { colors: PARROT_C, ow: [PARROT_A, PARROT_B] },
  butterfly_big: { colors: FLY_C, ow: [FLY_A, FLY_B] },
  ladybug: { colors: BUG_C, ow: [BUG_A, BUG_B] },
  koi: { colors: KOI_C, ow: [KOI_A, KOI_B] },
  goldfish: { colors: BOWL_C, ow: [BOWL_A, BOWL_B] },
  frog: { colors: FROG_C, ow: [FROG_A, FROG_B] },
  turtle_small: { colors: TURT_C, ow: [TURT_A, TURT_B] },
};

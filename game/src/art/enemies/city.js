// city zone enemies (see enemies.js for the def format, kit.js for helpers).
import { mirror, patch, stamp, lift, hflip, recolor, shift, rim } from './kit.js';

// Local layout helpers (equal-length rows are required).
const pad = (rows, w, left = 0) => rows.map(r => ('.'.repeat(left) + r).padEnd(w, '.'));
const blank = (w, h) => Array.from({ length: h }, () => '.'.repeat(w));
// Paint `front` over `back` (both full-size): front's '.' lets back show.
const over = (back, front) => stamp(back, front, 0, 0);

// ============================================================ RACCOON
const RACCOON_C = {
  A: '#c4bece', B: '#9a94b2', C: '#6e6888',   // fur light -> dark
  M: '#3e3a50',                               // bandit mask / tail rings
  W: '#fffdf4', V: '#ddd8e4',                 // white muzzle + shade
  P: '#4e4460',                               // paws
  Y: '#ecc485', y: '#c8945a',                 // bread / crust
  G: '#74c25a', g: '#3f8a3e', R: '#e8584e', Q: '#f6d84a', // lettuce, tomato, cheese
};

const RACCOON_OW_A = [
  '.........C..C..',
  '........BAABBC.',
  '.......BAWWWAA.',
  '......BMMkwMMWW',
  '......BMMMMMWWk',
  '.......BAAWWo..',
  '......BAAAAAB..',
  'MMAA.BAAAAAPYYy',
  'MMAAMMBAAAAPGRQ',
  '.MAAMMBBAAAPyyy',
  '.....CBBBAAB...',
  '......CCBBBC...',
  '......PP..PP...',
];
const RACCOON_OW_B = patch(lift(RACCOON_OW_A, 1), {
  13: '.......PPPP....',
});

const RACCOON_HALF = [
  '...W............',
  '...WW...........',
  '...WMW..........',
  '...WMMW....AAAAA',
  '...AMMMWAAAAAAAB',
  '...AAMMAAAAAAAAB',
  '..AAAAAAWWWWAAAB',
  '..AAAAWWWWWWWWAB',
  '.AAAMMMMMMMMMMMM',
  'WAAMMMMAAAAMMMMM',
  'WWAMMMMwwwwMMMMM',
  'WWWAMMMMMMMMMMWW',
  '.WWWAMMMMMMMMWWW',
  '..WWWAAMMMMAWWWW',
  '...WAAAAAAAWWWkk',
  '....BAAAAAAWWWWk',
  '.....BAAAAAVWWWo',
  '......BBAAAVWooo',
  '.......BBBAAVVVV',
  '.......BBAAAAAAA',
  '....BBBAAAAAAAAA',
  '...BAAAAAAAAAAAA',
  '..BAAAAoAAAAAAAA',
  '..BAAAAoAAAAAAAA',
  '.BAAAAAoAAAAAAAA',
  '.BAAAAAoAAAAAAAA',
  '.BBAAAAAoAAAAAAA',
  '..CBBAAAAoAAAAAA',
  '...CBBBAAAAAAAAA',
  '...BBAAAAAAAAAAA',
  '...CBBAAAAAAAAAA',
  '...CCBBBAAAAAAAA',
  '....CCBBBBBBAAAA',
  '....CCCCBBBBBBBB',
  '......CCBBB.....',
  '......CCBBB.....',
  '.....PPPPPP.....',
];
const RACCOON_BODY = rim(mirror(RACCOON_HALF), { A: 'B', B: 'C', W: 'V' }, 3);
// shifty eyes: both pupils slid to the same side; right brow cocked up
const RACCOON_FACE = [
  '.................ooo',
  '..............ooo...',
  '....................',
  '..AAAA........wwww..',
  '..wwkk........wwkk..',
];
const RACCOON_TAIL = [
  '.....MM',
  '....MMMM',
  '....AAAA',
  '...AAAAB',
  '...MMMM.',
  '..MMMMM.',
  '..AAAB..',
  '.AAAAB..',
  '.MMMM...',
  'MMMMM...',
  'AAAB....',
  'AAB.....',
];
const RACCOON_SANDWICH = [
  '...yyyyyyyy.y.....',
  '..yYYYYYYYYyYy....',
  '.MMYYYYYYYYYYYyMM.',
  'MCMGgGRRRGGQQGMCMM',
  'MMCYYYYYYYYYYYCMMM',
  '.MMyYYYYYYYYYyMMM.',
  '...yyyyyyyyyyyy...',
];
const RACCOON_BATTLE = (() => {
  const W = 38, H = RACCOON_BODY.length;
  let body = pad(stamp(RACCOON_BODY, RACCOON_FACE, 6, 6), W);
  const tail = stamp(blank(W, H), RACCOON_TAIL, 29, 17);
  let out = over(tail, body);
  out = stamp(out, RACCOON_SANDWICH, 7, 23);
  return out;
})();

// ============================================================ SUBWAY RAT
const RAT_C = {
  A: '#b4b2c8', B: '#8a88a6', C: '#5c5a78',   // fur
  P: '#f4a0b0', p: '#c86a88',                 // pink ears / nose / tail / feet
  Y: '#f2b860', y: '#b8582a',                 // crust
  Q: '#fff09a', q: '#f2d24a', R: '#d84850',   // cheese + pepperoni
};
const RAT_OW_A = [
  '..........PP.......',
  '.........PppA......',
  '.....BBAAAAAAA.....',
  '....BAAAAAAAABkA...',
  '...BBAAAAAAAAAAAP..',
  '..CBBBAAAAAAAAoYYYY',
  '..CCBBBBAAAAA..QRQq',
  '.pCCCCBBBBBB...QQq.',
  '.p..CC...CC....Rq..',
  'p...pp...pp....q...',
];
const RAT_OW_B = patch(RAT_OW_A, {
  8: '.p...CC.CC......Rq.',
  9: 'p....pp.pp......q..',
});
const RAT_HALF = [
  '.CCC..........',
  'CBBBC.........',
  'CBPPBC........',
  'CBPpPBC.......',
  'CBPppPB..AAAAA',
  '.CBPPBAAAAAAAA',
  '..CBBAAAAAAAAA',
  '...BAAAAAAAAAA',
  '..BAAAAAAAAAAA',
  '..BAAABBBBAAAA',
  '..BAAAwkkwAAAA',
  '..BAAAAAAAAAAA',
  '...BooAAAAAAAA',
  '.....BooAAAAPP',
  '.......BAAAAPp',
  '........BAAAAo',
  '.....BBBBAAAAA',
  '....BAAAAAAAAA',
  '...BAAAAAAAAAA',
  '..BAAAAAAAAAAA',
  '..BAAAAAAAAAAA',
  '..BAAAAAAAAAAA',
  '..CBAAAAAAAAAA',
  '..CBBAAAAAAAAA',
  '..CBBBAAAAAAAA',
  '...CBBBBAAAAAA',
  '...CCBBBBBBBBB',
  '....CCBB......',
  '...PPPPP......',
];
const RAT_SLICE = [
  'PYYyYYYYYYYYyYYP',
  'PyYYYYYYYYYYYYyP',
  '.QQQQqQQQQQQQQq.',
  '.QRRQQQQQQRRQqq.',
  '..RRQQQQQQRRQq..',
  '..QQQQQRRQQQqq..',
  '...QQQQRRQQQq...',
  '...QqQQQQQQqq...',
  '....QQQQQQqq....',
  '....qQRRQQq.....',
  '.....QRRQq......',
  '......QQq.......',
  '.......q........',
];
const RAT_TAIL = [
  '.PP...',
  'PP....',
  'Pp....',
  'Pp....',
  '.Pp...',
  '..Ppp.',
  '...ppp',
];
const RAT_BATTLE = (() => {
  const body = pad(rim(mirror(RAT_HALF), { A: 'B', B: 'C', P: 'p' }, 2), 33, 5);
  const tail = stamp(blank(33, body.length), RAT_TAIL, 0, 20);
  return stamp(over(tail, body), RAT_SLICE, 11, 15);
})();

// ============================================================ SKATEBOARD KID
const SKATER_C = {
  s: '#ffd4ac', S: '#eeac80', x: '#c47a58',   // skin
  C: '#f07a6a', c: '#d84850',                 // backwards cap
  N: '#6e4230', n: '#4a2c24',                 // hair
  H: '#6ad4c8', h: '#34a0a0', J: '#1e6a6a',   // hoodie
  B: '#7a98ee', b: '#4a64c8', d: '#2a3a8a',   // jeans
  W: '#fffdf4', E: '#d84850',                 // sneakers
  D: '#e88838', F: '#b8582a', Y: '#f2d24a',   // deck, deck shade, wheels
  G: '#5e5a72', g: '#3e3a50', y: '#c89a28',   // grip tape / trucks / wheel shade
};
const SKATER_TOP = [
  '.....CCCCC.....',
  '....CCCCCCC....',
  '.ccccCCCCCCC...',
  '....NNsssssss..',
  '....NNssssoos..',
  '....NssssssksS.',
  '.....sssssssS..',
  '......sssoo....',
  '......SSSS.....',
  '....hHHHHH.....',
  '....hHHHHHH....',
  '....hHHoHHH....',
  '....hhHoHHH....',
  '....hhHHosh....',
  '....JhhhhhJ....',
];
const SKATER_OW_A = [
  ...SKATER_TOP,
  '....bBBBBBb....',
  '...bBBb.bBBb...',
  '..bBBb...bBBb..',
  '..WWE.....WWE..',
  'DGGGGGGGGGGGGGD',
  '.FFFFFFFFFFFFF.',
  '...YY.....YY...',
];
const SKATER_OW_B = [
  ...SKATER_TOP,
  '....bBBBBBb....',
  '...bBBb.bBB....',
  '..bBBb..bBB....',
  '.bBBb...WWE....',
  'bBBb.GGGGGGGGGD',
  'bBb...FFFFFFFF.',
  'WWE.....YY..YY.',
];

const SKATER_HALF = [
  '.........CCCC',
  '.......CCCCCC',
  '......CCCCCCC',
  '.....CCCCCCCC',
  '.....CCCCCCCn',
  '....cccccccnN',
  '....NNnssssss',
  '...sNnsssssss',
  '...sNsoooooss',
  '...xsssssssss',
  '...xsssssssss',
  '....ssssssssS',
  '....sssssssSS',
  '.....ssssssss',
  '......Sssssss',
  '.......SSSSSS',
  '.........xSSS',
  '......hhHHJJJ',
  '....hHHHHHJss',
  '..hHHHHHHHHJJ',
  '.hHHHHHHHHWHH',
  '.HHHHHHHHHWHH',
  '.HHHoHHHHHHHH',
  'hHHHoHHHHHHHH',
  'hHHHoHHHHHHHH',
  'hHHHoHHoooooo',
  'hHHHoHHoHHHHH',
  'hHHHoHHoHHHHH',
  'hhHHohhoooooo',
  'ssJJJJJJJJJJJ',
  'ssbBBBBBBBBBB',
  'xs.bBBBBBBBBB',
  '...bBBBBBBBBB',
  '...bBBBBBBBB.',
  '...bBBBBBBB..',
  '...bBBBBBBB..',
  '...bBBBBBBB..',
  '...dddddddd..',
  '..WWWWWWWWE..',
  '..EEEEEEEEE..',
];
const SKATER_FACE = [            // stamped at (6, 9): bored eyes glancing right, lopsided mouth
  'wkks......wkks',
  '..............',
  '..............',
  '..............',
  '......ooooo...',
];
const SKATER_BOARD = [
  '....DDD....',
  '...DDDDF...',
  '..DDDDDDF..',
  'YYgGGGGGgYY',
  'yygDDDDDgyy',
  '..DDDDDDF..',
  '..DDYYDDF..',
  '..DDDYYDF..',
  '..DDDDYYF..',
  '..DDDYYDF..',
  '..DDYYDDF..',
  '..DDDYYDF..',
  '..DDDDYYF..',
  '..DDDYYDF..',
  '..DDDDDDF..',
  'YYgDDDDDgYY',
  'yygGGGGGgyy',
  '..DDDDDDF..',
  '...DDDDF...',
  '....DDF....',
];
const SKATER_BATTLE = (() => {
  const W = 36;
  let body = rim(mirror(SKATER_HALF), { H: 'h', h: 'J', s: 'S', B: 'b', b: 'd', W: 'E', C: 'c' }, 2);
  body = pad(stamp(body, SKATER_FACE, 6, 9), W);
  const board = stamp(blank(W, body.length), SKATER_BOARD, 24, 19);
  let out = over(board, body);
  return stamp(out, ['sss', 'sSS', '.x.'], 24, 28);   // hand gripping the board
})();

// ============================================================ STERN ADULT
const STERN_C = {
  s: '#f0b88a', S: '#d8966a', x: '#a86a48',   // skin
  H: '#c4bece', h: '#8a88a6',                 // graying hair
  L: '#b8ccff',                               // glasses lens
  T: '#a878d8', t: '#7a4aa8', U: '#4a2a6e', I: '#c8a8ec', // cardigan
  Y: '#fbeec8', y: '#e8d4a0',                 // blouse
  G: '#f2d24a',                               // buttons
  D: '#6e4230', d: '#4a2c24',                 // slacks
  Z: '#2b1d3a',                               // shoes
};
const STERN_TOP = [
  '....HHH.........',
  '...HhHHH........',
  '...HHhHHHHHH....',
  '....HHHHHHHHH...',
  '....HHHHHHsss...',
  '....HHHHsooooo..',
  '.....HHSsokLwo..',
  '.....HSsssoooS..',
  '......ssssssss..',
  '......ssssooo...',
  '.......SSSSs....',
  '......TYYTTT....',
  '.....TTYyTTTT...',
  '....TTTTTTTTTT..',
  '....TtTsooooss..',
  '....TtToTTTTTt..',
  '....TttoooooTt..',
  '....tttttttttt..',
  '.....DDDDDDD....',
];
const STERN_OW_A = [
  ...STERN_TOP,
  '.....DDDdDD.....',
  '.....DD..dD.....',
  '....ZZZ..ZZZ....',
];
const STERN_OW_B = [
  ...STERN_TOP,
  '.....DDDdD......',
  '......DDdD......',
  '......ZZZZZ.....',
];
const STERN_HALF = [
  '...........HHHH',
  '..........HHHHH',
  '..........HhHHH',
  '...........hhhh',
  '........HHHHHHH',
  '.......HHHHHHHH',
  '......HHHHhHHHH',
  '......HHHhHHHHH',
  '......HHssssssH',
  '......Hssssssss',
  '......sssssssss',
  '.....xoooooooss',
  '.....xoLLLLLooo',
  '.....soLLLLLoss',
  '......ooooooass',
  '......ssssssSSS',
  '.......sssssSSS',
  '.......sssssooo',
  '........Sssssss',
  '.........SSSSSS',
  '...........xSSS',
  '.......TTTTTYYY',
  '.....TTTTTTTYYY',
  '...TTTTTTTTTtYy',
  '..TTTTTTTTTTtYy',
  '.TTTTTTTTTTTTtY',
  '.TTTTTTTTTTTTtG',
  '.TTTTTTTTTTTTtY',
  '.TTTTTTTTTTTTtY',
  '.TTTTTTTTTTTTtY',
  '.TTTTTTTTTTTTtY',
  '.TTTTTTTTTTTTtY',
  '.TTTTTTTTTTTTtY',
  '.TTTTTTTTTTTTtY',
  '.TTTTTTTTTTTTtY',
  '.tTTTTTTTTTTTtG',
  '.ttTTTTTTTTTTtY',
  '..ttttttttttttt',
  '...DDDDDDDDDDDD',
  '...DDDDDDDDDDDD',
  '...DDDDDDDDDD..',
  '....DDDDDDDDD..',
  '....DDDDDDDDD..',
  '....DDDDDDDDD..',
  '...ZZZZZZZZZZ..',
];
// lowered V brows, glint on one lens, pupils glaring straight ahead
const STERN_FACE = [
  '..oo............oo..',
  '....oooo....oooo....',
  '....................',
  '....................',
  '....kk........kk....',
];
// arms crossed: back forearm on top, front forearm below, hands tucked
const STERN_ARMS = [
  '.ss.ooooooooooooooooooooo.SS..',
  '.sSoIIIIIIIIIIIIIIIIIIIIIoSSt.',
  'TsSTTTTTTTTTTTTTTTTTTTTTTTSSt.',
  'ToooTTTTTTTTTToIIIIIIIIIIIooTt',
  'TTTTTTTTTTTTTToTTTTTTTTTTTTTtt',
  'TtttttttttttttotttttttttttttUt',
  '.oooooooooooooooooooooooooooo.',
];
const STERN_BATTLE = (() => {
  let body = rim(mirror(STERN_HALF.map(r => r.replace(/a/g, 's'))), { T: 't', t: 'U', s: 'S', D: 'd', H: 'h', Y: 'y' }, 2);
  body = stamp(body, STERN_FACE, 5, 9);
  body = stamp(body, ['.ww', '..w'], 20, 12);   // lens glint
  return stamp(body, STERN_ARMS, 0, 27);
})();

// ============================================================ PARKING METER
const METER_C = {
  T: '#6ad4c8', t: '#34a0a0', u: '#1e6a6a',   // housing
  W: '#fbeec8', V: '#e8d4a0',                 // dial window
  R: '#f07a6a', r: '#d84850', X: '#9c2c3c',   // EXPIRED flag
  M: '#b4b2c8', m: '#8a88a6', n: '#5c5a78',   // pole metal
  K: '#dcdae6', Y: '#f2d24a',                 // concrete, coin glint
};
const METER_OW_A = [
  '....tTTTt...',
  '...TTTTTTt..',
  '..TTWWWWWtt.',
  '..TRRRRRRWt.',
  '..TWrrrrXWt.',
  '..TWooWoXVt.',
  '..TWkwWkwVt.',
  '..TWWWWWVVt.',
  '..ttVVVVVtu.',
  '..tttoootuu.',
  '...tttttuu..',
  '....uuuuu...',
  '.....MMn....',
  '.....MMn....',
  '.....MMn....',
  '.....Mmn....',
  '.....Mmn....',
  '...KKKKKKK..',
];
const METER_OW_B = patch(lift(METER_OW_A, 2), { 3: '..TWRRRRRRt.', 4: '..TWWrrrrXt.' });

const METER_BATTLE = [
  '.........TTTTTTt..........',
  '......TTTTTTTTTTTtt.......',
  '....TTTTTTTTTTTTTTttt.....',
  '...TTTTTTTTTTTTTTTTttt....',
  '..TTTTTTTTTTTTTTTTTTttt...',
  '..TTTooooooooooooooottu...',
  '..TToWWRRRRRRRRRRRRotuu...',
  '..TToWRwwwRwRwRwwwRotuu...',
  '..TToWRwwRRRwRRwwwRotuu...',
  '..TToWRwwwRwRwRwRRrotuu...',
  '..TToWWrrrrrrrrrrrrotuu...',
  '..TToWWWWWWWWWWWXWVotuuMM.',
  '..TToWWWWWWWWWWWXWVotuunnm',
  '..TToWooooWWooooXVVotuuMM.',
  '..TToWwkkWWWwkkWXVVotuu...',
  '..TToWWWWWWWWWWWXVVotuu...',
  '..TToVVVVVVVVVVVVVVotuu...',
  '..TTTooooooooooooooottu...',
  '..TTTTTTTTTTTTTTTTtttuu...',
  '..TTTTTTToooooooTTtttuu...',
  '..TTTTTTTo#####oTtttuuu...',
  '..TTTTTTToooooooTtttuuu...',
  '..TTTTTTTTTTTTTTTtttuuu...',
  '..tTTTTTToYoTTTTTtttuuu...',
  '..ttTTTTTTTTTTTTtttuuuu...',
  '...ttttttttttttttuuuuu....',
  '....tttttttttttuuuuuu.....',
  '......uuuuuuuuuuuuu.......',
  '.........nMMMmmn..........',
  '.........nMMMmmn..........',
  '.........nMMMmmn..........',
  '.........nMMMmmn..........',
  '.........nMMMmWWWWWw......',
  '.........nMMMmWoooWw......',
  '.........nMMMmWWWWWw......',
  '.........nMMMmWoooww......',
  '.........nMMMmWWWWw.......',
  '.........nMMMmmn..........',
  '.........nMMMmmn..........',
  '.........nMMMmmn..........',
  '........nnMMMmmnn.........',
  '.....KKKKKKKKKKKKKKK......',
  '...KKKKKKKKKKKKKKKKKKK....',
];

// ============================================================ UNION PIGEON
// Same colors as park.js PIGEON_C (copied, not imported) + hard hat / sign.
const UPIGEON_C = {
  A: '#c4c2da', B: '#9896b6', C: '#6c6888',
  N: '#4fae8e', n: '#7a58a4',
  R: '#f08a3a', K: '#4e4460', b: '#ece8f4',
  F: '#e8788a', f: '#b84a6a',
  Y: '#f6d84a', y: '#c8962a',                 // hard hat
  S: '#fbeec8', s: '#e8d4a0',                 // sign board
  D: '#94603e', d: '#6e4230',                 // stick
  X: '#d84850',                               // sign lettering
};
const UPIGEON_OW_A = [
  'SSSSSS.........',
  'SXXXXs...YYY...',
  'SSSSSs..YYYYy..',
  '.ssDss.yyyyyyyy',
  '...D....ARkAAb.',
  '...D....AAAAKKK',
  '...D...nNNAA...',
  '...D..nNNnNA...',
  '...DBBnnnnNAA..',
  '..BBBBBBBAAAA..',
  'CCCBBoBBBAAAA..',
  '.CCCCCoBBBAA...',
  '...CCCCCBBA....',
  '.......F..F....',
  '......FF.FF....',
];
const UPIGEON_OW_B = [
  'SSSSSS.........',
  'SXXXXs....YYY..',
  'SSSSSs...YYYYy.',
  '.ssDss..yyyyyyy',
  '...D.....ARkAAb',
  '...D.....AAAAKK',
  '...D...nNNAA...',
  '...D..nNNnNA...',
  '...DBBnnnnNAA..',
  '..BBBBBBBAAAA..',
  'CCCBBoBBBAAAA..',
  '.CCCCCoBBBAA...',
  '...CCCCCBBA....',
  '........FF.....',
  '.......FF......',
];
// park.js pigeon battle half, copied (head top trimmed for the hat)
const UPIGEON_HALF = [
  '...........AAAAA',
  '..........AAAAAA',
  '.........AAAAAAA',
  '........AAAAAAAA',
  '........ACCCCAAA',
  '........wRkRRAAb',
  '........ARRRAAAK',
  '........AAAAAAAK',
  '.........AAAAAAK',
  '..........AAAAAA',
  '.........nNNNNNN',
  '........nnNNNNNN',
  '.......nnnNNNNNN',
  '......BnnnnNNNNN',
  '....BBBBnnnnnNNN',
  '..BBBBBBAnnnnnnn',
  '.BBBBBBBAAAAnnnn',
  'BBBBBBBoAAAAAAAA',
  'BBBBBBoAAAAAAAAA',
  '.BBBBoBAAAAAAAAA',
  '.BBBBBoAAAAAAAAA',
  '..BBBoBAAAAAAAAA',
  '..BBBBoAAAAAAAAA',
  '..CBBoBBAAAAAAAA',
  '..CCBBoBAAAAAAAA',
  '..CCCBoBBAAAAAAA',
  '..CCCBBoBAAAAAAA',
  '...CC.CBBBAAAAAA',
  '...C..CCBBBBAAAA',
  '......CC.CBBBBBB',
  '.......C.CCCBBBB',
  '.........CCCCCCC',
  '........CC.FF.CC',
  '........C..FF..C',
  '..........FFFF..',
  '.........FF.F.F.',
];
const UPIGEON_HAT = [
  '..........yYYYYYYYYYy..........',
  '........YYYYYYYYYYYYYYy........',
  '.......YYYYYYYyYYYYYYYYy.......',
  '......YYYYYYYYyYYYYYYYYYy......',
  '......YYYYYYYYyYYYYYYYYYy......',
  '....yyyyyyyyyyyyyyyyyyyyyyy....',
];
// "MORE / SEED" picket sign on a stick
const UPIGEON_SIGN = [
  'SSSSSSSSSSSSSSSSSSs',
  'SSXSXSXXXSXXSSXXXSs',
  'SSXXXSXSXSXSXSXSSSs',
  'SSXXXSXSXSXXSSXXSSs',
  'SSXSXSXSXSXSXSXSSSs',
  'SSXSXSXXXSXSXSXXXSs',
  'SSSSSSSSSSSSSSSSSSs',
  'SSXXXSXXXSXXXSXXSSs',
  'SSXSSSXSSSXSSSXSXSs',
  'SSXXXSXXSSXXSSXSXSs',
  'SSSSXSXSSSXSSSXSXSs',
  'SSXXXSXXXSXXXSXXSSs',
  'SSSSSSSSSSSSSSSSSSs',
  'sssssssssDdssssssss',
  '.........Dd........',
  '.........Dd........',
  '.........Dd........',
  '.........Dd........',
  '.........Dd........',
  '.........Dd........',
  '.........Dd........',
  '.........Dd........',
];
const UPIGEON_BATTLE = (() => {
  const W = 46;
  const bird = rim(mirror(UPIGEON_HALF), { A: 'B', B: 'C', N: 'n' }, 3);
  const top = 4; // rows added for hat
  let rows = pad([...blank(32, top), ...bird], W);
  rows = stamp(rows, UPIGEON_HAT, 0, 0);
  const sign = stamp(blank(W, rows.length), UPIGEON_SIGN, 27, 0);
  rows = over(sign, rows);
  // wing gripping the stick
  rows = stamp(rows, ['......AAB..', '....AAAABBB', 'AAAAABBBBBC', 'BBBBBBCCCC.', '.CCCCCC....'], 27, 18);
  return rows;
})();

export const CITY = {
  raccoon: { colors: RACCOON_C, ow: [RACCOON_OW_A, RACCOON_OW_B], battle: RACCOON_BATTLE },
  rat: { colors: RAT_C, ow: [RAT_OW_A, RAT_OW_B], battle: RAT_BATTLE },
  skater: { colors: SKATER_C, ow: [SKATER_OW_A, SKATER_OW_B], battle: SKATER_BATTLE },
  stern: { colors: STERN_C, ow: [STERN_OW_A, STERN_OW_B], battle: STERN_BATTLE },
  meter: { colors: METER_C, ow: [METER_OW_A, METER_OW_B], battle: METER_BATTLE },
  unionpigeon: { colors: UPIGEON_C, ow: [UPIGEON_OW_A, UPIGEON_OW_B], battle: UPIGEON_BATTLE },
};

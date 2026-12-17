// villain_brine enemies (see enemies.js for the def format, kit.js for helpers).
// The Test Kitchen under Chief Thorne's house (docs/TEST_KITCHEN.md):
// Dr. Lyle Brine, Korvac's Head of Flavor Science, his lab techs, and the
// dosed taste-test volunteers in paper hats. Korvac red #e8582a + yellow.
import { mirror, patch, stamp, lift, rim } from './kit.js';

// Right-pad every row to width w (so drafts never come out ragged).
const pad = (rows, w) => rows.map(r => r.padEnd(w, '.'));
// Stamp a list of [rows, dx, dy] layers in order.
const layers = (base, list) => list.reduce((acc, [rows, dx, dy]) => stamp(acc, rows, dx, dy), base);

const SKIN = { s: '#ffd4ac', S: '#eeac80', t: '#c88060' };
const KORVAC = { R: '#e8582a', r: '#a8361a', Y: '#f6c838', y: '#c89a28' };
const K7 = { O: '#f8a030', Q: '#e8582a', q: '#fff09a' };          // the orange powder
const K_RED = ['R.R', 'RR.', 'R.R'];                               // the Korvac K

// ============================================================ DR. LYLE BRINE
// Matches NAMED_LOOKS.brine: slick black hair, round glasses, goatee, white
// lab coat over a black turtleneck, Korvac-red ID badge. Holds up a test tube
// of K-7 like it's a fine wine.
const BRINE_C = {
  ...SKIN, ...KORVAC, ...K7,
  h: '#1e1a24', H: '#38324a', j: '#6e6a88',     // slick black hair + comb shine
  L: '#cfe6f6', l: '#a4c6e2',                   // round lenses
  W: '#f4f4f8', V: '#cfcfdc', v: '#9e9cb4',     // white lab coat
  B: '#3e3a50', b: '#2a2632',                   // black turtleneck (a shade off the hair)
  P: '#2a2632', p: '#1a1620',                   // black slacks
  F: '#1a1418', f: '#5e5a72',                   // shoes + shine
  G: '#eef8ff', g: '#a4c6e2', c: '#b07a44',     // test tube glass, cork
  n: '#4a64c8', m: '#d84850',                   // pens
};

// Left half of the head (22 cols -> 44 wide), the face drawn on afterwards.
const BRINE_HEAD = [
  '................hhhhhh', // 0
  '.............hhhhhhHHh',
  '...........hhhhhHHjjhh',
  '..........hhhhHHjjhhhh',
  '.........hhhHHjjhhhHHh',
  '.........hhHjjhhhHHjjh', // 5
  '.........hhhhhhHHjjhhh',
  '.........hhhhhhhhhhhhh',
  '.........hhhhssssssshh', //    widow's peak
  '.........hhhsssssssssh',
  '.........hhssssssssssh', // 10
  '.........hhsssssssssss',
  '........Shssssssssssss', //    ears
  '........sSssssssssssss',
  '........sSssssssssssss',
  '........Stssssssssssss', // 15
  '.........tssssssssssss',
  '..........ssssssssssss',
  '..........ssssssssssss',
  '..........ssssssssssss',
  '...........sssssssssss', // 20
  '............ssssssssss',
  '.............sssssssss',
  '...............sssssss', //    chin
];
// Round lenses (9x7), left and right.
const LENS_L = [
  '..ooooo..',
  '.owLLLLo.',
  'oLLoooLLo',
  'oLLwkkLLo',
  'oLLLLLLlo',
  '.oLLLlLo.',
  '..ooooo..',
];
const LENS_R = [
  '..ooooo..',
  '.owLLLLo.',
  'oLLoooLLo',
  'oLLwkkLLo',
  'oLLLLLLlo',
  '.olLlllo.',
  '..ooooo..',
];
// Pencil mustache, smirk, small pointed goatee (centered on cols 21|22).
const BRINE_BEARD = [
  '..hhhhhhhh..',
  '...oooooot..',
  '....hhhh....',
  '....hhhh....',
  '.....hh.....',
];

// Left half of the body (22 cols), no arms. Coat open at the neck over the
// turtleneck, closed below with a center seam, parted at the hem.
const BRINE_BODY = [
  '...............BBBBBBB', // 0  turtleneck
  '...............bBBBBBB',
  '..........WWWWWVBBBBBB', //    shoulders
  '.......WWWWWWWWWVBBBBB',
  '......WWWWWWWWWWWVBBBB',
  '......WWWWWWWWWWWWVBBB', // 5
  '......WWWWWWWWWWWWWVBB',
  '......WWWWWWWWWWWWWWVB',
  '......WWWWWWWWWWWWWWWv',
  '......WWWWWWWWWWWWWWWv',
  '......WWWWWWWWWWWWWWWv', // 10
  '......WWWWWWWWWWWWWWWv',
  '......WWWWWWWWWWWWWWWv',
  '......WWWWWWWWWWWWWWWv',
  '......WWWWWWWWWWWWWWWv',
  '......WWWWWWWWWWWWWWWv', // 15
  '......WWWWWWWWWWWWWWWv',
  '......WVVVVVWWWWWWWWWv', //    hip pockets
  '......WWWWWVWWWWWWWWWv',
  '......WWWWWVWWWWWWWWWv',
  '......WWWWWWWWWWWWWWWv', // 20
  '.....WWWWWWWWWWWWWWWWv',
  '.....WWWWWWWWWWWWWWWvP', //    coat parts at the hem
  '.....WWWWWWWWWWWWWWVvP',
  '.....VVVVVVVVVVVVVVVvP',
  '...........PPPPPPPPPPP', // 25
  '...........PPPPPPPPPpP',
  '...........PPPPPPPP..p',
  '...........PPPPPPPP...',
  '...........PPPPPPPP...',
  '...........PPPPPPPP...', // 30
  '..........FfFFFFFFF...',
  '.........FFFFFFFFFF...',
];
// Viewer-left arm: hangs at his side, hand loose.
const BRINE_ARM_L = [
  '...WWWW.',
  '..WWWWWo',
  '..WWWWWo',
  '.WWWWWVo',
  '.WWWWWVo',
  '.WWWWWVo',
  '.WWWWWVo',
  '.WWWWWVo',
  '.WWWWWVo',
  '.WWWWWVo',
  '.WWWWWVo',
  '.WWWWWVo',
  '.WWWWWVo',
  '.WWWWWVo',
  '.WWWWWVo',
  '.VVVVVvo',
  '.sssSSt.',
  '.sssSSt.',
  '..sSSt..',
];
// Viewer-right arm: raised, holding a test tube of K-7 up to the light.
const BRINE_ARM_R = [
  '.....cc...',
  '....GccG..',
  '....GGgG..',
  '....GwgG..',
  '....GGgG..',
  '....qOOQ..',
  '....OOOQ..',
  '....OOQQ..',
  '...sOOQQs.',
  '...ssssSS.',
  '...sssSSt.',
  '...VVVVVv.',
  '...WWWWVv.',
  '...WWWWVv.',
  '...WWWWVv.',
  '...WWWWVv.',
  'o.WWWWWVv.',
  'oWWWWWVVv.',
  'WWWWWWVv..',
  'WWWWWVVv..',
  'WWWWVVv...',
  'WWWVVv....',
];
const BRINE_BADGE = [   // Korvac ID badge on a red clip
  '.r..',
  'RRRr',
  'RYYr',
  'RRRr',
  'RYRr',
  'rrrr',
];
const BRINE_PENS = [    // chest pocket with pens
  'n.m.',
  'n.m.',
  'VVVV',
  'WWWV',
  'WWWV',
];

const BRINE_BATTLE = (() => {
  let head = mirror(BRINE_HEAD, { S: 't' });
  head = rim(head, { s: 'S', S: 't', h: 'H' }, 1, 'left');
  head = layers(head, [
    [LENS_L, 12, 11],
    [LENS_R, 23, 11],
    [['oo'], 21, 13],                      // bridge
    [['ooo'], 9, 13], [['ooo'], 32, 13],   // temple arms to the ears
    [['.hhhh.', 'h....h'], 13, 9],         // brows: left one level
    [['hhhh..', '....hh'], 25, 8],         //   right one arched (skeptical)
    [['St', 'St'], 21, 18],                // nose
    [BRINE_BEARD, 16, 19],
  ]);
  let body = mirror(BRINE_BODY, { B: 'b', P: 'p', f: 'F' });
  body = rim(body, { W: 'V', V: 'v', P: 'p', B: 'b' }, 2);
  body = layers(body, [
    [['vv'], 21, 8],                       // seam closes below the V
    [BRINE_PENS, 11, 6],
    [BRINE_BADGE, 27, 5],
    [BRINE_ARM_L, 0, 2],
  ]);
  const full = pad([...pad(head, 44), ...pad(body, 44)], 44);
  // the raised arm crosses the head/body line; stamp it last so it reads in front
  return stamp(full, BRINE_ARM_R, 34, 6);
})();

// Overworld (facing right): for the workbench / a visible-foe fallback;
// the office scene itself uses the human NPC look 'brine'.
const BRINE_OW_A = pad([
  '....hhhhhh....',
  '...hhHjjhhh...',
  '..hhhhhhHjhh..',
  '..hhhsssssoooo',
  '..hhsssssoLwLo',
  '..hSssssssoooo',
  '...ssssssssSs.',
  '...sssshhhhs..',
  '....sssoooo...',
  '.....sshhs....',
  '....WWBBBW....',
  '...WWWWBBWW...',
  '...WWWWBRWWcc.',
  '..WWWWWWWWWGG.',
  '..WWWWWWWWWOG.',
  '..WWsWWWWWsOQ.',
  '..WWsWWWWWWV..',
  '...WWWWWWWV...',
  '...VVVVVVVV...',
  '....PPPpPP....',
  '....PPPpPP....',
  '....FFFfFF....',
], 14);
const BRINE_OW_B = pad(patch(BRINE_OW_A, {
  19: '....PP.pPP....',
  20: '...PP...PP....',
  21: '..FFF...FFF...',
}), 14);

// ============================================================ LAB TECH
// Korvac lab tech: hairnet, big safety goggles, pale-blue scrubs under a
// short white smock, clipboard of things you're not allowed to read.
const TECH_C = {
  ...SKIN, ...KORVAC,
  N: '#eef2fa', n: '#b8c0d8',                   // hairnet + mesh dots
  h: '#7c4a26',                                 // hair peeking out
  E: '#3aa090', e: '#24685e', g: '#d8f4ec',     // goggles (teal frame, clear lens)
  W: '#f4f4f8', V: '#cfcfdc', v: '#9e9cb4',     // smock
  U: '#9ad0f4', u: '#5aa4e8',                   // scrubs
  P: '#7a98c8', p: '#5a74a8',                   // scrub pants
  F: '#e4e2ee', f: '#a8a6bc',                   // white clogs
  K: '#b07a44', C: '#8a5a32',                   // clipboard, clip
  J: '#fffdf4', x: '#8a88a6', m: '#d84850',     // paper, lines, red ink
};
// Left halves (15 cols -> 30 wide).
const TECH_HEAD = mirror([
  '.........NNNNNN', // 0  hairnet
  '......NNNNnNNNN',
  '.....NNnNNNNNnN',
  '....NNNNNNnNNNN',
  '....NnNNNNNNNNN',
  '....hNNNNnNNNNN', // 5
  '....hhsssssssss',
  '...eeeeeeeeeeee', //    goggles
  '..SeEgwggggggEE',
  '..seEggkkggggEE',
  '..SeEggggggggEE', // 10
  '...eEEEEEEEEEEE',
  '....sssssssssss',
  '....sssssssssss',
  '.....ssssssssss',
  '.....ssssssoooo', // 15 flat, unimpressed mouth
  '......sssssssss',
  '........sssssss',
], { S: 't' });
const TECH_BODY = mirror([
  '..........sssss', // 0
  '.......WWWWWUUU',
  '.....WWWWWWWUUU',
  '....WWWWWWWWWUU',
  '....WWWWWWWWWWU',
  '....WWWWWWWWWWV', // 5
  '....WWWWWWWWWWV',
  '....WWWWWWWWWWV',
  '....WWWWWWWWWWV',
  '....WWWWWWWWWWV',
  '....WWWWWWWWWWV', // 10
  '....WWWWWWWWWWV',
  '....VVVVVVVVVVV',
  '......PPPPPPPPP',
  '......PPPPPPPP.',
  '......PPPPPPPP.', // 15
  '......PPPPPPPP.',
  '......PPPPPPPP.',
  '.....FFFFFFFF..',
  '.....FFFFFFFF..',
], { P: 'p', F: 'f', U: 'u' });
const TECH_CLIP = [     // clipboard held across the chest
  '...xCCx...',
  'KKKKCCKKKK',
  'KJJJJJJJJK',
  'KJxxxxxJJK',
  'KJJJJJJJJK',
  'KJxxxxJmJK',
  'KJJJJJJmJK',
  'KJxxxxxJJK',
  'KJJJJJJJJK',
  'KJxxxJJJJK',
  'KKKKKKKKKK',
];
const TECH_BATTLE = (() => {
  const head = rim(TECH_HEAD, { s: 'S', S: 't', N: 'n' }, 1);
  let body = rim(TECH_BODY, { W: 'V', V: 'v', P: 'p', F: 'f' }, 2);
  body = layers(body, [
    [['ss', 'sS', 'sS', 'SS'], 3, 9], [['ss', 'sS', 'sS', 'SS'], 25, 9],   // hands at the hem
    [['.r.', 'RRR', 'RYR', 'RRR'], 18, 3],                                 // Korvac badge
    [TECH_CLIP, 5, 3],
    [['ss', 'sS'], 13, 6],                                                 // thumb over the board
  ]);
  return pad([...pad(head, 30), ...pad(body, 30)], 30);
})();
const TECH_OW_A = pad([
  '...NNnNN......',
  '..NnNNNnN.....',
  '..NNNNNNNN....',
  '..hssEEEEE....',
  '..sssEgkgE....',
  '..Ssssssss....',
  '...sssooss....',
  '....ssss......',
  '...WWUUWW.....',
  '..WWWUUWKKK...',
  '..WWWWWsJJJ...',
  '..WWWWWWJxJ...',
  '..WWWWWWJJJ...',
  '..WWWWWW......',
  '..sWWWWW......',
  '...VVVVV......',
  '...PPPpP......',
  '...PPPpP......',
  '...PPPpP......',
  '...FFFfF......',
], 14);
const TECH_OW_B = pad(patch(TECH_OW_A, {
  17: '...PP.pP......',
  18: '..PP...PP.....',
  19: '..FF...FF.....',
}), 14);

// ============================================================ TASTE TESTER
// A dosed volunteer: folded paper hat with a Korvac K, wide glassy eyes, a
// big agreeable grin, a VOLUNTEER sticker and a sample cup of orange chips.
const TASTER_C = {
  ...SKIN, ...KORVAC, ...K7,
  A: '#fffdf4', a: '#d8d4e4',                   // paper hat
  h: '#d29c5c', H: '#a8703c',                   // sandy hair
  T: '#8ac46a', X: '#5e9a4a',                   // ordinary green sweater
  D: '#5e5a72', d: '#3e3a50',                   // jeans
  E: '#6c6888', e: '#4e4460',                   // sneakers
  C: '#fffdf4', c: '#d8d4e4',                   // paper cup
  Z: '#f6c838',                                 // VOLUNTEER sticker
  g: '#f8b860',                                 // orange dust on the fingers
};
// Left halves (15 cols -> 30 wide).
const TASTER_HEAD = mirror([
  '..............A', // 0  paper hat
  '.............AA',
  '............AAA',
  '...........AAAA',
  '..........AAAAA',
  '.........AAAAAA', // 5
  '........AAAAAAA',
  '.......aaaaaaaa',
  '......hhhhhhhhh',
  '.....hhhhhhhhhh',
  '.....hhssssssss', // 10
  '....Shsssssssss',
  '....ssssswwwsss', //    wide, glassy eyes
  '....Sssswwkwsss',
  '....ssssswwwsss',
  '....sssssssssss', // 15
  '.....Rsosssssss', //    grin, corners up
  '.....sssooooooo',
  '......sssowwwww',
  '.......sssooooo',
  '.........ssssss', // 20
], { S: 't' });
const TASTER_BODY = mirror([
  '.........ssssss', // 0
  '......TTTTTTTTT',
  '....TTTTTTTTTTT',
  '...TTTTTTTTTTTT',
  '...TTTTTTTTTTTT',
  '...TTTTTTTTTTTT', // 5
  '...TTTTTTTTTTTT',
  '...TTTTTTTTTTTT',
  '...TTTTTTTTTTTT',
  '...TTTTTTTTTTTT',
  '....XXXXXXXXXXX', // 10
  '.....DDDDDDDDDD',
  '.....DDDDDDDDD.',
  '.....DDDDDDDDD.',
  '.....DDDDDDDDD.',
  '.....DDDDDDDDD.', // 15
  '.....DDDDDDDDD.',
  '....EEEEEEEEE..',
  '....eeeeeeeee..',
], { D: 'd', E: 'e' });
const TASTER_BATTLE = (() => {
  let head = rim(TASTER_HEAD, { s: 'S', S: 't', A: 'a', h: 'H' }, 1);
  head = stamp(head, K_RED, 14, 3);                      // K on the hat
  let body = rim(TASTER_BODY, { T: 'X', D: 'd', E: 'e' }, 2);
  body = layers(body, [
    [['ZZZZ', 'ZRRZ', 'ZZZZ'], 6, 3],                    // VOLUNTEER sticker
    [[                                                  // sample cup held up, fingers dusted orange
      '.qOQO..',
      'OOQOOQ.',
      'CCCCCc.',
      'CRRRCc.',
      '.CCCc..',
      '.CCCc..',
      'gsgSS..',
      'sssSt..',
    ], 19, 0],
    [['ss', 'sS', 'SS'], 3, 9],                          // other hand at the side
  ]);
  return pad([...pad(head, 30), ...pad(body, 30)], 30);
})();
const TASTER_OW_A = pad([
  '......A.......',
  '.....AAA......',
  '....AARAA.....',
  '...aaaaaaa....',
  '...hhhhhhh....',
  '...hsssssss...',
  '...hssswks....',
  '...Sssssss....',
  '....ssowwo....',
  '.....ssss.....',
  '....TTTTTOQ...',
  '...TTZTTsCC...',
  '...TTTTTT.....',
  '...TTTTTT.....',
  '...TTTTTT.....',
  '...sXXXXX.....',
  '....DDDdD.....',
  '....DDDdD.....',
  '....DDDdD.....',
  '....EEEeE.....',
], 14);
const TASTER_OW_B = pad(patch(TASTER_OW_A, {
  17: '....DD.dD.....',
  18: '...DD...DD....',
  19: '...EE...EE....',
}), 14);

export const VILLAIN_BRINE = {
  dr_brine: { colors: BRINE_C, ow: [BRINE_OW_A, lift(BRINE_OW_B, 3)], battle: BRINE_BATTLE },
  lab_tech: { colors: TECH_C, ow: [TECH_OW_A, lift(TECH_OW_B, 3)], battle: TECH_BATTLE },
  taste_tester: { colors: TASTER_C, ow: [TASTER_OW_A, lift(TASTER_OW_B, 3)], battle: TASTER_BATTLE },
};

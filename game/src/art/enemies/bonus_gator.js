// bonus_gator enemies (see enemies.js for the def format, kit.js for helpers).
import { mirror, patch, stamp, lift, hflip, recolor, shift, rim } from './kit.js';

// The Sewer Alligator: a nine-foot earthworm in a homemade cardboard-and-felt
// alligator costume (googly eyes, glued paper teeth, taped-on paper scales),
// lurking in a sewer puddle. Worm pinks match the Earthworm Elder.
const GATOR_C = {
  P: '#ffc4d6', Q: '#f08cb0', R: '#c85a8a', Z: '#923c6e',   // worm pinks
  S: '#f6a69a', s: '#d07070',                               // worm saddle band
  G: '#a8e27a', H: '#72c65c', J: '#46a04c',                 // green felt costume
  C: '#d8a868', D: '#a87a48',                               // cardboard edge
  W: '#fffdf4', V: '#dcd6e8',                               // paper teeth, googly eyes
  M: '#c83a4a',                                             // red felt mouth
  T: '#efe0b0', t: '#b89a5a',                               // string strap
  X: '#f4ecd0', x: '#cbbd8e',                               // masking tape
  a: '#8ccab8', b: '#5e9e8e', c: '#3e7270', f: '#d6f2e6',
};

export const BONUS_GATOR = {
  sewergator: {
    colors: GATOR_C,
    ow: [
      [
      '...........WWW........',
      '..........WWWWV..Wk...',
      '..........WkkWV..WV...',
      '..........GGGGGGGG..G.',
      'P...G..G..CHHHHHHHGGGG',
      'QPPGHPPGHTDJJJJJJJJJJJ',
      'RQQRQQRQQTCPwkMW#W#W#.',
      '.RQRQQRQQTDGGGGGGGGGG.',
      '.ZRZRRZRRtCJJJJJJJJJ..',
      '..ZZZZZZZZD...........',
      ],
      [
      '...........WWW........',
      '..........WWWWV..kW...',
      '..........WWkkV..WV...',
      '....G..G..GGGGGGGG..G.',
      'P..PGHPGH.CHHHHHHHGGGG',
      'QPPQQRQQRTDJJJJJJJJJJJ',
      'RQRQQRQQRTCPwkMW#W#W#.',
      'RRZRRZRRRTDQQM##W#W##.',
      'RZ.....RRTCGGGGGGGGGG.',
      'ZZ......ZtDJJJJJJJJJ..',
      ],
    ],
    battle: [
      '....................WWWW............................................',
      '...................WWWWWV...........................................',
      '...................WWWWWV...........................................',
      '...................WkkWWV..WW.......................................',
      '...................WkkWVV.WWkV......................................',
      '....................VVVV..WWVV......................................',
      '....GG...............GGGGGGVVGC..............G......................',
      '...GHHG............GGHHHHHHHHHD.............GGH.....G...............',
      '...GoGoGGGGGGGGGGGGHHHHHHHHHJHCD....G.......GHHJ..GGH...............',
      '..GHHHHHHHHHHHHHHHHHHHJHHHHHHHDDT.TGHJ.SSSSQPXxQPGHHJ..G............',
      '.HHHHHHHHHJHHHJHHHJHHHHHHJHHHHCD.t..XxPsSSSRQQQRQQXxP.GHJ...........',
      '.HHHHHHHHHHHHHHHHHHHHHHHHHHHHHDDPTPQQQQsSSSRQQQRQQQRQPPXx........PQ.',
      '.JJJJJJJJJJJJJJJJJJJJJJJJJJJJJCDQTQRQQQsSSSRQQQRQQQRQQQRPP......PQR.',
      '.....#WV##WV##WV###PPPPQQQQQQJDDQTQRQQQsSSSRQQQRQQQRQQQRQQ.Xx..PQRZ.',
      '......W..MWMMMW####PQooQQooQQJCDQTQRQQQsSSSRQQQRQQQRQQQRQQPPPPPQRZ..',
      '..............MMM##PQwkQQwkQRJDDQTQRQQQsSSSRQQQRQQQRQQQRQQQQRQQRZ...',
      '........W...W...W##PQkkQQkkQRJCDQTQRQQQsSSSRQQQRQQQRQQQRQQQQRQRZ....',
      '........WV..WV..WVMQQQQoQQQRRJDDQTQRQQQsSSSRQQQRQQQRQQQRQQRRZRRZ....',
      '.....GGGGGGGGGGGGGGGGGGGGGGGGGGDQTQRQQQsSSSRQQQRQQQRQQQRQQRRZRZ.....',
      '.....HHHHHHHHHHHHHHHHHHHHHHHHHHDRTRZRRRssssZRRRZRRRZRRRZRRZZZZ......',
      '...aa.JJJJJJJJJJJJJJJJJJJJJJJJJDRtRZRRRssssZRRRZRRRZRRRZRR.....aaa..',
      '.bffbccccccccccccccccccccccccccZZtZZZZZssssZZZZZZZZZZZZZZZ..bffbbfb.',
      'bfbbbbbbbbffbbbbbbbbbbbbbbbbccccffcccccccccccfffcccccccccccccccbbbbb',
      'bbbbbbbbbbbbbbbbbbbbbbffbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbb',
      '..cccccccbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbffbbbbbccccccc..',
      '......ccfcccccccccccccccccccccccccccccffcccccccccccccccccccccc......',
      '............cccccccccccccccccccccccccccccccccccccccccccc............',
      '......................cccccccccccccccccccccccc......................',
    ],
  },
};

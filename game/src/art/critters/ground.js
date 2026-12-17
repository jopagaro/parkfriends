// Ambient critter defs (see ../critters.js for the format). Frames face RIGHT.
// Ground animals: rodents, pets, woodland folk, snail + worm.
// Flat fills, 2-3 tones per material (light from upper-left), 'o' ink only
// where parts meet, 'k' eye, auto ink outline added by the loader.
// Legs are 2px blocks with >=2px gaps so the outline doesn't fuse them.

const GRAY = { A: '#c4c0d8', B: '#9690b0', C: '#6a6484', W: '#f8f2e4', P: '#f4a0b0' };

// ---------------------------------------------------------------- tortoise
// Uncle Morris: an old upright tortoise (Shelly's family), flat cap, droopy
// eyes, hugging a paper grocery bag (celery + baguette) from a 1958 errand.
const TORT_C = {
  G: '#a8c878', g: '#78985a', L: '#c8e0a0',            // old sage skin
  S: '#a87a4a', H: '#d4a868', s: '#6e4a2e',            // weathered shell
  y: '#b8a46c',                                        // plastron edge
  c: '#7a6e90', C: '#4e4464',                          // tweed flat cap
  B: '#e8c088', b: '#b48a52', n: '#c89c5c',            // paper bag
  V: '#c8f0a0', v: '#3e9a3e', T: '#f0b860', t: '#c08840', // celery, baguette
};
const TORT_HEAD = [
  '.......cccccc.....',
  '......cccccccCC...',
  '......CCCCCCCCcc..',
  '......LGGGGGGGG...',
  '.....LGGGGGGggG...',
  '.....GGGGGGGwkGG..',
  '.....GGGGGGGGGGG..',
  '.....gGGGGGGGooG..',
  '......gGGGGGGGg...',
];
const TORT_BODY = [
  'HSSHHSSSSHGonnnnnn',
  'HSSSSHSSSHGoBBBBBb',
  'HSSHSSSSSHGGGGGGBb',
  'HSSSHSSSHSyoBBBBBb',
  '.SSSSHSSSsyoBBBBBb',
  '..ssssssssyobbbbbb',
];
const TORT_A = [...TORT_HEAD,
  '...HHHH.gGGGg...T.',
  '.HHSSSSHgGGg.v.TT.',
  'HHSSHSSSHgGG.vVTt.',
  ...TORT_BODY, '...GGG..GGG.......', '...ggg..ggg.......'];
const TORT_B = [...TORT_HEAD,
  '...HHHH.gGGGg...T.',
  '.HHSSSSHgGGgv..TT.',
  'HHSSHSSSHgGG.vVTt.',
  ...TORT_BODY, '..GGG...GGG.......', '..ggg...gggg......'];

// ---------------------------------------------------------------- meatloaf
// Meatloaf: a basset hound. Long body, stubby legs, long droopy ear, tan/white
// with a black saddle, small green bandana. meatloaf_sleep: flat out, zzz.
const BASSET_C = {
  T: '#c8884a', t: '#9a6230', W: '#fff4e4', D: '#4a3434', R: '#7a4424',
  G: '#4ab050', g: '#2e8038',
};
// long and LOW (the size of a canoe): head carried low, ears to the ground, stubby legs, tail trailing back
const BASSET_A = [
  '...................TTTT....',
  'W.....DDDDDDDDD...TTTTTTT..',
  '.TT.DDDDDDDDDDDDDtTTTTTTTT.',
  '..TTDDDDDDDDDDDDDRRRTtkTTWW',
  '..TTTDDDDDDDDDDDTRRRRTTWWW#',
  '..TTTTTTTTTTTTTTGRRRRTWWWW.',
  '..tTTTTTTTTTTTTtgRRRRWWWW..',
  '...WWWWWWWWWWWWWWRRRR.WW...',
  '...TTT.......TTTWRRR.......',
  '...WWW.......WWW..R........',
];
const BASSET_B = [
  '...................TTTT....',
  '......DDDDDDDDD...TTTTTTT..',
  'WTT.DDDDDDDDDDDDDtTTTTTTTT.',
  '..TTDDDDDDDDDDDDDRRRTtkTTWW',
  '..TTTDDDDDDDDDDDTRRRRTTWWW#',
  '..TTTTTTTTTTTTTTGRRRRTWWWW.',
  '..tTTTTTTTTTTTTtgRRRRWWWW..',
  '...WWWWWWWWWWWWWWRRRR.WW...',
  '....TTT.....TTT.WRRR.......',
  '....WWW.....WWW...R........',
];
const BASSET_SLEEP_BODY = [
  '.....DDDDDDDDDD............',
  '...TDDDDDDDDDDDDDTTTTTT....',
  '..TTTDDDDDDDDDDDtTTooTTTW..',
  'WTTTTTTTTTTTTTTRRRTTTTTWW#.',
  '.tTTTTTTTTTTTTRRRRRgTTWWW..',
  '..WWWWWWWWWWWWRRRRRRRWWWW..',
];
const ZZZ = ['...................wwww', '.....................w.', '....................w..', '...................wwww'];
const BASSET_SLEEP_A = [...ZZZ, ...BASSET_SLEEP_BODY];
const BASSET_SLEEP_B = [...ZZZ.map(r => '.' + r.slice(0, -1)), '.......................', ...BASSET_SLEEP_BODY];

export const GROUND = {
  // ------------------------------------------------------------ squirrel (holding an acorn)
  squirrel: {
    colors: { ...GRAY, N: '#c08048', n: '#7a4a2a' },
    ow: [[
      '.BBB..........',
      'BBBBB....A....',
      'BBBBBB..AAAA..',
      '.CBBBB.AAAAkA.',
      '..CBBB.AAAAAAP',
      '...BBB..AWWA..',
      '..BBBB.AAWWnn.',
      '.BBBBC.AAWWNN.',
      '.BBBC.AAAAWW..',
      '..BBCAAAAAWA..',
      '....BAAAAAAB..',
      '.....CC..CC...',
    ], [
      '..BBB.........',
      '.BBBBB...A....',
      'BBBBBB..AAAA..',
      '.CBBBB.AAAAkA.',
      '..CBBB.AAAAAAP',
      '...BBB..AWWA..',
      '..BBBB.AAWWnn.',
      '.BBBBC.AAWWNN.',
      '.BBBC.AAAAWW..',
      '..BBCAAAAAWA..',
      '....BAAAAAAB..',
      '.....CC..CC...',
    ]],
  },

  // ------------------------------------------------------------ chipmunk (striped, thin tail)
  chipmunk: {
    colors: { A: '#e0a464', B: '#b07040', C: '#5e3a22', W: '#f8e8c8', P: '#f4a0b0' },
    ow: [[
      '.BB..........',
      'BAAB.........',
      'BAB......BA..',
      '.BB.....AAAA.',
      '..B....AACkAP',
      '..BCCCCAWWWA.',
      '..AWWWWWAWW..',
      '..BCCCCCAWW..',
      '...BBBBBBB...',
      '...CC...CC...',
    ], [
      '..BB.........',
      '.BAAB........',
      '.BAB.....BA..',
      '.BB.....AAAA.',
      '..B....AACkAP',
      '..BCCCCAWWWA.',
      '..AWWWWWAWW..',
      '..BCCCCCAWW..',
      '...BBBBBBB...',
      '....CC.CC....',
    ]],
  },

  // ------------------------------------------------------------ rabbit (cottontail)
  rabbit: {
    colors: { A: '#d4b494', B: '#aa8a68', C: '#7a5c42', W: '#fffdf4', P: '#f4a0b0' },
    ow: [[
      '.......BA...',
      '.......BAP..',
      '.......BAP..',
      '......AAAAA.',
      '......AAAkAA',
      '..AAA.AAAAAP',
      '.AAAAAAAAAW.',
      'WAAAAAAAAAB.',
      'WWAAAAAAABB.',
      '.BBAAAAABBB.',
      '..CCC..CCC..',
    ], [
      '......BA....',
      '.......BAP..',
      '.......BAP..',
      '......AAAAA.',
      '......AAAkAA',
      '..AAA.AAAAAA',
      '.AAAAAAAAAW.',
      'WAAAAAAAAAB.',
      'WWAAAAAAABB.',
      '.BBAAAAABBB.',
      '..CCC..CCC..',
    ]],
  },

  // ------------------------------------------------------------ mouse
  mouse: {
    colors: { ...GRAY },
    ow: [[
      '.........BBB....',
      '....AAAA.BPPB...',
      '...AAAAAAABBAA..',
      '..AAAAAAAAAAkAA.',
      '..AAAAAAAAAAAAAP',
      '..BAAAAWWWWAAB..',
      '.PPBBBBBBBBBB...',
      'P....C.....C....',
    ], [
      '.........BBB....',
      '....AAAA.BPPB...',
      '...AAAAAAABBAA..',
      '..AAAAAAAAAAkAA.',
      '..AAAAAAAAAAAAAP',
      '..BAAAAWWWWAAB..',
      '.PPBBBBBBBBBB...',
      '..P.C.......C...',
    ]],
  },

  // ------------------------------------------------------------ possum
  possum: {
    colors: { A: '#d8d4e2', B: '#a8a2ba', C: '#5e5872', W: '#fffdf4', P: '#f4a0b0' },
    ow: [[
      '..........C...',
      '.......AAAWW..',
      '.....AAAAWkWW.',
      '..AAAAAAAWWWWP',
      '.AAAAAAAAAW...',
      'PBAAAAAAAAB...',
      'P.BBBBBBBB....',
      'P..CC...CC....',
      '.PPPP...PP....',
    ], [
      '..........C...',
      '.......AAAWW..',
      '.....AAAAWkWW.',
      '..AAAAAAAWWWWP',
      '.AAAAAAAAAW...',
      'PBAAAAAAAAB...',
      'P.BBBBBBBB....',
      'P...CC.CC.....',
      '.PP.PP.PP.....',
    ]],
  },

  // ------------------------------------------------------------ fox
  fox: {
    colors: { A: '#f08a3a', B: '#c8622a', C: '#7a3424', W: '#fffdf4', K: '#3a2a3a' },
    ow: [[
      '..........C..C..',
      '..........AA.AA.',
      '.........AAAAAA.',
      '.........AAAkAA.',
      '.........AWWWWWK',
      '..........WWW...',
      '.BBB..AAAAWWA...',
      'BAAAAAAAAAWWA...',
      'AAAAAAAAAAAAB...',
      'WWA.BAAAAAAB....',
      'W...BBBBBBBB....',
      '....CC...CC.....',
      '....CC...CC.....',
    ], [
      '..........C..C..',
      '..........AA.AA.',
      '.........AAAAAA.',
      '.........AAAkAA.',
      '.........AWWWWWK',
      '..........WWW...',
      '..BB..AAAAWWA...',
      '.BAAAAAAAAWWA...',
      'BAAAAAAAAAAAB...',
      'WWA.BAAAAAAB....',
      '.W..BBBBBBBB....',
      '.....CC.CC......',
      '.....CC.CC......',
    ]],
  },

  // ------------------------------------------------------------ deer (doe)
  deer: {
    colors: { A: '#c88a52', B: '#a06a3a', C: '#6e4428', W: '#fbeec8', K: '#3a2a3a' },
    ow: [[
      '........BB....',
      '.........BAA..',
      '........AAAkA.',
      '........AAAAAK',
      '........AAWW..',
      '........AAW...',
      '.W.....AAAW...',
      'WWAAAAAAAAA...',
      '.AAAAAAAAAA...',
      '.AAAAAAAAAB...',
      '.BBWWWWWWBB...',
      '.BB.....BB....',
      '.BB.....BB....',
      '.CC.....CC....',
      '.KK.....KK....',
    ], [
      '.......BB.....',
      '........BBAA..',
      '........AAAkA.',
      '........AAAAAK',
      '........AAWW..',
      '........AAW...',
      'W......AAAW...',
      'WWAAAAAAAAA...',
      '.AAAAAAAAAA...',
      '.AAAAAAAAAB...',
      '.BBWWWWWWBB...',
      '..BB...BB.....',
      '..BB...BB.....',
      '..CC...CC.....',
      '..KK...KK.....',
    ]],
  },

  // ------------------------------------------------------------ beaver
  beaver: {
    colors: { A: '#c08a52', B: '#8e5c34', C: '#5c381e', T: '#6a5a70', t: '#4a3e54', W: '#ecd0a8', Y: '#f0a040', K: '#3a2a3a' },
    ow: [[
      '.....BBBBB.......',
      '...BBBBBBBBB.CC..',
      '..BBBBBBBBBBAAAA.',
      '.BBBBBBBBBBAAAkAA',
      '.BBBBBBBBBBAAAAAK',
      'BBBBBBBBBBBCAWWW.',
      'BBBBBBBBBBBBC.YY.',
      'CBBBBBBBBBBC.CC..',
      '.CBBBBBBBBC......',
      'TTTTTCC..CC......',
      '.tttt............',
    ], [
      '.....BBBBB.......',
      '...BBBBBBBBB.CC..',
      '..BBBBBBBBBBAAAA.',
      '.BBBBBBBBBBAAAkAA',
      '.BBBBBBBBBBAAAAAK',
      'BBBBBBBBBBBCAWWW.',
      'BBBBBBBBBBBBC.YY.',
      'CBBBBBBBBBBC..CC.',
      '.CBBBBBBBBC......',
      'TTTTTCC.CC.......',
      'tttt.............',
    ]],
  },

  // ------------------------------------------------------------ dog_small (dachshund)
  dog_small: {
    colors: { A: '#c0743e', B: '#8e4e2a', C: '#5e3020', K: '#2b1d3a', R: '#d84850', Y: '#f2d24a' },
    ow: [[
      '..........AAA..',
      '.........AAAkA.',
      '.........BAAAAK',
      'B........BAAA..',
      '.AAAAAAAARRYA..',
      '.AAAAAAAAAAB...',
      '..BBBBBBBBB....',
      '..CC.....CC....',
    ], [
      '..........AAA..',
      '.........AAAkA.',
      'B........BAAAAK',
      '.B.......BAAA..',
      '.AAAAAAAARRYA..',
      '.AAAAAAAAAAB...',
      '..BBBBBBBBB....',
      '...CC...CC.....',
    ]],
  },

  // ------------------------------------------------------------ dog_big (golden retriever)
  dog_big: {
    colors: { A: '#f0c070', B: '#d09a4a', C: '#a06e30', K: '#2b1d3a', R: '#4a64c8', P: '#f07a8a' },
    ow: [[
      '..........AAA...',
      '.........AAAAA..',
      '.........BAAkAA.',
      '.........BBAAAAK',
      '.........BAAAAP.',
      '.B......RRRAA...',
      'BA.AAAAAAAAAA...',
      'A.AAAAAAAAAAA...',
      '..AAAAAAAAAAB...',
      '..BBAAAAAABB....',
      '..BB.....BB.....',
      '..BB.....BB.....',
      '..CC.....CC.....',
    ], [
      '..........AAA...',
      '.........AAAAA..',
      '.........BAAkAA.',
      '.........BBAAAAK',
      '.........BAAAAP.',
      'B.......RRRAA...',
      'BA.AAAAAAAAAA...',
      '..AAAAAAAAAAA...',
      '..AAAAAAAAAAB...',
      '..BBAAAAAABB....',
      '...BB...BB......',
      '...BB...BB......',
      '...CC...CC......',
    ]],
  },

  // ------------------------------------------------------------ poodle (pink, pom-poms)
  poodle: {
    colors: { A: '#fcd0de', B: '#e8a0b8', C: '#d088a2', K: '#2b1d3a' },
    ow: [[
      '........AAA..',
      '.......AAAAA.',
      '.......BAkCCK',
      '.AA...BBAA...',
      'AAB...BBAAA..',
      '.C...AAAAAAA.',
      '..CCCAAAAAAA.',
      '..BCCCCAAAAB.',
      '...CC....CC..',
      '...CC....CC..',
      '..AAB...AAB..',
    ], [
      '........AAA..',
      '.......AAAAA.',
      '.......BAkCCK',
      'AA....BBAA...',
      'AB....BBAAA..',
      '.C...AAAAAAA.',
      '..CCCAAAAAAA.',
      '..BCCCCAAAAB.',
      '....CC..CC...',
      '....CC..CC...',
      '...AAB.AAB...',
    ]],
  },

  // ------------------------------------------------------------ cat (gray tuxedo)
  cat: {
    colors: { A: '#7a768e', B: '#58546c', C: '#3c384e', W: '#fffdf4', P: '#f4a0b0' },
    ow: [[
      '.B......A..A.',
      'B.......AAAA.',
      'B......AAAkAP',
      'B......AAWWW.',
      'BA.....AWWW..',
      '.BAAAAAAAWW..',
      '.BAAAAAAAWW..',
      '..BBBBBBBB...',
      '..BB....BB...',
      '..WW....WW...',
    ], [
      'B.......A..A.',
      'B.......AAAA.',
      'B......AAAkAP',
      'B......AAWWW.',
      'BA.....AWWW..',
      '.BAAAAAAAWW..',
      '.BAAAAAAAWW..',
      '..BBBBBBBB...',
      '...BB..BB....',
      '...WW..WW....',
    ]],
  },

  // ------------------------------------------------------------ cat_orange (ginger tabby)
  cat_orange: {
    colors: { A: '#f4a24e', B: '#d4782e', C: '#a4521e', W: '#fff4e0', P: '#f4a0b0' },
    ow: [[
      '.C......A..A.',
      'A.......ACAA.',
      'C......AAAkAP',
      'A......AAWWW.',
      'AA.....AWWW..',
      '.BACAACAAWW..',
      '.BAAAAAAAWW..',
      '..BBBBBBBB...',
      '..BB....BB...',
      '..AA....AA...',
    ], [
      'C.......A..A.',
      'A.......ACAA.',
      'C......AAAkAP',
      'A......AAWWW.',
      'AA.....AWWW..',
      '.BACAACAAWW..',
      '.BAAAAAAAWW..',
      '..BBBBBBBB...',
      '...BB..BB....',
      '...AA..AA....',
    ]],
  },

  // ------------------------------------------------------------ snail
  snail: {
    colors: { S: '#f0a858', s: '#c47a38', D: '#8a4a28', A: '#d8ccac', B: '#b0a282' },
    ow: [[
      '.......k.k',
      '..sss..A.A',
      '.sSSSs.A.A',
      'sSDDSs.AAA',
      'sSDsSsAAA.',
      '.sssssAA..',
      'BAAAAAAA..',
    ], [
      '........k.',
      '..sss.k.A.',
      '.sSSSsA.A.',
      'sSDDSsA.AA',
      'sSDsSsAAA.',
      '.sssssAA..',
      'BAAAAAAA..',
    ]],
  },

  // ------------------------------------------------------------ worm (inches along)
  worm: {
    colors: { P: '#f4a0b0', p: '#d07890', R: '#b85878' },
    ow: [[
      '.........PP.',
      '.........PkP',
      'pPPPPRPPPPPP',
    ], [
      '.....PP..PP.',
      '....PRRP.PkP',
      'pPPPP..PPPPP',
    ]],
  },
  tortoise: { colors: TORT_C, ow: [TORT_A, TORT_B] },
  meatloaf: { colors: BASSET_C, ow: [BASSET_A, BASSET_B] },
  meatloaf_sleep: { colors: BASSET_C, ow: [BASSET_SLEEP_A, BASSET_SLEEP_B] },
};

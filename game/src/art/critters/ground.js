// Ambient critter defs (see ../critters.js for the format). Frames face RIGHT.
// Ground animals: rodents, pets, woodland folk, snail + worm.
// Flat fills, 2-3 tones per material (light from upper-left), 'o' ink only
// where parts meet, 'k' eye, auto ink outline added by the loader.
// Legs are 2px blocks with >=2px gaps so the outline doesn't fuse them.

const GRAY = { A: '#c4c0d8', B: '#9690b0', C: '#6a6484', W: '#f8f2e4', P: '#f4a0b0' };

export const GROUND = {
  // ------------------------------------------------------------ squirrel (holding an acorn)
  squirrel: {
    colors: { ...GRAY, N: '#c08048', n: '#7a4a2a' },
    ow: [[
      '..BBB.....A...',
      '.BBBBB...AAAA.',
      'BBBCBBB.AAAAkA',
      'BBC..BC.AAAAAP',
      'BBC......AWWA.',
      'BBC.....AAWW..',
      '.BBC...AAAWWnn',
      '..BBC.AAAAWNN.',
      '...BBCAAAAWWW.',
      '....BBAAAAAWA.',
      '.....BBBBBBBB.',
      '......CC...CC.',
    ], [
      '...BBB....A...',
      '.BBBBBB..AAAA.',
      'BBBCBBB.AAAAkA',
      'BBC..BC.AAAAAP',
      'BBC......AWWA.',
      'BBC.....AAWW..',
      '.BBC...AAAWWnn',
      '..BBC.AAAAWNN.',
      '...BBCAAAAWWW.',
      '....BBAAAAAWA.',
      '.....BBBBBBBB.',
      '......CC...CC.',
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
      '.......BB....',
      '....AAABPB...',
      '...AAAAAAAkA.',
      '..AAAAAAAAAAP',
      'PPBBBBBBBBA..',
      '.....P...P...',
    ], [
      '.......BB....',
      '....AAABPB...',
      '...AAAAAAAkA.',
      '..AAAAAAAAAAP',
      '.PBBBBBBBBA..',
      'P.....P.P....',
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
    colors: { A: '#b07a46', B: '#8e5c34', C: '#5c381e', T: '#6a5a70', t: '#4a3e54', W: '#ecd0a8', Y: '#f0a040', K: '#3a2a3a' },
    ow: [[
      '...........B....',
      '..........AAAA..',
      '....BBBB.AAAkAA.',
      '..BBBBBBBAAAAAAK',
      '.BBBBBBBBAAAWWW.',
      '.BBBBBBBBBAAWYY.',
      'TBBBBBBBBBBB.YY.',
      'TTTTCBBBBBC.....',
      'tTtT.CC..CC.....',
    ], [
      '...........B....',
      '..........AAAA..',
      '....BBBB.AAAkAA.',
      '..BBBBBBBAAAAAAK',
      '.BBBBBBBBAAAWWW.',
      '.BBBBBBBBBAAWYY.',
      'TBBBBBBBBBBB.YY.',
      'TTTTCBBBBBC.....',
      '.tTt.CC.CC......',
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
};

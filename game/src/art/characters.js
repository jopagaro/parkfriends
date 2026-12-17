// Party + human NPC sprites, hand-authored as ASCII (fill colors only).
// The exterior outline is added automatically. Upper eye pixels use 'E' so
// blinking can paint them with skin color.
// Frames per direction: idle, blink, pass (body raised 1px), a, b.
// Walk cycle = a, pass, b, pass.
import { PixelCanvas, flipCanvas, darken } from '../core/gfx.js';
import { P } from './palette.js';

const FEET2 = (l, r) => ({ idle: [l, r], a: [l, r], b: [l, r] });

// ------------------------------------------------------------------ PARTY
const PARTY = {
  shelly: {
    colors: { L: '#9ee07a', G: '#5fb84c', g: '#3c8a3a', E: P.ink, k: P.ink, H: '#e6b066', S: '#bf7c3c', s: '#87522a',
      Y: '#f6e2a0', y: '#d6b46a', R: '#e8484e', r: '#a8283c', o: P.ink, w: '#ffffff' },
    blinkColor: '#5fb84c',
    down: {
      body: [
        '....LLGGGG....',
        '...LLGGGGGGG..',
        '..LLGGGGGGGGG.',
        '..LGGEGGGEGGG.',
        '..GGGkGGGkGGg.',
        '..GGGGGGGGGgg.',
        '...gGGggGGgg..',
        '....gggggggg..',
        '...RRRRRRRRR..',
        '.HSSRRRrRRRSs.',
        'HSGGoYYYYYoGSs',
        'HSGGoYyyyYoGSs',
        'HSgGoYYYYYoGss',
        '.SgGoYyyyYoGs.',
        '.SsooYYYYYoos.',
        '..sssooooosss.',
      ],
      feet: {
        idle: ['...GGG..GGG...', '...ggg..ggg...'],
        a: ['...GGG..GGG...', '........ggg...'],
        b: ['...GGG..GGG...', '...ggg........'],
      },
    },
    up: {
      body: [
        '....LLGGGG....',
        '...LLGGGGGGG..',
        '..LLGGGGGGGGG.',
        '..LGGGGGGGGGG.',
        '..GGGGGGGGGGg.',
        '..GGGGGGGGGgg.',
        '...gGGGGGGgg..',
        '...RRRRRRRRR..',
        '..HHHSSSSSSs..',
        '.HHSSHHSSHSss.',
        'HHSHHSSHHSSsss',
        'HSSHSSSSHSSsss',
        'HSSSSHHSSSSsss',
        '.SSSHSSHSSsss.',
        '.GSsSSssSSssG.',
        '..sssssssssss.',
      ],
      feet: {
        idle: ['...GGG..GGG...', '...ggg..ggg...'],
        a: ['...GGG..GGG...', '........ggg...'],
        b: ['...GGG..GGG...', '...ggg........'],
      },
    },
    side: {
      body: [
        '......LLGGG...',
        '.....LLGGGGG..',
        '....LLGGGGGGG.',
        '....LGGGGGEGG.',
        '....GGGGGGkGGG',
        '....GGGGGGGGGG',
        '.....gGGGGGgg.',
        '......ggggg...',
        '.....RRRRRR...',
        '..HHHSSSSRr...',
        '.HHSSHSSSGG...',
        'HHSSHHSSGGG...',
        'HSSHSSSSGgG...',
        'HSSSSHSsYGg...',
        '.SSSSSsYYY....',
        '..sssssyy.....',
      ],
      feet: {
        idle: ['....GG.GG.....', '....gg.gg.....'],
        a: ['...GG...GG....', '...gg...gg....'],
        b: ['.....GGG......', '.....ggg......'],
      },
    },
  },

  hazel: {
    colors: { A: '#c8c4d8', B: '#9a94b2', C: '#6e6888', W: '#fbf0d8', P: '#f4a0b0', E: P.ink, k: P.ink,
      T: '#b0aac6', t: '#857e9e', N: '#b8743c', n: '#7c4a26', o: P.ink, w: '#ffffff' },
    blinkColor: '#c8c4d8',
    down: {
      body: [
        '..C......C.TT.',
        '..CB....BCTTTT',
        '..BPBBBBPBTTtT',
        '..BAAAAAABTtTT',
        '.BAAEAAEAABtTT',
        '.BAAkAAkAABTTt',
        '.BAAAPPAAABTtT',
        '..BWAAAAWB.TTt',
        '...BWWWWBNTTt.',
        '..BBWWWWNBTtT.',
        '..BAWWWNWABTT.',
        '..ABWWNWWBAt..',
        '...BWNnWWB....',
        '...BBBBBBB....',
      ],
      feet: {
        idle: ['...BB..BB.....', '...CC..CC.....'],
        a: ['...BB..BB.....', '.......CC.....'],
        b: ['...BB..BB.....', '...CC.........'],
      },
    },
    up: {
      body: [
        '..C......C....',
        '..CB....BC....',
        '..BBBBBBBB....',
        '..BAAAAAAB....',
        '.BAAAAAAAAB...',
        '.BAAAAAAAAB...',
        '..BAAAAAAB....',
        '.TTTBBBBBTTT..',
        'TTTTTTTTTTTTT.',
        'TtTTTTtTTTTtT.',
        'TTtTTtTTTtTTT.',
        '.TTTtTTTtTTT..',
        '..TTTTTTTTT...',
        '...BTTTTTB....',
      ],
      feet: {
        idle: ['...BB..BB.....', '...CC..CC.....'],
        a: ['...BB..BB.....', '.......CC.....'],
        b: ['...BB..BB.....', '...CC.........'],
      },
    },
    side: {
      body: [
        '......C.......',
        'TT....CB......',
        'TTT..BBBBB....',
        'TtTT.BAAAAB...',
        'TTtT.BAAEAAB..',
        '.TTTBAAAkAAAP.',
        '..TtBAAAAAAA..',
        '..TTTBWAAAB...',
        '..TtTBWWWN....',
        '...TTBWWNB....',
        '....BAWNWA....',
        '....BWNnWB....',
        '....BBWWBB....',
        '.....BBBB.....',
      ],
      feet: {
        idle: ['.....BBB......', '.....CCC......'],
        a: ['....BB.BB.....', '....CC.CC.....'],
        b: ['.....BBB......', '......CC......'],
      },
    },
  },

  spike: {
    colors: { Q: '#5a4a5e', q: '#3c3044', R: '#86728a', F: '#f2d4b4', f: '#d8aa86', E: P.ink, k: P.ink, N: '#3a2a3a',
      B: '#4a7ae0', b: '#2a4aa0', Y: '#f2d24a', o: P.ink },
    blinkColor: '#f2d4b4',
    down: {
      body: [
        '...R.Q..Q.R...',
        '..QRQQRQQRQQ..',
        '.QQqQRQQRQqQQ.',
        'QRQQFFFFFFQQRQ',
        'QQqFFFFFFFFqQQ',
        'QQFFEFFFFEFFQQ',
        'qQFFkFFFFkFFQq',
        '.QFFFFNNFFFFQ.',
        '.qQFFffffFFQq.',
        '..qBBbYYbBBq..',
        '.QFFBbYYbBFFQ.',
        '.QFFFFFFFFFFQ.',
        '..qFFFFFFFFq..',
        '...qQQQQQQq...',
      ],
      feet: {
        idle: ['...ff....ff...', '...ff....ff...'],
        a: ['...ff....ff...', '.........ff...'],
        b: ['...ff....ff...', '...ff.........'],
      },
    },
    up: {
      body: [
        '...R.Q..Q.R...',
        '..QRQQRQQRQQ..',
        '.QQqQRQQRQqQQ.',
        'QRQQRQQRQQQQRQ',
        'QQqQQRQQRQQqQQ',
        'QQRQQqQRQQRQQQ',
        'qQQRQQRQQqQQQq',
        'QQQqQQQRQQRQQQ',
        'QRQQRQqQQRQQRQ',
        'QQQqQQRQQqQQQQ',
        '.QRQQRQQRQQRQ.',
        '.qQQqQQQqQQQq.',
        '..qQQQRQQQQq..',
        '...qQQQQQQq...',
      ],
      feet: {
        idle: ['...ff....ff...', '...ff....ff...'],
        a: ['...ff....ff...', '.........ff...'],
        b: ['...ff....ff...', '...ff.........'],
      },
    },
    side: {
      body: [
        '..R.Q.R.......',
        '.QRQQRQQ......',
        'QQqQRQQRQ.....',
        'QRQQRQQFFFF...',
        'QQqQQRFFFFFF..',
        'QRQQQFFFFEFF..',
        'qQQRQFFFFkFFFN',
        'QQRQQFFFFFFFF.',
        'QqQQRQFFffff..',
        'QQRQQQbBYb....',
        '.QqQRQFFFF....',
        '.QQRQQFFFF....',
        '..qQQQFFFq....',
        '...qQQQQq.....',
      ],
      feet: {
        idle: ['.....ff.ff....', '.....ff.ff....'],
        a: ['....ff...ff...', '....ff...ff...'],
        b: ['......fff.....', '......fff.....'],
      },
    },
  },

  pip: {
    colors: { O: '#f0a860', D: '#c87838', W: '#fff4e0', P: '#f8a0b0', E: P.ink, k: P.ink,
      C: '#e84848', c: '#a82838', o: P.ink },
    blinkColor: '#f0a860',
    down: {
      body: [
        '....CCCCCC....',
        '...CCCCCCCCc..',
        '..CCCCCCCCCCcc',
        '..OccccccccO..',
        '.POOOOOOOOOOP.',
        '.OOOEOOOOEOOO.',
        '.OOOkOOOOkOOO.',
        'OWWOOOPPOOOWWO',
        'OWWWOOWWOOWWWO',
        '.OWWWWWWWWWWO.',
        '.DOWWWWWWWWOD.',
        '.DOWWWWWWWWOD.',
        '..DOWWWWWWOD..',
        '...DDOOOODD...',
      ],
      feet: { idle: ['...PP....PP...'], a: ['.........PP...'], b: ['...PP.........'] },
    },
    up: {
      body: [
        '....cCCCCc....',
        '...CCCCCCCC...',
        '..CCCCCCCCCC..',
        '..OCCcccCCCO..',
        '.POOOOccOOOOP.',
        '.OOOOOOOOOOOO.',
        '.OOOOOOOOOOOO.',
        'OOOOOOOOOOOOOO',
        'OOOOOOOOOOOOOO',
        '.OOOOOOOOOOOO.',
        '.DOOOOOOOOOOD.',
        '.DOOOOOOOOOOD.',
        '..DOOOOOOOOD..',
        '...DDOOOODD...',
      ],
      feet: { idle: ['...PP....PP...'], a: ['.........PP...'], b: ['...PP.........'] },
    },
    side: {
      body: [
        '....CCCCC.....',
        '...CCCCCCCc...',
        '..CCCCCCCCCcc.',
        '..ccccccccOcc.',
        '..POOOOOOOOO..',
        '..OOOOOOOEOO..',
        '.OOOOOOOOkOOO.',
        '.OOOOOOOOOOOP.',
        '.OOOOOOWWWWO..',
        '.OOOOOWWWWWO..',
        '.DOOOOWWWWO...',
        '.DOOOOOWWOO...',
        '..DOOOOOOD....',
        '...DDDDDD.....',
      ],
      feet: { idle: ['....PP.PP.....'], a: ['...PP...PP....'], b: ['.....PPP......'] },
    },
  },

  quack: {
    colors: { W: '#fffdf4', w: '#dcd8e8', V: '#b8b2cc', Y: '#f8a838', y: '#d07820', B: '#5a8ae8', b: '#3a5ab0',
      E: P.ink, k: P.ink, o: P.ink },
    blinkColor: '#fffdf4',
    down: {
      body: [
        '.....WWWW.....',
        '....WWWWWW....',
        '...WWWWWWWW...',
        '...WWEWWEWW...',
        '...WWkWWkWW...',
        '...WWYYYYWW...',
        '....YYyyYY....',
        '....wWWWWw....',
        '..BWWWWWWWWB..',
        '.bBWWWWWWWWBb.',
        '.bBWWWWWWWwBb.',
        '..BwWWWWWwwB..',
        '...wwwwwwww...',
        '....VVVVVV....',
      ],
      feet: {
        idle: ['....YY..YY....', '...YYY..YYY...'],
        a: ['....YY..YY....', '........YYY...'],
        b: ['....YY..YY....', '...YYY........'],
      },
    },
    up: {
      body: [
        '.....WWWW.....',
        '....WWWWWW....',
        '...WWWWWWWW...',
        '...WWWWWWWW...',
        '...WWWWWWWW...',
        '...wWWWWWWw...',
        '....wWWWWw....',
        '....wWWWWw....',
        '..BWWWWWWWWB..',
        '.bBWWWWWWWWBb.',
        '.bBBWWWWWWBBb.',
        '..BBwWWWWwBB..',
        '...wwwwwwww...',
        '....VVwwVV....',
      ],
      feet: {
        idle: ['....YY..YY....', '...YYY..YYY...'],
        a: ['....YY..YY....', '........YYY...'],
        b: ['....YY..YY....', '...YYY........'],
      },
    },
    side: {
      body: [
        '......WWWW....',
        '.....WWWWWW...',
        '.....WWWWEW...',
        '.....WWWWkWYY.',
        '.....WWWWWWYYy',
        '......wWWW....',
        '......WWWw....',
        '..W..wWWWW....',
        '.WWWWWWWWWW...',
        'WWWBBBWWWWWw..',
        '.WWBbbBWWWWw..',
        '..WwBBwWWWw...',
        '...wwwwwwww...',
        '....VVVVV.....',
      ],
      feet: {
        idle: ['.....YY.Y.....', '....YYYYYY....'],
        a: ['....YY..YY....', '...YYY..YYY...'],
        b: ['......YY......', '.....YYYY.....'],
      },
    },
  },
};

// ------------------------------------------------------------------ HUMANS
// Body template (14 wide). s=skin S=skin shade t=shirt T=shirt shade p=pants P=pants shade e=shoes
const HUMAN_BODY = {
  down: [
    '....tttttt....',
    '..TttttttttT..',
    '.TTttttttttTT.',
    '.TTttttttttTT.',
    '.sTttttttttTs.',
    '.s.ttttttttT.s',
    '...pppppppp...',
    '...ppppPpppp..',
    '...ppp..ppP...',
    '...ppp..ppP...',
  ],
  side: [
    '.....tttt.....',
    '....tttttt....',
    '....tTTttt....',
    '....tTTttt....',
    '....tTsttt....',
    '....ttsttt....',
    '.....pppp.....',
    '.....pppP.....',
    '.....ppPp.....',
    '.....ppPp.....',
  ],
};
HUMAN_BODY.up = HUMAN_BODY.down;
const HUMAN_FEET = {
  down: { idle: ['...ppp..ppP...', '...eee..eee...'], a: ['...ppp..ppP...', '........eee...'], b: ['...ppp..ppP...', '...eee........'] },
  side: { idle: ['.....ppPp.....', '.....eeee.....'], a: ['....pp..pP....', '...ee....ee...'], b: ['.....pPpp.....', '.....eeee.....'] },
};
HUMAN_FEET.up = HUMAN_FEET.down;
// 8-row heads. h=hair H=hair shade s=skin S=skin shade E/k eyes
const HEADS = {
  short: {
    down: ['....hhhhhh....', '...hhhhhhhh...', '..hhhhhhhhhh..', '..hhsssssshh..', '..hsEssssEsh..',
      '..Ssksssskss..', '...ssssssss...', '....SSSSSS....'],
    up: ['....hhhhhh....', '...hhhhhhhh...', '..hhhhhhhhhh..', '..hhhhhhhhhh..', '..hhhhhhhhhh..',
      '..Shhhhhhhhs..', '...hhhhhhhh...', '....SSSSSS....'],
    side: ['.....hhhhh....', '....hhhhhhh...', '...hhhhhhhhh..', '...hhhhsssss..', '...hhhssssEs..',
      '...hhsssssks..', '....sssssssss.', '.....SSSSS....'],
  },
  long: {
    down: ['....hhhhhh....', '...hhhhhhhh...', '..hhhhhhhhhh..', '..hhsssssshh..', '.hhsEssssEshh.',
      '.hhskssssksHh.', '.hhssssssssHh.', '.hH.SSSSSS.Hh.'],
    up: ['....hhhhhh....', '...hhhhhhhh...', '..hhhhhhhhhh..', '..hhhhhhhhhh..', '.hhhhhhhhhhhh.',
      '.hhhhhhhhhhHh.', '.hhhhhhhhhhHh.', '.hHhhhhhhhhHh.'],
    side: ['.....hhhhh....', '....hhhhhhh...', '...hhhhhhhhh..', '..hhhhhsssss..', '..hhhhssssEs..',
      '..hhhsssssks..', '..hhhssssssss.', '..hH..SSSSS...'],
  },
  bun: {
    down: ['.....hhhh.....', '....hHhhhh....', '...hhhhhhhh...', '..hhsssssshh..', '..hsEssssEsh..',
      '..Ssksssskss..', '...ssssssss...', '....SSSSSS....'],
    up: ['.....hhhh.....', '....hHhhHh....', '...hhhhhhhh...', '..hhhhhhhhhh..', '..hhhhhhhhhh..',
      '..Shhhhhhhhs..', '...hhhhhhhh...', '....SSSSSS....'],
    side: ['...hhh........', '..hhHhhhhh....', '...hhhhhhhh...', '...hhhhsssss..', '...hhhssssEs..',
      '...hhsssssks..', '....sssssssss.', '.....SSSSS....'],
  },
  bald: {
    down: ['..............', '....ssssss....', '...ssssssss...', '..hssssssssh..', '..hsEssssEsh..',
      '..Ssksssskss..', '...ssssssss...', '....SSSSSS....'],
    up: ['..............', '....ssssss....', '...ssssssss...', '..hssssssssh..', '..hhssssssSh..',
      '..Shhhhhhhhs..', '...hhhhhhhh...', '....SSSSSS....'],
    side: ['..............', '.....sssss....', '....sssssss...', '...hssssssss..', '...hhsssssEs..',
      '...hhsssssks..', '....sssssssss.', '.....SSSSS....'],
  },
  wild: {
    down: ['.h..hhhhh..h..', 'hhhhhhhhhhhhh.', '.hhhhhhhhhhhhh', 'hhhsssssssshh.', '.hsEssssEsshh.',
      'hhskssssksshh.', '.h.ssssssss.h.', '....SSSSSS....'],
    up: ['.h..hhhhh..h..', 'hhhhhhhhhhhhh.', '.hhhhhhhhhhhhh', 'hhhhhhhhhhhhh.', '.hhhhhhhhhhhh.',
      'hhhhhhhhhhhhh.', '.h.hhhhhhhh.h.', '....SSSSSS....'],
    side: ['..h..hhhh.....', '.hhhhhhhhhh...', 'hhhhhhhhhhhh..', '.hhhhhhsssss..', 'hhhhhhssssEs..',
      '.hhhhsssssks..', '..h.sssssssss.', '.....SSSSS....'],
  },
};
// Hats: drawn over the head rows (top-aligned). c=hat, C=hat shade, b=brim
const HATS = {
  cap: {
    down: ['....cccccc....', '...cccccccc...', '..cccccccccc..', '..bbbbbbbbbb..'],
    up: ['....cccccc....', '...cccccccc...', '..cccccccccc..', '..CCCCCCCCCC..'],
    side: ['.....ccccc....', '....ccccccc...', '...cccccccccbb', '...CCCCCC.....'],
  },
  ranger: {
    down: ['.....cccc.....', '....cCccCc....', '..bbbbbbbbbb..', '.bbbbbbbbbbbb.'],
    up: ['.....cccc.....', '....cCccCc....', '..bbbbbbbbbb..', '.bbbbbbbbbbbb.'],
    side: ['.....cccc.....', '....cCcccc....', '..bbbbbbbbbbb.', '.bbbbbbbbbbbbb'],
  },
  hardhat: {
    down: ['....cccccc....', '...ccCcccccc..', '..cccCccccccc.', '.bbbbbbbbbbbb.'],
    up: ['....cccccc....', '...ccCcccccc..', '..cccCccccccc.', '.bbbbbbbbbbbb.'],
    side: ['.....ccccc....', '....cCccccc...', '...cCcccccccc.', '..bbbbbbbbbbbb'],
  },
  police: {
    down: ['...cccccccc...', '..cccccYcccc..', '..CCCCCCCCCC..', '..bbbbbbbbbb..'],
    up: ['...cccccccc...', '..cccccccccc..', '..CCCCCCCCCC..', '..CCCCCCCCCC..'],
    side: ['....ccccccc...', '...ccccccYcc..', '...CCCCCCCCC..', '...CCCCCbbbbb.'],
  },
  beanie: {
    down: ['......c.......', '....cccccc....', '...cccccccc...', '..CCCCCCCCCC..'],
    up: ['......c.......', '....cccccc....', '...cccccccc...', '..CCCCCCCCCC..'],
    side: ['.......c......', '.....ccccc....', '....ccccccc...', '...CCCCCCCC...'],
  },
  crown: {
    down: ['..Y..Y..Y..Y..', '..YYYYYYYYYY..', '..YcYYcYYcYY..', '..YYYYYYYYYY..'],
    up: ['..Y..Y..Y..Y..', '..YYYYYYYYYY..', '..YYYYYYYYYY..', '..YYYYYYYYYY..'],
    side: ['...Y..Y..Y....', '...YYYYYYYYY..', '...YcYYYcYY...', '...YYYYYYYY...'],
  },
  chef: {
    down: ['...wwwwwwww...', '..wwwwwwwwww..', '...wwwwwwww...', '...wwwwwwww...'],
    up: ['...wwwwwwww...', '..wwwwwwwwww..', '...wwwwwwww...', '...wwwwwwww...'],
    side: ['....wwwwwww...', '...wwwwwwwww..', '....wwwwwww...', '....wwwwwww...'],
  },
};

// ------------------------------------------------------------------ more heads
// Same 8-row head grid. Eyes stay at x4/x9 (down) and x10 (side) so glasses
// and beards line up on every style. j = hair tie / ribbon.
Object.assign(HEADS, {
  ponytail: {
    down: ['....hhhhhh....', '...hhhhhhhh...', '..hhhhhhhhhh..', '..hhsssssshh..', '..hsEssssEshH.',
      '..SskssssksshH', '...ssssssss.H.', '....SSSSSS....'],
    up: ['....hhhhhh....', '...hhhhhhhh...', '..hhhhhhhhhh..', '..hhhhhhhhhh..', '..hhhhjjhhhh..',
      '..ShhhhhHhhs..', '...hhhhhHhh...', '....SShHSS....'],
    side: ['.....hhhhh....', '....hhhhhhh...', '..jhhhhhhhhh..', '.hhhhhhsssss..', 'hhHhhhssssEs..',
      'hH.hhsssssks..', 'h...sssssssss.', '.....SSSSS....'],
  },
  afro: {
    down: ['...hhhhhhhh...', '.hhhhhhhhhhhh.', 'hhhhhhhhhhhhhH', 'hhhhsssssshhhH', 'hhhsEssssEshHH',
      '.hHskssssksHH.', '...ssssssss...', '....SSSSSS....'],
    up: ['...hhhhhhhh...', '.hhhhhhhhhhhh.', 'hhhhhhhhhhhhhH', 'hhhhhhhhhhhhhH', 'hhhhhhhhhhhhHH',
      '.hhhhhhhhhhHH.', '..HHhhhhhhHH..', '....SSSSSS....'],
    side: ['...hhhhhhh....', '.hhhhhhhhhhh..', 'hhhhhhhhhhhhh.', 'hhhhhhhhssssh.', 'hhhhhhhsssEs..',
      '.hhhhhssssks..', '..HHHsssssssss', '.....SSSSS....'],
  },
  mohawk: {
    down: ['......hh......', '....shhhhs....', '...sshhhhss...', '..ssssssssss..', '..ssEssssEss..',
      '..Ssksssskss..', '...ssssssss...', '....SSSSSS....'],
    up: ['......hh......', '....shhhhs....', '...sshhhhss...', '..ssshhhhsss..', '..ssshhhhsss..',
      '..SssshhssSs..', '...ssssssss...', '....SSSSSS....'],
    side: ['..hhhhhh......', '.hHhhhhhhh....', '...hhhhhhhh...', '...Ssssssssss.', '...SsssssssEs.',
      '...SSsssssks..', '....sssssssss.', '.....SSSSS....'],
  },
  mullet: {
    down: ['....hhhhhh....', '...hhhhhhhh...', '..hhhhhhhhhh..', '..hhsssssshh..', '..hsEssssEsh..',
      '.hSsksssskssh.', '.hhssssssssHh.', '.hHhSSSSSShHh.'],
    up: ['....hhhhhh....', '...hhhhhhhh...', '..hhhhhhhhhh..', '..hhhhhhhhhh..', '..hhhhhhhhhh..',
      '.hhhhhhhhhhhh.', '.hhhhhhhhhhHh.', '.hHHhhhhhhHHh.'],
    side: ['.....hhhhh....', '....hhhhhhh...', '...hhhhhhhhh..', '...hhhhsssss..', '..hhhhssssEs..',
      '.hhhhsssssks..', '.hhhhssssssss.', '.hHH.SSSSS....'],
  },
  pigtails: {
    down: ['....hhhhhh....', '...hhhhhhhh...', '..hhhhhhhhhh..', '.jhhsssssshhj.', 'hhhsEssssEshhh',
      'hHSsksssskssHh', '.H.ssssssss.H.', '....SSSSSS....'],
    up: ['....hhhhhh....', '...hhhhhhhh...', '..hhhhhhhhhh..', '.jhhhhhhhhhhj.', 'hhhhhhhhhhhhhh',
      'hHShhhhhhhhsHh', '.H.hhhhhhhh.H.', '....SSSSSS....'],
    side: ['.....hhhhh....', '....hhhhhhh...', '...hhhhhhhhh..', '..jhhhhsssss..', '.hhhhhssssEs..',
      '.hHhhsssssks..', '..H.sssssssss.', '.....SSSSS....'],
  },
  curly: {
    down: ['...hh.hh.hh...', '..hhhhhhhhhhh.', '.hhHhhHhhHhhh.', '.hhhsssssshhh.', '.hhsEssssEshh.',
      '..Ssksssskss..', '...ssssssss...', '....SSSSSS....'],
    up: ['...hh.hh.hh...', '..hhhhhhhhhhh.', '.hhHhhHhhHhhh.', '.hhhhhhhhhhhh.', '.hHhhHhhHhhHh.',
      '..hhhhhhhhhh..', '...hhhhhhhh...', '....SSSSSS....'],
    side: ['....hh.hh.....', '...hhhhhhhhh..', '..hHhhHhhhhh..', '..hhhhhsssss..', '..hHhhssssEs..',
      '..hhhsssssks..', '...h.sssssssss', '.....SSSSS....'],
  },
  buzz: {
    down: ['..............', '....hhhhhh....', '...hhhhhhhh...', '..hhsssssshh..', '..hsEssssEsh..',
      '..Ssksssskss..', '...ssssssss...', '....SSSSSS....'],
    up: ['..............', '....hhhhhh....', '...hhhhhhhh...', '..hhhhhhhhhh..', '..hhhhhhhhhh..',
      '..ShhhhhhhhS..', '...ssssssss...', '....SSSSSS....'],
    side: ['..............', '.....hhhhh....', '....hhhhhhh...', '...hhhhsssss..', '...hhsssssEs..',
      '...hssssssks..', '....sssssssss.', '.....SSSSS....'],
  },
  pompadour: {
    // tall swept-up quiff, 1 row taller than other heads (above: 1, dropped under a hat);
    // H = the shaded roll under the quiff, slicked short sides
    above: 1,
    down: ['....hhhhhh....', '...hhhhhhhh...', '..hhhhhhhhhh..', '..hhhHHHHhhh..', '..hssssssssh..', '..hsEssssEsh..',
      '..Ssksssskss..', '...ssssssss...', '....SSSSSS....'],
    up: ['....hhhhhh....', '....hhhhhh....', '...hhhhhhhh...', '..hhhhhhhhhh..', '..hhhhhhhhhh..', '..hhhhhhhhhh..',
      '..Shhhhhhhhs..', '...hhhhhhhh...', '....SSSSSS....'],
    side: ['.....hhhhhhh..', '....hhhhhhhhhh', '...hhhhhhhhhh.', '...hhhhHHHHH..', '...hhhhsssss..', '...hhhssssEs..',
      '...hhsssssks..', '....sssssssss.', '.....SSSSS....'],
  },
  swoop: {
    down: ['....hhhhhh....', '...hhhhhhhhh..', '..hhhhhhhhhhh.', '..hhhhhhhsshh.', '..hhEssssEsh..',
      '..Ssksssskss..', '...ssssssss...', '....SSSSSS....'],
    up: HEADS.short.up,
    side: ['.....hhhhh....', '....hhhhhhhh..', '...hhhhhhhhhhh', '...hhhhhhhhhs.', '...hhhssssEs..',
      '...hhsssssks..', '....sssssssss.', '.....SSSSS....'],
  },
});

// ------------------------------------------------------------------ more hats
// Hat rows overlay the head from the top. Optional:
//   above: n  -> the first n rows sit ABOVE the head (sprite grows n px taller)
//   keep: true -> '.' never erases hair (bands, headphones, crowns)
// B = hat band, l = leaf green, j = pink
Object.assign(HATS, {
  beret: {
    down: ['.......c......', '..ccccccccc...', '.ccccccccccc..', '..CCCCCCCCC...'],
    up: ['.......c......', '..ccccccccc...', '.ccccccccccc..', '..CCCCCCCCC...'],
    side: ['.......c......', '....cccccccc..', '...cccccccccc.', '...CCCCCCCC...'],
  },
  cowboy: {
    down: ['....ccCCcc....', '....cccccc....', 'b..BBBBBBBB..b', 'bbbbbbbbbbbbbb'],
    up: ['....ccCCcc....', '....cccccc....', 'b..BBBBBBBB..b', 'bbbbbbbbbbbbbb'],
    side: ['.....ccCcc....', '.....ccccc....', 'b...BBBBBBB..b', 'bbbbbbbbbbbbbb'],
  },
  sunhat: {
    down: ['.....cccc.....', '....cccccc....', '..jjjjjjjjjj..', 'bbbbbbbbbbbbbb', 'b............b'],
    up: ['.....cccc.....', '....cccccc....', '..jjjjjjjjjj..', 'bbbbbbbbbbbbbb', 'b............b'],
    side: ['.....cccc.....', '....cccccc....', '...jjjjjjjj...', 'bbbbbbbbbbbbbb', 'b............b'],
  },
  bikehelmet: {
    down: ['....cCccCc....', '...cCccccCcc..', '..cccccccccc..', '..CCCCCCCCCC..', '..C........C..', '..C........C..'],
    up: ['....cCccCc....', '...cCccccCcc..', '..cCccccccCc..', '..CCCCCCCCCC..'],
    side: ['.....ccCcc....', '....cCccCccc..', '...cccccccccbb', '...CCCCCCCC...', '...C..........', '....C.........'],
  },
  tophat: {
    above: 2,
    down: ['....cccccc....', '....cccccc....', '....cccccc....', '....BBBBBB....', '..bbbbbbbbbb..'],
    up: ['....cccccc....', '....cccccc....', '....cccccc....', '....BBBBBB....', '..bbbbbbbbbb..'],
    side: ['.....cccccc...', '.....cccccc...', '.....cccccc...', '.....BBBBBB...', '...bbbbbbbbbb.'],
  },
  bandana: {
    down: ['....cccccc....', '...ccwccwcc...', '..ccccccccccc.', '..CCCCCCCCCCcC', '............C.'],
    up: ['....cccccc....', '...ccwccwcc...', '..cwccccccwc..', '..CCCCCCCCCC..', '......cC......', '.....cC.Cc....'],
    side: ['.....ccccc....', '....ccwccwc...', '..cccccccccc..', 'cCCCCCCCCCC...', '.C............'],
  },
  visor: {
    keep: true,
    down: ['..............', '..............', '..cccccccccc..', '..bbbbbbbbbb..'],
    up: ['..............', '..............', '..cccccccccc..', '..............'],
    side: ['..............', '..............', '...cccccccc...', '........bbbbbb'],
  },
  headphones: {
    keep: true,
    down: ['....cccccc....', '...c......c...', '..c........c..', '.CC........CC.', '.CC........CC.', '.CC........CC.'],
    up: ['....cccccc....', '...c......c...', '..c........c..', '.CC........CC.', '.CC........CC.', '.CC........CC.'],
    side: ['.....ccccc....', '.....c........', '.....c........', '....CCC.......', '....CCC.......', '....CCC.......'],
  },
  flowercrown: {
    keep: true,
    down: ['..............', '...j..Y..w....', '..jYlwjlYjlw..'],
    up: ['..............', '...w..j..Y....', '..lYjlwYljYj..'],
    side: ['..............', '....j..Y......', '...jlYwlj.....'],
  },
  campaign: {
    // Smokey-style ranger campaign hat: pinched peak, dark band, flat full-width brim
    above: 1,
    down: ['......cc......', '.....cCCc.....', '....cCccCc....', '....BBBBBB....', 'bbbbbbbbbbbbbb'],
    up: ['......cc......', '.....cCCc.....', '....cCccCc....', '....BBBBBB....', 'bbbbbbbbbbbbbb'],
    side: ['.......cc.....', '......cCCc....', '.....cCccCc...', '.....BBBBBB...', 'bbbbbbbbbbbbbb'],
  },
  santa: {
    down: ['....ccccccC...', '...ccccccccCC.', '..cccccccccc.w', '..wwwwwwwwww.w'],
    up: ['...Cccccccc...', '.CCccccccccc..', 'w.cccccccccc..', 'w.wwwwwwwwww..'],
    side: ['.....ccccc....', '.CCcccccccc...', 'ww.cccccccccc.', 'ww.wwwwwwwwww.'],
  },
});
// default colors for the new hats (older hats default to red as before)
const HAT_COLORS = {
  beret: '#3a3a5a', cowboy: '#9a6a3a', sunhat: '#ecc485', bikehelmet: '#4a9ae8', tophat: '#3a3448',
  bandana: '#d84850', visor: '#f4f4f8', headphones: '#4a4a5e', flowercrown: '#58a84a', santa: '#d84850',
  campaign: '#7a5a32',
};

// ------------------------------------------------------------------ face / body overlays
// Sparse overlays: { rowIndex: 'row string' }, '.' = leave as is.
// q = glasses lens, G = glasses frame, K = shades
const GLASSES = {
  true: {
    down: { 4: '...qEqGGqEq...', 5: '...qkq..qkq...' },
    side: { 4: '......GGqEq...', 5: '.........qkq..' },
    up: { 4: '..G........G..' },
  },
  sun: {
    down: { 4: '...KwKKKKKK...', 5: '...KKK..KKK...' },
    side: { 4: '......GGKwK...', 5: '.........KKK..' },
    up: { 4: '..G........G..' },
  },
  // mirrored aviators: pale-blue mirror lenses (m/M) with a glint, dark bridge
  aviator: {
    down: { 4: '...mwmGGmwm...', 5: '...MMM..MMM...' },
    side: { 4: '......GGmwm...', 5: '.........MMM..' },
    up: { 4: '..G........G..' },
  },
};
const BEARDS = {
  full: {
    down: { 5: '..hh......hh..', 6: '...hhhHHhhh...', 7: '....hhhhhh....' },
    side: { 5: '.....hh.......', 6: '.....hhhhhHHs.', 7: '.....hhhhhh...' },
    up: { 5: '..h........h..' },
    bodyDown: { 0: '.....hhhh.....' }, bodySide: { 0: '.......hhh....' },
  },
  stache: {
    down: { 6: '.....hhhh.....' },
    side: { 6: '..........hhh.' },
  },
  goatee: {
    down: { 6: '......hh......', 7: '.....hhhh.....' },
    side: { 7: '........hh....' },
  },
};

// Full-body costumes (head+body, 17 rows, then normal feet). Own colors;
// the wearer's skin shows through the face hole.
const COSTUMES = {
  hotdog: {
    colors: { R: '#d0583c', r: '#e8805a', Q: '#9c3a2c', u: '#f2c878', U: '#c4904a', Y: '#f2d24a' },
    down: [
      '....RRRRRR....',
      '...RrrRRRRR...',
      '.uuRrRRRRRRuu.',
      'uuuRssssssRuuU',
      'uuuRsEssEsRuuU',
      'uuuRskssksRuuU',
      'uuuRRssssRRuuU',
      'uuuRRRRRRRRuuU',
      'uuuRRYYRRRRuuU',
      'uuuRRRRYYRRuuU',
      'uuuRRYYRRRRuuU',
      'uuuRRRRYYRRuuU',
      'uuuRRRRRRRQuuU',
      '.uuURRRRRRQUU.',
      '..UUUQQQQUUU..',
      '...UUUUUUUU...',
      '...ppp..ppP...',
    ],
    up: [
      '....RRRRRR....',
      '...RrrRRRRR...',
      '.uuRrRRRRRRuu.',
      'uuuRRRRRRRRuuU',
      'uuuRRRRRRRRuuU',
      'uuuRRRRRRRRuuU',
      'uuuRRRRRRRRuuU',
      'uuuRRRRRRRRuuU',
      'uuuRRRRRRRRuuU',
      'uuuRRRRRRRRuuU',
      'uuuRRRRRRRRuuU',
      'uuuRRRRRRRRuuU',
      'uuuRRRRRRRQuuU',
      '.uuURRRRRRQUU.',
      '..UUUQQQQUUU..',
      '...UUUUUUUU...',
      '...ppp..ppP...',
    ],
    side: [
      '.....RRRRR....',
      '....RrrRRRR...',
      '...uuRRRRRRR..',
      '..uuuuuuRsss..',
      '..uuuuuuRsEs..',
      '..uuuuuuRsks..',
      '..uuuuuuRRss..',
      '..uuuuuuuRRR..',
      '..uuuuuuuRYR..',
      '..uuuuuuuRRY..',
      '..uuuuuuuRYR..',
      '..uuuuuuuRRY..',
      '..UuuuuuuRRR..',
      '...UuuuuuRQ...',
      '....UUUUUU....',
      '.....pppp.....',
      '.....ppPp.....',
    ],
    kidDrop: [9, 10, 15],
  },
  mascot: {
    // big-headed park bear: F fur (costumeColor), f shade, M muzzle
    colors: { M: '#f6dcae', m: '#d8b47e' },
    down: [
      '.ff..FFFF..ff.',
      'fMfFFFFFFFFfMf',
      '.fFFFFFFFFFFf.',
      'FFFwwFFFFwwFFf',
      'FFFwkFFFFwkFFf',
      'FFFFFMMMMFFFff',
      '.FFFMMkkMMFff.',
      '.fFFMoMMoMffF.',
      '..ffMMooMMff..',
      '...tttttttt...',
      '.FTttwwwwttTF.',
      '.FTtttwwtttTF.',
      '.ff.tttwtttTff',
      '...tttttttt...',
      '...FFFFFFFF...',
      '...FFF..FFf...',
      '...FFF..FFf...',
    ],
    up: [
      '.ff..FFFF..ff.',
      'fFfFFFFFFFFfFf',
      '.fFFFFFFFFFFf.',
      'FFFFFFFFFFFFFf',
      'FFFFFFFFFFFFFf',
      'FFFFFFFFFFFFff',
      '.FFFFFFFFFFff.',
      '.fFFFFFFFFffF.',
      '..ffffffffff..',
      '...tttttttt...',
      '.FTttwwwwttTF.',
      '.FTtttwwtttTF.',
      '.ff.tttwtttTff',
      '...tttttttt...',
      '...FFFFFFFF...',
      '...FFF..FFf...',
      '...FFF..FFf...',
    ],
    side: [
      '....ff.FFF....',
      '...fMfFFFFF...',
      '..FFFFFFFFFF..',
      '.FFFFFFFFwwF..',
      'FFFFFFFFFwkF..',
      'FFFFFFFFFFMMM.',
      'fFFFFFFFFMMMk.',
      '.ffFFFFFFMoMM.',
      '..fffffffMMM..',
      '....tttttt....',
      '....tTTttt....',
      '....tTFFtt....',
      '....ttFftt....',
      '....tttttt....',
      '.....FFFF.....',
      '.....FFFf.....',
      '.....FFfF.....',
    ],
    feetLetter: 'F',
    kidDrop: [10, 13, 15],
  },
};

// ------------------------------------------------------------------ build
function buildFrames(body, feet, colors, blinkColor) {
  const W = 14 + 2;
  const H = body.length + feet.idle.length + 2 + 1;
  const make = (feetRows, raise, blink) => {
    const pc = new PixelCanvas(W, H);
    const map = blink ? { ...colors, E: blinkColor } : colors;
    pc.ascii(body, map, 1, 2 - raise);
    pc.ascii(feetRows, map, 1, 2 + body.length);
    pc.outline(P.ink);
    return pc.toCanvas();
  };
  return {
    idle: make(feet.idle, 0, false),
    blink: make(feet.idle, 0, true),
    pass: make(feet.idle, 1, false),
    a: make(feet.a, 0, false),
    b: make(feet.b, 0, false),
    w: W, h: H,
  };
}

function finalize(dirs) {
  const left = {};
  for (const k of ['idle', 'blink', 'pass', 'a', 'b']) left[k] = flipCanvas(dirs.right[k]);
  left.w = dirs.right.w; left.h = dirs.right.h;
  dirs.left = left;
  dirs.w = dirs.down.w; dirs.h = dirs.down.h;
  return dirs;
}

const cache = new Map();

export function partySprite(id) {
  if (cache.has(id)) return cache.get(id);
  const d = PARTY[id];
  const dirs = finalize({
    down: buildFrames(d.down.body, d.down.feet, d.colors, d.blinkColor),
    up: buildFrames(d.up.body, d.up.feet, d.colors, d.blinkColor),
    right: buildFrames(d.side.body, d.side.feet, d.colors, d.blinkColor),
  });
  cache.set(id, dirs);
  return dirs;
}

// look: {skin, hair, hairStyle, shirt, pants, shoes, hat, hatColor, kid, coat, accent, accentStyle,
//        glasses, beard, old, dress, apron, backpack, scarf, stripes, costume, costumeColor}
//   hairStyle: short|long|bun|bald|wild|ponytail|afro|mohawk|mullet|pigtails|curly|buzz|swoop|pompadour
//   hat: cap|ranger|hardhat|police|beanie|crown|chef|beret|cowboy|sunhat|bikehelmet|tophat|bandana|
//        visor|headphones|flowercrown|santa|campaign
//   accentStyle: vest|badge|shield|tie|sash   collar: true (white shirt collar)   look may also be a NAMED_LOOKS id string ('thorne', 'mayor_johnson')
//   glasses: true|'sun'|'aviator'   beard: 'full'|'stache'|'goatee'   old: true (gray hair default, stoop, cane)
//   dress: true (shirt color) | '#hex' (skirt color)   apron/backpack: true|'#hex'   scarf/stripes: '#hex'
//   costume: 'hotdog'|'mascot'|'mime'   (costumeColor: mascot fur)
//   nude: true (bare skin, black censor bar over the hips; kids get a towel instead)
//   towel: true|'#hex' (bare chest, towel round the waist)   glassy: true (blank mind-controlled eyes)
export const SKINS = {
  a: [P.skin1, P.skin0], b: [P.skinB1, P.skinB0], c: [P.skinC1, P.skinC0], d: ['#f8d0b0', '#d8a07c'],
};
const FACEPAINT = ['#fbfaf6', '#d8d6e4'];
const DRESS_FEET = {
  down: { idle: ['....ss..sS....', '...eee..eee...'], a: ['....ss..sS....', '........eee...'], b: ['....ss..sS....', '...eee........'] },
  side: { idle: ['......sS......', '.....eeee.....'], a: ['....ss..sS....', '...ee....ee...'], b: ['......Ss......', '.....eeee.....'] },
};
DRESS_FEET.up = DRESS_FEET.down;

const toGrid = rows => rows.map(r => r.padEnd(14, '.').slice(0, 14).split(''));
const fromGrid = g => g.map(a => a.join(''));
function overlay(g, over) {
  if (!over) return;
  for (const k in over) {
    const row = g[+k]; if (!row) continue;
    const str = over[k];
    for (let x = 0; x < str.length && x < row.length; x++) if (str[x] !== '.') row[x] = str[x];
  }
}
const shiftRight = g => g.map(a => ['.'].concat(a.slice(0, a.length - 1)));

// Named story looks. Content can pass the id as the look: { look: 'thorne' },
// or spread it for variants: { look: { ...NAMED_LOOKS.thorne, glasses: false } }.
export const NAMED_LOOKS = {
  // Chief Park Ranger Thorne (corrupt): dark olive uniform, campaign hat, mirrored aviators, gold badge
  thorne: { skin: 'a', hair: '#3a2a1a', hairStyle: 'buzz', beard: 'stache', hat: 'campaign', hatColor: '#6a4a2a',
    glasses: 'aviator', shirt: '#4e5a32', pants: '#2e3424', shoes: '#1e1a16', accent: '#f2d24a', accentStyle: 'shield' },
  // Mayor Johnson: silver pompadour, navy suit, red mayoral sash
  mayor_johnson: { skin: 'a', hair: '#dcdce8', hairStyle: 'pompadour', shirt: '#26306a', pants: '#26306a', coat: true, collar: true,
    shoes: '#1a1420', accent: '#d83848', accentStyle: 'sash' },
  // Professor Percival Plumb: old man, bald with a white fringe, big white mustache, round glasses, lab coat, lavender tie, cane
  plumb: { skin: 'a', hair: '#eeecf4', hairStyle: 'bald', beard: 'stache', glasses: true, old: true,
    shirt: '#f6f6fa', coat: true, pants: '#7a5aa8', accent: '#b48ad8', accentStyle: 'tie', shoes: '#4a3a5a' },
  // Dr. Lyle Brine, Korvac's Head of Flavor Science (invented Additive K-7): slick black hair, goatee,
  // round glasses, lab coat over black, Korvac-red ID badge
  brine: { skin: 'a', hair: '#1e1a24', hairStyle: 'swoop', beard: 'goatee', glasses: true,
    shirt: '#f4f4f8', coat: true, pants: '#26222e', accent: '#e8582a', accentStyle: 'badge', shoes: '#1a1418' },
};
export function humanSprite(look) {
  if (typeof look === 'string') look = NAMED_LOOKS[look] || {};
  const key = 'h:' + JSON.stringify(look);
  if (cache.has(key)) return cache.get(key);
  look = look || {};
  if (look.costume === 'mime') {
    look = { hairStyle: 'buzz', hair: '#2a2a3a', hat: 'beret', hatColor: '#2a2a3a', pants: '#2a2a3a',
      shoes: '#1a1a24', ...look, shirt: '#f4f4f8', stripes: '#2a2a3a', _paint: true };
  }
  // kids are never drawn nude: they get a towel (swim-trunk style) instead
  if (look.nude && look.kid) look = { ...look, nude: false, towel: look.towel || true };
  const bare = !!(look.nude || look.towel);
  const [s, S] = look._paint ? FACEPAINT : SKINS[look.skin || 'a'];
  const hair = look.hair || (look.old ? '#d0d0dc' : '#5a3a2a');
  const shirt = look.shirt || P.blue1, pants = look.pants || '#4a4a6a';
  const hatColor = look.hatColor || (look.hat && HAT_COLORS[look.hat]) || P.red1;
  const col = v => (typeof v === 'string' ? v : null);
  const dressC = col(look.dress) || shirt;
  const apronC = col(look.apron) || '#f4f2ea';
  const packC = col(look.backpack) || '#3f9a5a';
  const scarfC = col(look.scarf) || P.red1;
  const stripeC = col(look.stripes) || '#2a2a3a';
  const colors = {
    s, S, E: P.ink, k: P.ink,
    h: hair, H: darken(hair, 0.3),
    t: shirt, T: darken(shirt, 0.22), p: pants, P: darken(pants, 0.25), e: look.shoes || '#3a2a3a',
    c: hatColor, C: darken(hatColor, 0.25), b: darken(hatColor, 0.12), B: darken(hatColor, 0.45),
    Y: P.yellow1, w: '#ffffff', o: P.ink,
    x: look.accent || P.yellow1, X: darken(look.accent || P.yellow1, 0.25),
    j: P.pink1, l: '#58a84a', r: '#d84850',
    q: '#eaf6ff', G: '#3a3050', K: '#221a30',
    d: dressC, D: darken(dressC, 0.22), a: apronC, A: darken(apronC, 0.18),
    v: packC, V: darken(packC, 0.3), f: scarfC, F: darken(scarfC, 0.28), z: stripeC, Z: darken(stripeC, 0.2),
    n: '#8a5a32',
    m: '#d4ecff', M: '#7a9ad8',
  };
  if (bare) {
    const towelC = col(look.towel) || '#f4f2ec';
    Object.assign(colors, { Q: '#141018', u: towelC, U: darken(towelC, 0.18), e: S });
  }
  if (look.glassy) Object.assign(colors, { E: '#ffffff', k: '#b4bedc' });
  if (look.hat === 'tophat' && !look.hatColor) colors.B = '#a83a48';

  // ---- full-body costumes (hotdog, mascot)
  const costume = COSTUMES[look.costume];
  if (costume) {
    const cc = { ...colors, ...costume.colors };
    if (look.costume === 'mascot') {
      const fur = look.costumeColor || '#c8884a';
      Object.assign(cc, { F: fur, f: darken(fur, 0.25), p: fur, P: darken(fur, 0.25), e: darken(fur, 0.4) });
    }
    const dirSprite = (dir) => {
      let rows = costume[dir].slice();
      if (look.kid && costume.kidDrop) rows = rows.filter((_, i) => !costume.kidDrop.includes(i));
      return buildFrames(rows, HUMAN_FEET[dir], cc, cc.s);
    };
    const dirs = finalize({ down: dirSprite('down'), up: dirSprite('up'), right: dirSprite('side') });
    cache.set(key, dirs);
    return dirs;
  }

  const head = HEADS[look.hairStyle || 'short'] || HEADS.short;
  const hat = look.hat ? HATS[look.hat] : null;
  const dirSprite = (dir) => {
    // heads with `above` carry extra crest rows on top: overlays index the 8 core rows
    const hAbove = head.above || 0;
    let headRows = head[dir].slice(hAbove);
    const bodyKey = dir === 'side' ? 'bodySide' : 'bodyDown';
    // face: beard, glasses, face paint lips
    let hg = toGrid(headRows);
    const beard = look.beard && BEARDS[look.beard];
    if (beard) overlay(hg, beard[dir]);
    const gl = look.glasses && GLASSES[look.glasses === 'sun' || look.glasses === 'aviator' ? look.glasses : 'true'];
    if (gl) overlay(hg, gl[dir]);
    if (look._paint) overlay(hg, dir === 'down' ? { 6: '......rr......' } : dir === 'side' ? { 6: '..........rr..' } : null);
    if (look.scarf) overlay(hg, dir === 'side' ? { 7: '....ffffff....' } : { 7: '...ffffffff...' });
    headRows = fromGrid(hg);
    if (hat) {
      const above = hat.above || 0;
      if (above) headRows = Array(above).fill('..............').concat(headRows);
      headRows = headRows.map((r, i) => {
        if (i >= hat[dir].length) return r;
        const hr = hat[dir][i];
        let out = '';
        for (let x = 0; x < 14; x++) out += (hr[x] && hr[x] !== '.') ? hr[x] : ((i < above + 2 && !hat.keep) ? '.' : r[x]);
        return out;
      });
    } else if (hAbove) headRows = head[dir].slice(0, hAbove).concat(headRows);
    if (look.old && dir === 'side') headRows = fromGrid(shiftRight(toGrid(headRows)));
    let body = HUMAN_BODY[dir].slice();
    let feet = HUMAN_FEET[dir];
    const mapFeet = (f, from, to) => ({ idle: f.idle.map(r => r.replace(from, to)), a: f.a.map(r => r.replace(from, to)), b: f.b.map(r => r.replace(from, to)) });
    if (bare) {
      body = body.map((r, i) => (i < 6 ? r.replace(/t/g, 's').replace(/T/g, 'S') : r));
      // side view: a single shade line for the arm instead of the sleeve block
      if (dir === 'side') body = body.map((r, i) => (i >= 2 && i <= 4 ? '....ssSsss....' : r));
      if (look.nude) {
        body = body.map(r => r.replace(/p/g, 's').replace(/P/g, 'S'));
        feet = mapFeet(mapFeet(feet, /p/g, 's'), /P/g, 'S');
      } else if (look.kid) feet = mapFeet(mapFeet(feet, /p/g, 'u'), /P/g, 'U');
    }
    if (look.coat && !bare) body = body.map((r, i) => i >= 6 && i <= 8 ? r.replace(/p/g, 't').replace(/P/g, 'T') : r);
    if (look.stripes && !bare) body = body.map((r, i) => (i === 1 || i === 3 || i === 5 || (look.coat && i === 7)) ? r.replace(/t/g, 'z').replace(/T/g, 'Z') : r);
    if (look.accent && dir !== 'up' && look.accentStyle !== 'sash') {
      body = body.map((r, i) => {
        if (i < 1 || i > 5) return r;
        const a = r.split('');
        if (dir === 'down') {
          if (look.accentStyle === 'vest') { a[4] = 'x'; a[9] = 'x'; }
          else if (look.accentStyle === 'badge') { if (i === 2) a[9] = 'x'; }
          else if (look.accentStyle === 'shield') { if (i === 2) { a[8] = 'x'; a[9] = 'x'; } if (i === 3) { a[8] = 'X'; a[9] = 'X'; } }
          else a[7] = i === 1 ? 'x' : (i < 5 ? 'X' : a[7]);
        } else if (look.accentStyle === 'vest') a[6] = 'x';
        return a.join('');
      });
    }
    if (look.collar && dir === 'down') body[0] = body[0].slice(0, 6) + 'ww' + body[0].slice(8);
    if (look.accent && look.accentStyle === 'sash') {
      // diagonal sash, shoulder to hip (mirrored on the back)
      body = body.map((r, i) => {
        if (i > 5) return r;
        const a = r.split('');
        if (dir === 'down') { a[4 + i] = 'x'; a[5 + i] = 'X'; }
        else if (dir === 'up') { a[9 - i] = 'x'; a[8 - i] = 'X'; }
        else if (i <= 4) a[5 + i] = 'x';
        return a.join('');
      });
    }
    const bg = toGrid(body);
    if (look.dress && !bare) {
      const L = look.dress === true ? 't' : 'd', D = look.dress === true ? 'T' : 'D';
      const sk = dir === 'side'
        ? { 6: `....${D}${D}${D}${D}${D}.....`, 7: `...${L}${L}${L}${L}${L}${D}....`, 8: `...${L}${L}${L}${L}${D}${D}....`, 9: '......sS......' }
        : { 6: `...${D.repeat(8)}...`, 7: `..${L.repeat(8)}${D}${D}..`, 8: `..${L.repeat(9)}${D}..`, 9: '....ss..sS....' };
      for (const k in sk) bg[k] = sk[k].split('');
      feet = DRESS_FEET[dir];
    }
    if (look.nude) {
      // flat cartoon censor bar across the hips, every direction and frame
      overlay(bg, dir === 'side' ? { 6: '....QQQQQQ....', 7: '....QQQQQQ....' } : { 6: '..QQQQQQQQQQ..', 7: '..QQQQQQQQQQ..' });
    } else if (look.towel) {
      const tw = dir === 'side'
        ? { 6: '....uuuuuU....', 7: '....uuuuuU....', 8: '...uuuuuuU....', 9: '...uuuuuuU....' }
        : { 6: '..uuuuuuuUuu..', 7: '..uuuuuuuuuU..', 8: '..uuuuuuuuuU..', 9: '..uuuuuuuuuU..' };
      for (const k in tw) bg[k] = tw[k].split('');
      if (!look.kid) {
        // knee-length wrap with a hem stripe, bare feet below
        const hem = dir === 'side' ? '...UUUUUU.....' : '..UUUUUUUUUU..';
        const f = DRESS_FEET[dir];
        feet = { idle: [hem, f.idle[1]], a: [hem, f.a[1]], b: [hem, f.b[1]] };
      }
    }
    if (look.apron) {
      overlay(bg, dir === 'down' ? { 0: '.....a..a.....', 1: '.....aaaa.....', 2: '.....aaaa.....', 3: '.....aaaa.....', 4: '....aaaaaa....', 5: '....aaaaaA....', 6: '....aaaaaA....', 7: '....aaaaAA....' }
        : dir === 'side' ? { 2: '.........a....', 3: '.........a....', 4: '....a....a....', 5: '...a.....a....', 6: '.........aa...', 7: '.........aA...' }
          : { 4: '......aa......', 5: '.....a..a.....' });
    }
    if (look.backpack) {
      overlay(bg, dir === 'up' ? { 0: '....vvvvvv....', 1: '...vvvvvvvv...', 2: '...vVVVVVVv...', 3: '...vvvvvvvv...', 4: '...vvvvvvvv...', 5: '...VVVVVVVV...' }
        : dir === 'side' ? { 0: '..vvv.........', 1: '.vvvvV........', 2: '.vVvvV........', 3: '.vvvvV........', 4: '.vvvv.........', 5: '..VVV.........' }
          : { 0: '....V....V....', 1: '....V....V....', 2: '....V....V....', 3: '....V....V....' });
    }
    if (look.scarf) overlay(bg, dir === 'down' ? { 0: '........f.....', 1: '........fF....', 2: '........fF....' } : dir === 'side' ? { 0: '..fff.........', 1: '...fF.........' } : { 0: '......F.......' });
    if (beard && beard[bodyKey] && dir !== 'up') overlay(bg, beard[bodyKey]);
    body = fromGrid(bg);
    if (look.old) {
      // a cane in the free hand
      if (dir === 'side') { overlay(bg, { 4: '..........nn..', 5: '..........sn..', 6: '...........n..', 7: '...........n..', 8: '...........n..' }); body = fromGrid(bg); }
      else if (dir === 'down') { overlay(bg, { 6: '.............n', 7: '.............n', 8: '.............n' }); body = fromGrid(bg); }
      const cx = dir === 'side' ? 11 : dir === 'down' ? 13 : -1;
      if (cx >= 0) {
        const addCane = r => { const a = r.split(''); a[cx] = 'n'; return a.join(''); };
        feet = { idle: feet.idle.map(addCane), a: feet.a.map(addCane), b: feet.b.map(addCane) };
      }
    }
    if (look.kid) body = body.filter((_, i) => i !== 2 && i !== 7 && i !== 8);
    const rows = headRows.concat(body.slice(0, body.length - 1));
    return buildFrames(rows, feet, colors, s);
  };
  const dirs = finalize({ down: dirSprite('down'), up: dirSprite('up'), right: dirSprite('side') });
  cache.set(key, dirs);
  return dirs;
}

// Generic ASCII sprite set (critters / overworld enemies): frames of rows
export function asciiSprite(key, frames, colors) {
  if (cache.has(key)) return cache.get(key);
  const out = frames.map(rows => {
    const w = Math.max(...rows.map(r => r.length)) + 2, h = rows.length + 2;
    const pc = new PixelCanvas(w, h);
    pc.ascii(rows, colors, 1, 1);
    pc.outline(P.ink);
    return pc.toCanvas();
  });
  const res = { frames: out, flipped: out.map(flipCanvas), w: out[0].width, h: out[0].height };
  cache.set(key, res);
  return res;
}

export const PARTY_IDS = Object.keys(PARTY);

// Workbench sample looks (view=cast): [label, look]. Also a handy menu of
// ready-made park-goers for region content.
export const CAST_SAMPLES = [
  ['short', { hairStyle: 'short', shirt: P.blue1 }],
  ['ponytail', { hairStyle: 'ponytail', hair: '#e8b048', shirt: P.pink1, pants: P.blue1, skin: 'd' }],
  ['afro', { hairStyle: 'afro', hair: '#2a1a1a', shirt: P.yellow1, pants: '#3a3a5a', skin: 'b' }],
  ['mohawk', { hairStyle: 'mohawk', hair: '#e84878', shirt: '#2a2a3a', pants: '#3a4a8a', skin: 'a' }],
  ['mullet', { hairStyle: 'mullet', hair: '#a8683a', shirt: '#5a8a4a', pants: '#4a5a8a', beard: 'stache' }],
  ['pigtails', { hairStyle: 'pigtails', hair: '#c84a2a', shirt: P.teal1, kid: true, dress: P.purple1 }],
  ['curly', { hairStyle: 'curly', hair: '#5a3a2a', shirt: P.orange1, pants: '#4a4a6a', skin: 'c' }],
  ['buzz', { hairStyle: 'buzz', hair: '#3a2a1a', shirt: '#6a7a4a', pants: '#4a4a3a', skin: 'b' }],
  ['swoop', { hairStyle: 'swoop', hair: '#2a2a3a', shirt: '#5a4a8a', pants: '#2a2a3a', skin: 'd' }],
  ['glasses', { hairStyle: 'short', hair: '#e8b048', shirt: '#f4f4f8', glasses: true, accent: P.red1, accentStyle: 'tie' }],
  ['shades', { hairStyle: 'swoop', hair: '#8a4a2a', shirt: P.red1, pants: '#3a3a5a', glasses: 'sun' }],
  ['full beard', { hairStyle: 'short', hair: '#7a4a2a', beard: 'full', shirt: '#b8483a', pants: '#3a3a5a', hat: 'beanie', hatColor: '#3a6a4a' }],
  ['goatee', { hairStyle: 'bald', hair: '#3a2a1a', beard: 'goatee', shirt: '#4a4a6a', skin: 'b' }],
  ['old', { hairStyle: 'bald', old: true, shirt: '#8a7aa8', pants: '#5a5a6a', glasses: true, beard: 'stache' }],
  ['old lady', { hairStyle: 'bun', old: true, dress: '#7a5a9a', shirt: '#f4e8d0', scarf: P.pink1 }],
  ['dress', { hairStyle: 'long', hair: '#3a2a1a', dress: true, shirt: P.red1, skin: 'c' }],
  ['apron', { hairStyle: 'bun', hair: '#e8b048', apron: true, shirt: P.teal1, pants: '#4a4a6a' }],
  ['chef', { hairStyle: 'short', hat: 'chef', apron: true, shirt: '#f4f4f8', pants: '#3a3a4a', beard: 'stache' }],
  ['backpack', { hairStyle: 'short', hair: '#e85a3a', kid: true, backpack: P.orange1, shirt: P.blue1, hat: 'cap', hatColor: P.green1 || '#58a84a' }],
  ['hiker', { hairStyle: 'ponytail', hair: '#5a3a2a', backpack: true, hat: 'sunhat', shirt: '#8aa84a', pants: '#8a6a4a' }],
  ['scarf', { hairStyle: 'curly', hair: '#c84a2a', scarf: '#4a8ae8', shirt: '#e8e0c8', coat: true }],
  ['stripes', { hairStyle: 'short', hair: '#5a3a2a', stripes: P.red1, shirt: '#f4f4f8', pants: P.blue0 }],
  ['beret', { hairStyle: 'long', hair: '#2a2a3a', hat: 'beret', hatColor: P.red1, shirt: '#2a2a3a', pants: '#2a2a3a' }],
  ['cowboy', { hairStyle: 'short', hat: 'cowboy', shirt: '#c85a3a', pants: '#3a5a9a', beard: 'stache', accent: '#e8e0c8', accentStyle: 'vest' }],
  ['sunhat', { hairStyle: 'long', hair: '#e8b048', hat: 'sunhat', dress: '#f4a0b0', shirt: '#fff4e0', glasses: 'sun' }],
  ['bike', { hairStyle: 'short', hat: 'bikehelmet', shirt: P.yellow1, pants: '#2a2a3a', glasses: 'sun', skin: 'c' }],
  ['tophat', { hairStyle: 'short', hair: '#2a2a3a', hat: 'tophat', shirt: '#2a2a3a', pants: '#2a2a3a', accent: '#f4f4f8', beard: 'stache' }],
  ['bandana', { hairStyle: 'long', hair: '#5a3a2a', hat: 'bandana', shirt: '#3a3a4a', pants: '#3a4a7a', beard: 'full' }],
  ['visor', { hairStyle: 'ponytail', hair: '#2a1a1a', hat: 'visor', shirt: '#f4f4f8', pants: P.teal0, skin: 'b' }],
  ['headphones', { hairStyle: 'afro', hair: '#3a2a1a', hat: 'headphones', hatColor: P.red1, shirt: P.purple1, skin: 'b' }],
  ['flowers', { hairStyle: 'long', hair: '#c84a2a', hat: 'flowercrown', dress: '#f6e2a0', shirt: '#fff4e0' }],
  ['santa', { hairStyle: 'short', hair: '#f4f4f8', hat: 'santa', beard: 'full', shirt: P.red1, pants: P.red1, shoes: '#2a2a3a', accent: '#2a2a3a', accentStyle: 'vest', old: true }],
  ['hotdog', { costume: 'hotdog', pants: '#4a4a6a' }],
  ['mascot', { costume: 'mascot', shirt: '#3f9a5a' }],
  ['mime', { costume: 'mime' }],
  ['kid hotdog', { costume: 'hotdog', kid: true, skin: 'b' }],
  ['thorne', 'thorne'],
  ['bev ref', { skin: 'b', hair: '#6a3a22', hairStyle: 'bun', shirt: '#7a9a52', pants: '#6a5a3a', shoes: '#4a3022', hat: 'ranger', hatColor: '#a8844a', accent: '#f2d24a', accentStyle: 'badge' }],
  ['mayor johnson', 'mayor_johnson'],
  // Synergy Signal parade mob (corporate mind control gag) and the towel-clad aftermath
  ['synergy mob', { nude: true, glassy: true, hairStyle: 'short', hair: '#5a3a2a' }],
  ['mob old', { nude: true, glassy: true, old: true, beard: 'full', hairStyle: 'bald', skin: 'b' }],
  ['mob lanyard', { nude: true, glassy: true, hairStyle: 'swoop', hair: '#8a5a32', accent: '#4a8ae8', accentStyle: 'tie', glasses: true, skin: 'c' }],
  ['mob hair', { nude: true, glassy: true, hairStyle: 'afro', hair: '#2a1a1a', skin: 'b', hat: 'headphones' }],
  ['towel', { towel: true, hairStyle: 'curly', hair: '#c84a2a', skin: 'c' }],
  ['towel pink', { towel: P.pink2, hairStyle: 'long', hair: '#e8b048', old: true }],
  ['kid towel', { nude: true, kid: true, hairStyle: 'pigtails', hair: '#3a2a1a', towel: P.blue2 }],
];
export const WALK_SEQ = ['a', 'pass', 'b', 'pass'];

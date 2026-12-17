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

// look: {skin, hair, hairStyle, shirt, pants, shoes, hat, hatColor, kid, coat, accent, accentStyle}
export const SKINS = {
  a: [P.skin1, P.skin0], b: [P.skinB1, P.skinB0], c: [P.skinC1, P.skinC0], d: ['#f8d0b0', '#d8a07c'],
};
export function humanSprite(look) {
  const key = 'h:' + JSON.stringify(look);
  if (cache.has(key)) return cache.get(key);
  const [s, S] = SKINS[look.skin || 'a'];
  const shirt = look.shirt || P.blue1, pants = look.pants || '#4a4a6a';
  const colors = {
    s, S, E: P.ink, k: P.ink,
    h: look.hair || '#5a3a2a', H: darken(look.hair || '#5a3a2a', 0.3),
    t: shirt, T: darken(shirt, 0.22), p: pants, P: darken(pants, 0.25), e: look.shoes || '#3a2a3a',
    c: look.hatColor || P.red1, C: darken(look.hatColor || P.red1, 0.25), b: darken(look.hatColor || P.red1, 0.12),
    Y: P.yellow1, w: '#ffffff', o: P.ink,
    x: look.accent || P.yellow1, X: darken(look.accent || P.yellow1, 0.25),
  };
  const head = HEADS[look.hairStyle || 'short'];
  const hat = look.hat ? HATS[look.hat] : null;
  const dirSprite = (dir) => {
    let headRows = head[dir].slice();
    if (hat) {
      headRows = headRows.map((r, i) => {
        if (i >= hat[dir].length) return r;
        const hr = hat[dir][i];
        let out = '';
        for (let x = 0; x < 14; x++) out += (hr[x] && hr[x] !== '.') ? hr[x] : (i < 2 ? '.' : r[x]);
        return out;
      });
    }
    let body = HUMAN_BODY[dir].slice();
    const feet = HUMAN_FEET[dir];
    if (look.coat) body = body.map((r, i) => i >= 6 && i <= 8 ? r.replace(/p/g, 't').replace(/P/g, 'T') : r);
    if (look.accent && dir !== 'up') {
      body = body.map((r, i) => {
        if (i < 1 || i > 5) return r;
        const a = r.split('');
        if (dir === 'down') {
          if (look.accentStyle === 'vest') { a[4] = 'x'; a[9] = 'x'; }
          else if (look.accentStyle === 'badge') { if (i === 2) a[9] = 'x'; }
          else a[7] = i === 1 ? 'x' : (i < 5 ? 'X' : a[7]);
        } else if (look.accentStyle === 'vest') a[6] = 'x';
        return a.join('');
      });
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

// Workbench sample looks (view=cast): [label, look]
export const CAST_SAMPLES = [
  ['plain', { hairStyle: 'short', shirt: P.blue1 }],
];
export const WALK_SEQ = ['a', 'pass', 'b', 'pass'];

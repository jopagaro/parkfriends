// Living-object / character-scale critter NPCs (see ../critters.js for the format).
// Frames face RIGHT. These are NPC characters: ~16-20px tall content, with faces.
// Hard objects: lunchbox, frisbee, keys, sunglasses, homework, bucket hat,
// yo-yo, rubber duck. Flat fills (light + shade per material, light from the
// upper-left), 'o' ink only where parts meet, 'k' eyes, auto ink outline.

// ---- small row helpers (frames are plain row arrays)
const W = rows => Math.max(...rows.map(r => r.length));
const pad = rows => { const w = W(rows); return rows.map(r => r.padEnd(w, '.')); };
// add n blank rows under the art (the frame is bottom-aligned, so the art rises n px)
const raise = (rows, n = 1) => pad(rows.concat(Array(n).fill('.')));
// shift rows [from..to] right by dx (dx<0 = left), keeping width
const shiftRows = (rows, from, to, dx) => pad(rows).map((r, i) => {
  if (i < from || i > to) return r;
  return dx > 0 ? ('.'.repeat(dx) + r).slice(0, r.length) : (r.slice(-dx) + '.'.repeat(-dx));
});
// replace rows by index
const swap = (rows, map) => rows.map((r, i) => (i in map ? map[i] : r));

const LEGS = '#4e4a62';

// ------------------------------------------------------------ lunchbox (Lou's; dented, hums)
const LUNCH_A = [
  '....GGGGGG....',
  '....G....g....',
  '..AAAAAAAAAAB.',
  '.BAAAAAAAAAABB',
  'AAAAAAAAAAAABB',
  'ooooooYYoooooo',
  'AAAAAAyyAAAABB',
  'AAAAAAAAAAAABB',
  'AAAAAwkAAwkABB',
  'AAAAAAAAAAAABB',
  'AAAAAAAooAAABB',
  'AWWAAAAAAAAABB',
  'AWRAAAAAAAAABB',
  'BBBBBBBBBBBBBB',
  '..LL......LL..',
  '..LL......LL..',
];
const LUNCH_NOTE = [
  '............YY',
  '............Y.',
  '...........YY.',
];
const LUNCH_B = pad(LUNCH_NOTE.concat(swap(LUNCH_A, { 10: 'AAAAAAAoAAAABB' }).slice(0, 14), ['..LL......LL..', '..LL......LL..', '..LL......LL..']));

// ------------------------------------------------------------ frisbee (Disco; a flying disc, hovering)
// Seen tilted toward the viewer: highlight arc on the rim, a big face on the
// top face, darker rim band + underside. No legs: Disco is mid-flight (blank rows keep it hovering).
const FRIS_DISC = [
  '....HHHAAAAA....',
  '..HHAAAAAAAAAA..',
  '.HAAkAAAAAAkAAA.',
  'AAAAkAAAAAAkAAAB',
  'AAAAAAoAAoAAAAAB',
  '.BAAAAAooAAAAABB',
  '..BBBBBBBBBBBBB.',
  '...CCCCCCCCCCC..',
]
const FRIS_A = [...FRIS_DISC, '................', '................', '................'];
// B: floats 1px higher
const FRIS_B = [...FRIS_DISC, '................', '................', '................', '................'];

// ------------------------------------------------------------ keys (Car Keys; ring head)
const KEYS_A = [
  '.....GGGG.....',
  '....G....g....',
  '....G....g....',
  '..SS.GggG.RR..',
  '.SSSSYYYYYRRr.',
  '.SsSYYYYYYYRr.',
  '..SYYwkYwkYRr.',
  '..SYYYYYYYyRr.',
  '.SS.YYYooYyRr.',
  '.S...YYYYy.rr.',
  'SS....YYy.....',
  'S.....YYyy....',
  '......YYy.....',
  '......YYyy....',
  '......YYy.....',
  '.....LL.LL....',
  '.....L...L....',
];
const KEYS_B = swap(KEYS_A, { 15: '.....LL.LL....', 16: '......L..L....' });

// ------------------------------------------------------------ sunglasses (Shades; standing on the arms)
const SHADES_A = [
  'FFFFFFFFFFFFFFFF',
  'FLwwLLLFFLwwLLLf',
  'FLwLLLLf.FLwLLLf',
  'FLLLLLLf.fLLLLLf',
  'FLLLLLlf.fLLLLlf',
  '.fLLLlf...fLLlf.',
  '..fff.......ff..',
  '.F............f.',
  '.F............f.',
  '.F............f.',
  '.F............f.',
  '.F............f.',
  'FF...........ff.',
];
const SHADES_B = swap(SHADES_A, {
  1: 'FLLwwLLFFLLwwLLf', 2: 'FLLwLLLf.FLLwLLf',
  11: '.F............f.', 12: 'FF............ff',
});

// ------------------------------------------------------------ homework (stapled, crumpled, B-)
const HW_A = [
  '.GWWWWWWWV...',
  'WGWWWWWWWVV..',
  'WWWWWWWWWVVV.',
  'WbbbbRRbbbbVV',
  'WWWWWRWRWWWWV',
  'WbbbbRRbRbbbV',
  'WWWWWRWRWWWWV',
  'WbbbbRRbbbbbV',
  'WWWWWWWWWWWWV',
  'WWWWkWWWkWWWV',
  'WbbbbbbbbbbbV',
  'WWWWWWooWWWWV',
  'WbbbbbbbbbbbV',
  'WWWWWWWWWWWWV',
  'WWWWWWWWWWWVV',
  'VWW.VWW.VWWV.',
  'V...V...V....',
];
const HW_B = swap(HW_A, {
  15: '.VWW.VWW.VWV.',
  16: '.V...V...V...',
});

// ------------------------------------------------------------ bucket hat (face on the band)
const HAT_A = [
  '.....AAAAA......',
  '....AAAAAAAB....',
  '...AAAAAAAAAB...',
  '...AAAAAAAAAB...',
  '...ooooooooooo..',
  '...WWWWWWWWWV...',
  '...WWWkWWkWWV...',
  '...WWWWWWWWWV...',
  '...WWWWWooWWV...',
  '...ooooooooooo..',
  '.AAAAAAAAAAAAAB.',
  'AAAAAAAAAAAAAABB',
  'BB...........BB.',
  '....LL....LL....',
  '....LL....LL....',
];
const HAT_B = swap(HAT_A, { 12: 'B.............BB', 13: '....LL....LL....', 14: '.....LL..LL.....' });

// ------------------------------------------------------------ yo-yo (bobs on its string)
const YOYO_TOP = ['....SSS....', '....S.S....', '....SSS....'];
const YOYO_DISC = [
  '...AAAAA...',
  '.AAAAAAAAB.',
  '.AwHHHHHBB.',
  'AwHHHHHHHBB',
  'AAHHkHHkHBB',
  'AAHHHHHHHBB',
  'AAHHHooHHBB',
  'AAHHHHHHhBB',
  '.AAhhhhhBB.',
  '.ABBBBBBBB.',
  '...BBBBB...',
];
const YOYO_A = pad(YOYO_TOP.concat(['.....S.....', '.....S.....', '.....S.....', '.....S.....'], YOYO_DISC));
const YOYO_B = raise(pad(YOYO_TOP.concat(['.....S.....', '.....S.....', '.....S.....'], YOYO_DISC)), 1);

// ------------------------------------------------------------ rubber duck (3/4 head, two eyes)
const DUCK_A = [
  '........YYYYY...',
  '.......YYYYYYY..',
  '......YYYYYYYYY.',
  '......YYwkYYwkY.',
  '......YYYYNNNYY.',
  '......YYYNNNNNNn',
  '.......YYYnnnnn.',
  'Y.......YYYYYy..',
  'YY....YYYYYYYYy.',
  'YYYYYYYYYYYYYYy.',
  'YYYYYYYYYYYYYYy.',
  'YYYYYYYYYYYYYyy.',
  '.yYYYYYYYYYYyy..',
  '..yyyyyyyyyyy...',
];
const DUCK_B = swap(shiftRows(DUCK_A, 0, 6, 1), { 7: '........YYYYYYy.', 0: '.........YYYYY..' });

export const OBJECTS_HARD = {
  lunchbox: {
    colors: { A: '#5aa4e8', B: '#3a6ab8', G: '#b4b2c8', g: '#7c7a96', Y: '#f2d24a', y: '#c89a28',
      W: '#fffdf4', R: '#e8484e', L: LEGS },
    ow: [pad(LUNCH_A), LUNCH_B],
  },
  frisbee: {
    colors: { A: '#f478bc', B: '#c8408e', C: '#86205e', H: '#ffc4e2' },
    ow: [FRIS_A, FRIS_B],
  },
  keys: {
    colors: { G: '#dcdae6', g: '#8a88a6', Y: '#f2d24a', y: '#c89a28', S: '#b4b2c8', s: '#7c7a96',
      R: '#d84850', r: '#9c2c3c', L: LEGS },
    ow: [KEYS_A, KEYS_B],
  },
  sunglasses: {
    colors: { F: '#ec7aa8', f: '#b84a7a', L: '#3a3a6a', l: '#6a78c8' },
    ow: [SHADES_A, SHADES_B],
  },
  homework: {
    colors: { W: '#fbfaf2', V: '#d4d2e2', b: '#9ad0f4', R: '#e8484e', G: '#8a88a6' },
    ow: [HW_A, HW_B],
  },
  bucket_hat: {
    colors: { A: '#b8b868', B: '#868a44', W: '#f6ecc8', V: '#d8c898', L: LEGS },
    ow: [HAT_A, HAT_B],
  },
  yoyo: {
    colors: { A: '#e8484e', B: '#a8283c', S: '#fffdf4', H: '#fff4e0', h: '#e0c4a0' },
    ow: [YOYO_A, YOYO_B],
  },
  rubberduck: {
    colors: { Y: '#f8d838', y: '#d0a020', N: '#f08a3a', n: '#c05a28' },
    ow: [DUCK_A, DUCK_B],
  },
};

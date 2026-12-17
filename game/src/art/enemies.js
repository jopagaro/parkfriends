// Enemy sprites: hand-authored ASCII pixel art, one module per zone under
// ./enemies/. Same recipe as the party sprites in characters.js: flat fills,
// a couple of shades per material lit from the upper-left, interior ink
// lines where parts meet, and an automatic dark ink outline.
//
// Each zone module exports an object of defs:
//   id: {
//     colors: { A: '#hex', ... },   // merged over kit.BASE (o/k ink, w white, # black)
//     ow: [rowsA, rowsB],           // overworld walk/bob frames, facing RIGHT
//     battle: rows,                 // front-facing battle portrait
//     owColors?, battleColors?,     // optional per-mode color overrides
//   }
//
// API
//   overworldSprite(id) -> { frames:[A,B], flipped:[A',B'], w, h }
//   battleSprite(id)    -> { canvas, w, h }
//   ENEMY_ART_IDS       -> every supported id
import { PixelCanvas, flipCanvas } from '../core/gfx.js';
import { P } from './palette.js';
import { BASE } from './enemies/kit.js';
import { PARK } from './enemies/park.js';
import { SUBURB } from './enemies/suburb.js';
import { CITY } from './enemies/city.js';
import { CONSTRUCTION } from './enemies/construction.js';
import { OFFICE } from './enemies/office.js';
import { UNDERGROUND } from './enemies/underground.js';
import { CITY_BOSSES } from './enemies/city_bosses.js';
import { UNDERGROUND_BOSSES } from './enemies/underground_bosses.js';
import { PARK_GEESE } from './enemies/park_geese.js';
import { PARK_CRITTERS } from './enemies/park_critters.js';
import { PARK_CHIEF } from './enemies/park_chief.js';
import { BONUS_OGOOSE } from './enemies/bonus_ogoose.js';
import { BONUS_GATOR } from './enemies/bonus_gator.js';
import { BONUS_MULLIGAN } from './enemies/bonus_mulligan.js';
import { VILLAIN_MEATLOAF } from './enemies/villain_meatloaf.js';
import { VILLAIN_THORNE } from './enemies/villain_thorne.js';
import { VILLAIN_MAYOR } from './enemies/villain_mayor.js';
import { VILLAIN_SAMPLE } from './enemies/villain_sample.js';
import { VILLAIN_BRINE } from './enemies/villain_brine.js';
import { PARADE_SYNCED } from './enemies/parade_synced.js';
import { PARADE_DALE } from './enemies/parade_dale.js';

export const ENEMY_ZONES = {
  park: { ...PARK, ...PARK_GEESE, ...PARK_CRITTERS, ...PARK_CHIEF }, suburb: SUBURB, city: { ...CITY, ...CITY_BOSSES }, construction: CONSTRUCTION,
  office: OFFICE, underground: { ...UNDERGROUND, ...UNDERGROUND_BOSSES },
  // sub-groups for focused review
  city_bosses: CITY_BOSSES, underground_bosses: UNDERGROUND_BOSSES,
  villains: { ...VILLAIN_MEATLOAF, ...VILLAIN_THORNE, ...VILLAIN_MAYOR, ...VILLAIN_SAMPLE, ...VILLAIN_BRINE },
  villain_meatloaf: VILLAIN_MEATLOAF, villain_thorne: VILLAIN_THORNE, villain_mayor: VILLAIN_MAYOR, villain_sample: VILLAIN_SAMPLE, villain_brine: VILLAIN_BRINE,
  parade: { ...PARADE_SYNCED, ...PARADE_DALE }, parade_synced: PARADE_SYNCED, parade_dale: PARADE_DALE,
  bonus: { ...BONUS_OGOOSE, ...BONUS_GATOR, ...BONUS_MULLIGAN }, bonus_mulligan: BONUS_MULLIGAN, bonus_ogoose: BONUS_OGOOSE, bonus_gator: BONUS_GATOR,
  park_geese: PARK_GEESE, park_critters: PARK_CRITTERS, park_chief: PARK_CHIEF,
};
const DEFS = Object.assign({}, VILLAIN_MEATLOAF, VILLAIN_THORNE, VILLAIN_MAYOR, VILLAIN_SAMPLE, VILLAIN_BRINE, PARADE_SYNCED, PARADE_DALE, BONUS_OGOOSE, BONUS_GATOR, BONUS_MULLIGAN, PARK, PARK_GEESE, PARK_CRITTERS, PARK_CHIEF, SUBURB, CITY, CITY_BOSSES, CONSTRUCTION, OFFICE, UNDERGROUND, UNDERGROUND_BOSSES);

export const ENEMY_ART_IDS = Object.keys(DEFS);

// Generic "?" blob for ids nobody drew yet.
const UNKNOWN = {
  colors: { A: '#c8b8e8', B: '#9a88c8', C: '#6e5aa0', Q: '#fffdf4' },
  ow: [[
    '....AAAA....',
    '..AAAAAAAB..',
    '.AAAQQQAABB.',
    '.AAQAAAQABB.',
    'AAAAAAQAABBC',
    'AAAAAQAAABBC',
    'BAAAAQAAABCC',
    'BBAAAAAABBCC',
    '.BBBAQBBBCC.',
    '..CCCCCCCC..',
  ]],
  battle: [
    '........AAAAAAAA........',
    '.....AAAAAAAAAAAAAB.....',
    '....AAAAAAAAAAAAAAABB...',
    '...AAAAAQQQQQQAAAAABB...',
    '..AAAAAQQAAAAQQAAAABBB..',
    '..AAAAAQQAAAAQQAAAABBB..',
    '.AAAAAAAAAAAAQQAAAABBBB.',
    '.AAAAAAAAAAAQQAAAAABBBB.',
    'AAAAAAAAAAAQQAAAAAABBBBC',
    'AAAAAAAAAAQQAAAAAAABBBBC',
    'AAAAAAAAAAQQAAAAAABBBBCC',
    'BAAAAAAAAAAAAAAAAABBBBCC',
    'BAAAAAAAAAQQAAAAABBBBCCC',
    'BBAAAAAAAAQQAAAABBBBBCCC',
    '.BBBAAAAAAAAAABBBBBBCCC.',
    '..BBBBBBBBBBBBBBBBCCCC..',
    '....CCCCCCCCCCCCCCCC....',
  ],
};

function normalize(rows) {
  const w = Math.max(...rows.map(r => r.length));
  return rows.map(r => r.padEnd(w, '.'));
}

// Paint rows into a canvas of (w+2)x(h+2), bottom-aligned, then outline.
function paint(rows, colors, W, H) {
  const pc = new PixelCanvas(W + 2, H + 2);
  pc.ascii(rows, colors, 1, 1 + H - rows.length);
  pc.outline(P.ink);
  return pc.toCanvas();
}

const owCache = new Map(), btCache = new Map();

function defOf(id) { return DEFS[id] || UNKNOWN; }

export function overworldSprite(id) {
  if (owCache.has(id)) return owCache.get(id);
  const d = defOf(id);
  const colors = { ...BASE, ...d.colors, ...(d.owColors || {}) };
  let frames = (d.ow && d.ow.length ? d.ow : UNKNOWN.ow).map(normalize);
  if (frames.length === 1) frames = [frames[0], frames[0]];
  const W = Math.max(...frames.map(f => f[0].length)), H = Math.max(...frames.map(f => f.length));
  const out = frames.slice(0, 2).map(f => paint(f, colors, W, H));
  const res = { frames: out, flipped: out.map(flipCanvas), w: W + 2, h: H + 2 };
  owCache.set(id, res);
  return res;
}

export function battleSprite(id) {
  if (btCache.has(id)) return btCache.get(id);
  const d = defOf(id);
  const colors = { ...BASE, ...d.colors, ...(d.battleColors || {}) };
  const rows = normalize(d.battle || UNKNOWN.battle);
  const canvas = paint(rows, colors, rows[0].length, rows.length);
  const res = { canvas, w: canvas.width, h: canvas.height };
  btCache.set(id, res);
  return res;
}

// Dev aid for the workbench: lists unknown color letters and ragged rows.
export function enemyArtIssues(id) {
  const d = DEFS[id];
  if (!d) return ['missing def'];
  const issues = [];
  const check = (rows, colors, label) => {
    if (!rows) { issues.push(label + ': missing'); return; }
    const w = rows[0].length;
    rows.forEach((r, i) => { if (r.length !== w) issues.push(`${label} row ${i} len ${r.length}!=${w}`); });
    const bad = new Set();
    for (const r of rows) for (const ch of r) if (ch !== '.' && ch !== ' ' && !(ch in colors)) bad.add(ch);
    if (bad.size) issues.push(`${label} unknown: ${[...bad].join('')}`);
  };
  const oc = { ...BASE, ...d.colors, ...(d.owColors || {}) };
  const bc = { ...BASE, ...d.colors, ...(d.battleColors || {}) };
  (d.ow || []).forEach((f, i) => check(f, oc, 'ow' + i));
  if (!d.ow || d.ow.length < 2) issues.push('ow needs 2 frames');
  check(d.battle, bc, 'battle');
  return issues;
}

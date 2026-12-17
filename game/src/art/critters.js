// Ambient (non-enemy) critter sprites for NPCs: ducks, squirrels, dogs, etc.
// Same recipe as the party/human sprites in characters.js: flat ASCII fills,
// 2-3 tones per material, interior ink lines ('o'), automatic ink outline.
//
// Def modules live in ./critters/ and export an object of defs:
//   id: {
//     colors: { A: '#hex', ... },   // merged over BASE (o/k ink, w white, # black)
//     ow: [rowsA, rowsB],           // two idle/walk frames, facing RIGHT
//   }
// Rows may be ragged/differently tall; frames are bottom-aligned on a shared canvas.
//
// API
//   critterSprite(id) -> { frames:[A,B], flipped:[A',B'], w, h }   (same shape as enemies.js overworldSprite)
//   CRITTER_IDS       -> every supported id
//   critterArtIssues(id) -> [] or a list of problems (workbench aid)
// Overworld use: m.npc(id, x, y, { critter: 'duck', wander: 2, talk })
import { PixelCanvas, flipCanvas } from '../core/gfx.js';
import { P } from './palette.js';
import { GROUND } from './critters/ground.js';
import { SKY_WATER } from './critters/sky_water.js';
import { OBJECTS_SOFT } from './critters/objects_soft.js';
import { OBJECTS_HARD } from './critters/objects_hard.js';

const BASE = { o: P.ink, k: P.ink, w: '#ffffff', '#': '#1a1224' };
const DEFS = Object.assign({}, GROUND, SKY_WATER, OBJECTS_SOFT, OBJECTS_HARD);
export const CRITTER_IDS = Object.keys(DEFS);

// "?" fallback for unknown ids (small gray blob)
const UNKNOWN = {
  colors: { A: '#c8b8e8', B: '#9a88c8' },
  ow: [['.AAAA.', 'AAwAAA', 'AAAAwB', 'AAAwAB', '.BBBB.'], ['.AAAA.', 'AAwAAA', 'AAAAwB', 'AAAwAB', '.BBBB.']],
};

function normalize(rows) {
  const w = Math.max(...rows.map(r => r.length));
  return rows.map(r => r.padEnd(w, '.'));
}
function paint(rows, colors, W, H) {
  const pc = new PixelCanvas(W + 2, H + 2);
  pc.ascii(rows, colors, 1, 1 + H - rows.length);
  pc.outline(P.ink);
  return pc.toCanvas();
}

const cache = new Map();
export function critterSprite(id) {
  if (cache.has(id)) return cache.get(id);
  const d = DEFS[id] || UNKNOWN;
  const colors = { ...BASE, ...d.colors };
  let frames = (d.ow && d.ow.length ? d.ow : UNKNOWN.ow).map(normalize);
  if (frames.length === 1) frames = [frames[0], frames[0]];
  const W = Math.max(...frames.map(f => f[0].length)), H = Math.max(...frames.map(f => f.length));
  const out = frames.slice(0, 2).map(f => paint(f, colors, W, H));
  const res = { frames: out, flipped: out.map(flipCanvas), w: W + 2, h: H + 2 };
  cache.set(id, res);
  return res;
}

export function critterArtIssues(id) {
  const d = DEFS[id];
  if (!d) return ['missing def'];
  const issues = [];
  const colors = { ...BASE, ...d.colors };
  (d.ow || []).forEach((rows, fi) => {
    const w = rows[0].length;
    rows.forEach((r, i) => { if (r.length !== w) issues.push(`ow${fi} row ${i} len ${r.length}!=${w}`); });
    const bad = new Set();
    for (const r of rows) for (const ch of r) if (ch !== '.' && ch !== ' ' && !(ch in colors)) bad.add(ch);
    if (bad.size) issues.push(`ow${fi} unknown: ${[...bad].join('')}`);
  });
  if (!d.ow || d.ow.length < 2) issues.push('ow needs 2 frames');
  return issues;
}

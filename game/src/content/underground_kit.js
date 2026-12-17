// Shared helpers for the Underground + Parade content (Chapter 8 / Epilogue).
import { PROP_NAMES } from '../art/props.js';
import { ENEMY_ART_IDS, ENEMY_ZONES } from '../art/enemies.js';
import { ENEMIES, ENCOUNTERS } from '../game/data/registry.js';
import * as CHARS from '../art/characters.js';
const NAMED = CHARS.NAMED_LOOKS || {};

export const hasProp = n => PROP_NAMES.includes(n);
// place the first prop name that exists; never crash on a missing prop
export function P(m, names, x, y, o = {}) {
  for (const n of [].concat(names)) if (hasProp(n)) return m.prop(n, x, y, o);
  return null;
}
// overworld art for critters: first id that has art, else the first id (engine draws a "?" blob)
// character-scale critter art first (Lost & Found objects, worms, moles...), then battle art
const CRITTER_IDS = await import('../art/critters.js').then(m => m.CRITTER_IDS || []).catch(() => []);
export function art(...ids) {
  for (const id of ids) if (CRITTER_IDS.includes(id)) return { critter: id, enemyArt: ENEMY_ART_IDS.includes(id) ? id : undefined };
  for (const id of ids) if (ENEMY_ART_IDS.includes(id)) return { enemyArt: id };
  return { enemyArt: ids[0] };
}
// bench that looks like a root if a root bench prop exists
export function rootBench(m, x, y) {
  if (hasProp('rootbench')) {
    m.prop('rootbench', x, y);
    m.check(x, y, null);
    m.checks[m.checks.length - 1].kind = 'bench';
  } else m.bench(x, y);
}
export const GLOWC = ['#6af0d0', '#8ad0ff', '#c89aff', '#f0a0e0'];
const GLOW2 = ['#3ec8bc', '#a678e8', '#6ab8f0', '#e878c8'];
export function shroom(m, x, y, k = 0, light = true) {
  const c = GLOWC[k % GLOWC.length];
  P(m, ['glowshroom', 'mushroom'], x, y, { glow: true, color: c, colors: [GLOW2[k % 4], GLOW2[(k + 1) % 4]], seed: (x * 7 + y * 13 + k) >>> 0, solid: false });
  if (light) m.light(x, y, 30, c);
}
export function crystal(m, x, y, k = 0, light = true) {
  const c = ['#8ad8ff', '#c8a0ff', '#7af0c0'][k % 3];
  P(m, ['crystal', 'rock'], x, y, { color: c, dark: true });
  if (light) m.light(x, y, 34, c);
}
export const stalag = (m, x, y, o = {}) => P(m, ['stalagmite', 'rock'], x, y, { dark: true, ...o });
export const rootProp = (m, x, y, o = {}) => P(m, ['root', 'rootcurl', 'stump'], x, y, o);
export const worklight = (m, x, y) => { P(m, ['worklight', 'streetlight', 'lamp'], x, y, { lit: true }); m.light(x, y - 1, 52, '#fff0c0'); };
export const cone = (m, x, y) => P(m, ['traffic_cone', 'cone', 'barrel_orange'], x, y);
// a generic "examine" with a prop
export function thing(m, names, x, y, script, o = {}) { P(m, names, x, y, o); m.check(x, y, script); }

// party voices (ch8 party is everyone)
export const S = 'Shelly', H = 'Hazel', K = 'Spike', I = 'Pip', Q = 'Quack', PARK = 'The Park';
export const ROOT = s => s.flag('under.humA') && s.flag('under.humB') && s.flag('under.humC');
export const CLAIMS = s => ['lf.mittens', 'lf.kite', 'lf.buttons'].filter(f => s.flag(f)).length;


// human looks shared by the underground + parade (kept consistent with other regions' kits)
export const LOOK = {
  victor: { skin: 'a', hair: '#e8e8e8', hairStyle: 'short', shirt: '#2a2a3a', pants: '#2a2a3a', coat: true, accent: '#c8a040', accentStyle: 'tie' },
  victorGarden: { skin: 'a', hair: '#e8e8e8', hairStyle: 'short', shirt: '#6a9a5a', pants: '#7a6a4a', hat: 'cap', hatColor: '#4a7a3a', accent: '#f2d24a', accentStyle: 'vest' },
  dale: { skin: 'a', hair: '#9a8a7a', hairStyle: 'bald', shirt: '#f2d24a', pants: '#3a3a48', accent: '#e84a8a', accentStyle: 'badge' },
  plumb: { skin: 'a', hair: '#c8b8e0', hairStyle: 'bun', shirt: '#f6f6fa', coat: true, pants: '#7a5aa8', accent: '#b48ad8', accentStyle: 'tie', shoes: '#4a3a5a' },
  bev: { hat: 'ranger', hatColor: '#6a8a4a', shirt: '#8aa060', hairStyle: 'bun', hair: '#8a5a3a' },
  grumble: { skin: 'a', hair: '#3a2a1a', hairStyle: 'short', shirt: '#f28a3a', pants: '#d8c8a0', accent: '#4ac87a', accentStyle: 'vest' },
  rex: { skin: 'c', hair: '#3a2418', hairStyle: 'short', shirt: '#4a6ab0', pants: '#3a3a48', shoes: '#5a3a22', hat: 'cap', hatColor: '#f4f4f0' },
  brayden: { skin: 'a', hair: '#e8c868', hairStyle: 'short', shirt: '#f4f4f4', pants: '#4a4a5a', accent: '#5aa0e0', accentStyle: 'tie' },
  mackenzie: { skin: 'd', hair: '#c89a5a', hairStyle: 'wild', hat: 'hardhat', hatColor: '#f2c230', shirt: '#e8742a', pants: '#3a4a6a', accent: '#f4f08a', accentStyle: 'vest' },
  worker: { skin: 'b', hair: '#2a1a10', hat: 'hardhat', hatColor: '#f2a83a', shirt: '#f28a3a', pants: '#3a4a6a' },
  teacher: { skin: 'b', hair: '#2a1a10', hairStyle: 'bun', shirt: '#4ab8a8', pants: '#5a3a8a', accent: '#f2d24a', accentStyle: 'badge' },
  kidA: { skin: 'b', hair: '#2a1a10', shirt: '#f2c43a', pants: '#4a6aa0', kid: true },
  kidB: { skin: 'a', hair: '#c8803a', hairStyle: 'long', shirt: '#e85a8a', pants: '#3a4a6a', kid: true },
  kidC: { skin: 'c', hair: '#1a1210', hairStyle: 'wild', shirt: '#5ac85a', pants: '#3a3a5a', kid: true, hat: 'cap', hatColor: '#4a7ae8' },
  kidD: { skin: 'd', hair: '#e8c868', shirt: '#7a5ae8', pants: '#2ac8c8', kid: true },
  tuba: { skin: 'a', hair: '#c8603a', hairStyle: 'long', shirt: '#f2d24a', pants: '#3a3a5a', hat: 'cap', hatColor: '#e84a52' },
  drummer: { skin: 'c', hair: '#1a1a1a', hairStyle: 'short', shirt: '#e84a52', pants: '#f4f4f4', hat: 'cap', hatColor: '#f4f4f4' },
  trumpet: { skin: 'b', hair: '#3a2418', hairStyle: 'bun', shirt: '#4a7ae8', pants: '#f4f4f4', hat: 'cap', hatColor: '#f2d24a' },
  vendor: { skin: 'b', hair: '#1a1a1a', shirt: '#f4ece0', pants: '#3a3a4a', hat: 'chef', hatColor: '#ffffff' },
  candy: { skin: 'd', hair: '#f4a6c4', hairStyle: 'wild', shirt: '#f4a6c4', pants: '#7ad0f0', accent: '#ffffff', accentStyle: 'vest' },
  painter: { skin: 'c', hair: '#e84a8a', hairStyle: 'wild', shirt: '#7a5ae8', pants: '#2ac8c8', accent: '#f2d24a', accentStyle: 'vest' },
  oldlady: { skin: 'a', hair: '#e8e8f0', hairStyle: 'bun', shirt: '#b87ab0', pants: '#6a5a8a', coat: true },
  oldman: { skin: 'c', hair: '#d8d8d8', hairStyle: 'bald', shirt: '#7a6a4a', pants: '#4a4a3a', accent: '#c8443a', accentStyle: 'tie' },
  judge: { skin: 'a', hair: '#e8e8f0', hairStyle: 'short', shirt: '#2a2a3a', pants: '#2a2a3a', coat: true, accent: '#4a7ae8', accentStyle: 'tie' },
  hoa: { skin: 'a', hair: '#f2d8a0', hairStyle: 'bun', shirt: '#f4c8d8', pants: '#f4f4f4', accent: '#e84a8a', accentStyle: 'badge' },
  mayor: { skin: 'c', hair: '#c8c8c8', hairStyle: 'short', shirt: '#2a3a5a', pants: '#2a3a5a', coat: true, accent: '#e84a52', accentStyle: 'tie' },
  couple1: { skin: 'b', hair: '#3a2418', hairStyle: 'long', shirt: '#e84a52', pants: '#3a3a5a' },
  couple2: { skin: 'a', hair: '#5a3a2a', hairStyle: 'short', shirt: '#f2d24a', pants: '#4a6aa0' },
  jogger: { skin: 'd', hair: '#e8c868', hairStyle: 'bun', shirt: '#4ac87a', pants: '#2a2a3a' },
  mime: { skin: 'd', hair: '#1a1a1a', shirt: '#f4f4f4', pants: '#1a1a1a', hat: 'beanie', hatColor: '#1a1a1a', accent: '#e84a52', accentStyle: 'tie' },
  busker: { skin: 'c', hair: '#2a1a12', hairStyle: 'wild', shirt: '#5a8a5a', pants: '#3a3a5a', accent: '#c88a4e', accentStyle: 'vest' },
  dj: { skin: 'b', hair: '#1a1210', hairStyle: 'wild', shirt: '#2a2a3a', pants: '#2a2a3a', hat: 'beanie', hatColor: '#e84a8a', accent: '#6ad4ff', accentStyle: 'tie' },
  marisol: { skin: 'b', hair: '#2a1a14', hairStyle: 'bun', hat: 'cap', hatColor: '#2a3a6a', shirt: '#3a4a7a', pants: '#2a2a3a', accent: '#e8c040', accentStyle: 'badge' },
  // the Bellwether Heights deal (docs/STORY.md); looks match city_ch5 / park_common where those exist
  thorne: NAMED.thorne || { skin: 'a', hair: '#6a4a2a', hairStyle: 'short', hat: 'ranger', hatColor: '#a8844a', shirt: '#c8b080', pants: '#5a6a3a', shoes: '#3a2a1a', glasses: 'sun', beard: 'stache', accent: '#f2c230', accentStyle: 'badge' },
  johnson: NAMED.mayor_johnson || { skin: 'a', hair: '#d8d8e4', hairStyle: 'swoop', shirt: '#24305a', pants: '#24305a', coat: true, accent: '#d8303c', accentStyle: 'tie' },
  ashby: { skin: 'c', hair: '#2a1a10', hairStyle: 'bun', shirt: '#7a3a5a', pants: '#3a2a3a', accent: '#f2d24a', accentStyle: 'badge' },
  rexGarden: { skin: 'c', hair: '#3a2418', hairStyle: 'short', hat: 'sunhat', hatColor: '#e8d088', shirt: '#4a6ab0', pants: '#3a3a48', shoes: '#5a3a22', apron: '#4a8a4a' },
  clubA: { skin: 'a', hair: '#e8e8f0', hairStyle: 'bun', old: true, shirt: '#e8a0b8', pants: '#6a5a8a', apron: '#4a8a4a', hat: 'sunhat', hatColor: '#f4e0a0' },
  clubB: { skin: 'b', hair: '#d8d8d8', hairStyle: 'bald', old: true, shirt: '#8aa060', pants: '#5a4a3a', apron: '#4a8a4a', beard: 'stache' },
};
// overworld art for a named villain: the art team's named human look (characters.js NAMED_LOOKS), else a drawn
// enemy sprite with overworld frames, else our cast look
const owFrames = id => { for (const z of Object.values(ENEMY_ZONES)) if (z && z[id]) return z[id].ow; return null; };
export function villain(enemyId, look, named = enemyId) {
  if (NAMED[named]) return { look: NAMED[named] };
  for (const id of [ENEMIES[enemyId]?.art, enemyId].filter(Boolean)) { const ow = owFrames(id); if (ow && ow.length) return { enemyArt: id }; }
  return { look };
}
// battle spec for a boss: its encounter / enemy id if the data exists, else a stand-in so the story never stalls
export const bossSpec = (id, fallback) => (ENCOUNTERS[id] || ENEMIES[id]) ? id : fallback;

// ---------------------------------------------------------------- organic cave helpers
import { T as TT } from '../art/terrain.js';
export const hash = (x, y, s = 0) => { let h = (x * 374761393 + y * 668265263 + s * 2147483647) | 0; h = (h ^ (h >>> 13)) * 1274126177; h ^= h >>> 16; return (h >>> 0) / 4294967296; };
const FLOOR = new Set([TT.CAVE, TT.GLOW, TT.MUD, TT.SOIL, TT.SAND, TT.CARPET, TT.WOOD, TT.CONCRETE, TT.PLAZA, TT.BRICK]);
const WALL = t => t === TT.VOID || t === TT.ROOTS || t === -1;
// a wiggly tunnel: a path plus deterministic bulges
export function tunnel(m, t, pts, w = 3, seed = 1) {
  m.path(t, pts, w);
  for (let k = 0; k < pts.length - 1; k++) {
    const [ax, ay] = pts[k], [bx, by] = pts[k + 1];
    const n = Math.max(1, Math.floor(Math.hypot(bx - ax, by - ay) / 3));
    for (let s = 1; s < n; s++) {
      const h = hash(k * 31 + s, seed, 7);
      if (h < 0.45) continue;
      const x = ax + (bx - ax) * s / n, y = ay + (by - ay) * s / n;
      const ox = (hash(s, k, seed) - 0.5) * 1.6, oy = (hash(k, s, seed + 3) - 0.5) * 1.6;
      m.ellipse(t, x + ox + 0.5, y + oy + 0.5, w / 2 + 0.6 + h * 0.9, w / 2 + 0.4 + h * 0.7);
    }
  }
}
// thicken walls next to the floor into root-walls, so cave edges blend softly
export function rim(m, seed = 1) {
  const snap = m.grid.slice(), W = m.w, H = m.h;
  const at = (x, y) => (x < 0 || y < 0 || x >= W || y >= H) ? -1 : snap[y * W + x];
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
    if (at(x, y) !== TT.VOID) continue;
    let near = 9;
    for (let j = -2; j <= 2; j++) for (let i = -2; i <= 2; i++) {
      const t = at(x + i, y + j);
      if (t !== -1 && !WALL(t)) near = Math.min(near, Math.max(Math.abs(i), Math.abs(j)));
    }
    if (near === 1 || (near === 2 && hash(x, y, seed) < 0.55)) m.set(TT.ROOTS, x, y);
  }
}
// decorate floor tiles along the walls; never near actors, checks, warps or spawns
const HARD = new Set([TT.CONCRETE, TT.PLAZA, TT.BRICK, TT.WOOD, TT.CARPET]);
export function wallDecor(m, seed = 1, density = 0.16, kinds = ['shroom', 'crystal', 'root', 'pebble', 'stalag', 'item', 'puddle', 'shroom']) {
  const busy = [];
  const px = (x, y) => busy.push([x, y]);
  for (const n of m.npcs) px(n.x, n.y);
  for (const c of m.checks) px(c.x + c.w / 2, c.y + c.h / 2);
  for (const w of m.warps) px(w.x + w.w / 2, w.y + w.h / 2);
  for (const s of Object.values(m.spawnPoints)) px(s.x, s.y);
  for (const e of m.enemies) px(e.x, e.y);
  for (const p of m.props) px(p.x, p.y);
  const free = (x, y) => busy.every(([bx, by]) => Math.abs(bx - (x * 16 + 8)) > 26 || Math.abs(by - (y * 16 + 14)) > 26);
  let k = 0;
  for (let y = 1; y < m.h - 1; y++) for (let x = 1; x < m.w - 1; x++) {
    if (!FLOOR.has(m.get(x, y)) || HARD.has(m.get(x, y))) continue;
    const wallN = WALL(m.get(x, y - 1)), wallAny = wallN || WALL(m.get(x - 1, y)) || WALL(m.get(x + 1, y)) || WALL(m.get(x, y + 1));
    if (!wallAny) continue;
    if (hash(x, y, seed) > density || !free(x, y)) continue;
    const kind = kinds[Math.floor(hash(y, x, seed + 1) * kinds.length)];
    k++;
    if (kind === 'shroom') shroom(m, x, y, k, false);
    else if (kind === 'crystal') crystal(m, x, y, k, false);
    else if (kind === 'stalag') { if (wallN) stalag(m, x, y, { size: 0.8 + hash(x, y, 5) * 0.5 }); else shroom(m, x, y, k, false); }
    else if (kind === 'root') { if (wallN) P(m, ['root', 'stump'], x, y, { w: 1 + (k % 2), seed: k, solid: false, dy: -4 }); else shroom(m, x, y, k, false); }
    else if (kind === 'pebble') P(m, ['pebbles', 'rock'], x, y, { seed: k, size: 0.5, dark: true, solid: false });
    else if (kind === 'puddle') P(m, ['puddle'], x, y, { size: 0.8 + hash(x, y, 9) * 0.5, solid: false });
    else if (kind === 'item') {
      const items = [['mitten', { color: ['#e84a52', '#4a7ae8', '#f2d24a', '#4ac87a'][k % 4], flip: k % 2 === 1 }], ['papers', { seed: k }], ['trash', { seed: k }], ['skateboard', {}], ['bucket', {}], ['mitten', { color: '#a868d8' }]];
      const [n, o] = items[Math.floor(hash(x, y, 11) * items.length)];
      P(m, [n, 'pebbles'], x, y, { ...o, solid: false });
    }
    else if (kind === 'lost') P(m, ['lostpile', 'rock'], x, y, { seed: x * 31 + y, size: 0.7 });
    px(x * 16 + 8, y * 16 + 14);
  }
}

// ---------------------------------------------------------------- narration over black
// The engine draws game.fade above every scene (dialogue included), so for text on a black
// screen we push an opaque card scene under the dialogue instead.
export function blackOn(g) {
  const game = g.game;
  const card = { name: 'blackcard', drawBelow: false, update() {}, draw(c) { c.fillStyle = '#000'; c.fillRect(0, 0, 4096, 4096); } };
  game.push(card);
  game.fade = 0;
  return card;
}
export function blackOff(g, card) {
  const game = g.game;
  game.fade = 1;
  game.pop(card);
}

// ---------------------------------------------------------------- critter NPCs (cave life)
// kind: a CRITTER_IDS id (bat, worm, mouse, owl, frog, snail, ...); falls back to enemy art
export function critter(m, id, x, y, kind, name, lines, o = {}) {
  const lookup = typeof lines === 'function' ? lines : (g) => lines;
  return m.npc(id, x, y, {
    name, critter: kind, enemyArt: o.art || 'glowworm', dir: o.dir || 'left', wander: o.wander ?? 1, ...o,
    talk: function* (g) { const l = lookup(g); yield g.say(name, Array.isArray(l) ? l : [l]); if (o.after) yield* o.after(g); },
  });
}

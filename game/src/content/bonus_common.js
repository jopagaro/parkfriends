// Bonus areas — shared helpers for bonus_minigolf.js, bonus_mall.js, bonus_storm.js.
// Everything here is data/script helpers. No engine hacks.
import { T } from '../art/terrain.js';
import { PROP_NAMES } from '../art/props.js';
import { ENEMY_ART_IDS } from '../art/enemies.js';

// ---------------------------------------------------------------- prop guards
// Props are being restyled/extended concurrently: a missing prop never crashes.
export const has = n => PROP_NAMES.includes(n);
export const P = (m, n, x, y, o) => has(n) ? m.prop(n, x, y, o) : null;
// first available of several candidate prop names
export const PA = (m, names, x, y, o) => {
  for (const n of [].concat(names)) if (has(n)) return m.prop(n, x, y, o);
  return null;
};
// a prop that MUST block: falls back to an invisible solid if the prop is missing
export const PS = (m, names, x, y, o, w = 1, h = 1) => {
  const hnd = PA(m, names, x, y, o);
  if (!hnd) m.solid(x - Math.floor((w - 1) / 2), y - h + 1, w, h);
  return hnd;
};
// critter NPC art with a human-look fallback (enemy art is still being drawn)
export const critter = (id, fallback) => ENEMY_ART_IDS.includes(id) ? { enemyArt: id } : (fallback ? { look: fallback } : { enemyArt: id });

// ---------------------------------------------------------------- gates
// A gate that is solid while `shut(state)` is true. Uses only base props that
// are guaranteed to exist (fence/chainfence/hedge/rock), so it can never fail open.
// kind: 'chain' (horizontal chain-link, w tiles) | 'fence' | 'rock' | 'hedge'
export function gate(m, kind, x, y, w, shut) {
  const when = s => shut(s);
  if (kind === 'rock') { for (let i = 0; i < w; i++) m.prop('rock', x + i, y, { size: 1.2, when }); return; }
  if (kind === 'hedge') { m.prop('hedge', x, y, { w, dx: -8, when }); return; }
  if (kind === 'fence') { m.prop('fence', x, y, { w, dx: -8, when }); return; }
  m.prop('chainfence', x, y, { w, dx: -8, when, tape: true });
}

// ---------------------------------------------------------------- rooms
// wallface art along a 2-row wall band whose top row is y (tiles x..x+w-1)
export function wallArt(m, x, y, w, style = 'plain') {
  if (!has('wallface')) return;
  for (let i = 0; i < w; i += 8) m.prop('wallface', x + i, y + 1, { w: Math.min(8, w - i), style, dx: -8, solid: false });
}
// Interior shell: VOID everywhere, a wall band (2 rows) on top of the rectangle,
// `floor` below, solid border all round (VOID is solid terrain).
export function shell(m, x, y, w, h, floor, wall = T.BRICK, style = 'plain') {
  m.fill(T.VOID);
  wing(m, x, y, w, h, floor, wall, style);
}
// carve an extra floor rectangle (with its own wall band) into a VOID map
export function wing(m, x, y, w, h, floor, wall = T.BRICK, style = 'plain') {
  m.rect(wall, x, y, w, 2);
  m.solid(x, y, w, 2);
  m.rect(floor, x, y + 2, w, h - 2);
  wallArt(m, x, y, w, style);
}
// solid interior wall strip drawn with terrain
export function wall(m, x, y, w, h, t = T.BRICK) { m.rect(t, x, y, w, h); m.solid(x, y, w, h); }

// tree border for outdoor maps, leaving gaps: gaps = [{side:'n'|'s'|'e'|'w', from, to}]
export function treeBorder(m, gaps = [], leaf = 'dark') {
  const open = (side, i) => gaps.some(g => g.side === side && i >= g.from && i <= g.to);
  for (let x = 0; x < m.w; x += 4) {
    for (const [side, y] of [['n', 1], ['s', m.h - 1]]) {
      let ok = true; for (let i = x; i < x + 4; i++) if (open(side, i)) ok = false;
      if (ok) m.prop('treeline', x, y, { w: Math.min(4, m.w - x), h: 2, leaf, seed: x * 7 + y, dx: -8 });
      else for (let i = x; i < Math.min(m.w, x + 4); i++) if (!open(side, i)) m.solid(i, side === 'n' ? 0 : m.h - 2, 1, 2);
    }
  }
  for (let y = 2; y < m.h - 2; y += 2) {
    for (const [side, x] of [['w', 0], ['e', m.w - 1]]) {
      let ok = !open(side, y) && !open(side, y + 1);
      if (ok) m.prop('tree', x, y + 1, { seed: y * 3 + x, size: 1 });
      if (ok) m.solid(x, y, 1, 2);
      else for (let j = y; j < y + 2; j++) if (!open(side, j)) m.solid(x, j, 1, 1);
    }
  }
}

// ---------------------------------------------------------------- examine helpers
export const sign = (m, x, y, text, o = {}) => {
  P(m, o.prop || 'sign', x, y, o.propOpts || {});
  m.check(x, y, function* (g) { yield g.say(null, text); });
};
export const look = (m, x, y, text, o = {}) => m.check(x, y, function* (g) { yield g.say(o.speaker || null, text); }, o);

// one-time reward script helper: give item, set flag, say a line
export function* reward(g, item, flag, line) {
  if (g.flag(flag)) return false;
  const ok = yield g.give(item);
  if (ok) { g.set(flag); if (line) yield g.say(null, line); }
  return ok;
}

// who is speaking for "the party" — first available member line
export const partyLine = (g, lines) => {
  for (const [id, text] of lines) if (g.inParty(id)) return g.say(g.name(id), text);
  return g.say(null, '...');
};

// ---------------------------------------------------------------- looks (humans)
export const LOOKS = {
  groundskeeper: { skin: 'c', hair: '#c8c0b0', hairStyle: 'bald', shirt: '#4a7a3a', pants: '#3a3a2a', hat: 'cap', hatColor: '#2a6a3a' },
  teen:          { skin: 'a', hair: '#3a2418', hairStyle: 'wild', shirt: '#e85a3a', pants: '#3a4a6a', kid: true },
  kid:           { skin: 'b', hair: '#2a1a10', shirt: '#f2c43a', pants: '#4a6aa0', kid: true },
  dad:           { skin: 'a', hair: '#8a6a4a', shirt: '#9ac0e8', pants: '#c8b890', hat: 'cap', hatColor: '#c83a3a' },
  mallwalker:    { skin: 'a', hair: '#e8e8f0', hairStyle: 'bun', shirt: '#b85ad8', pants: '#5a3a8a', shoes: '#f6f0e2', accent: '#f2c43a', accentStyle: 'vest' },
  mallwalker2:   { skin: 'c', hair: '#d8d8e0', hairStyle: 'short', shirt: '#3ab8a8', pants: '#2a5a6a', shoes: '#f6f0e2' },
  mallwalker3:   { skin: 'd', hair: '#f0f0f0', hairStyle: 'long', shirt: '#f28ab0', pants: '#8a3a5a', shoes: '#f6f0e2' },
  kiosk:         { skin: 'b', hair: '#1a1210', hairStyle: 'short', shirt: '#2a2a3a', pants: '#2a2a3a', accent: '#e8c040', accentStyle: 'tie' },
  santa:         { skin: 'a', hair: '#f6f0e2', hairStyle: 'wild', shirt: '#d8383e', pants: '#d8383e', shoes: '#2a1a1a', coat: true, accent: '#f6f0e2', accentStyle: 'vest' },
  guard:         { skin: 'c', hair: '#3a2a20', hat: 'police', hatColor: '#3a3a5a', shirt: '#6a7a9a', pants: '#2a2a3a', accent: '#e8c040', accentStyle: 'badge' },
  worker:        { skin: 'b', hair: '#2a1a10', hat: 'hardhat', hatColor: '#f2a83a', shirt: '#f28a3a', pants: '#3a4a6a' },
  janitor:       { skin: 'd', hair: '#6a6a6a', hairStyle: 'short', shirt: '#6a8aa0', pants: '#4a5a6a', hat: 'beanie', hatColor: '#3a5a7a' },
  chef:          { skin: 'a', hair: '#3a2a20', hat: 'chef', hatColor: '#f6f0e2', shirt: '#f6f0e2', pants: '#3a3a4a' },
};

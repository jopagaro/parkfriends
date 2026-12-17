// Shared helpers for the Downtown Bellwether content files (city.js, city_interiors.js, city_drain.js).
// Owned by the city region agent. Only the Pip helpers (restorePip / ensurePip / rejoinPip) touch party state.
import { PROP_NAMES } from '../art/props.js';
import { ENEMY_ART_IDS } from '../art/enemies.js';
import { T } from '../art/terrain.js';

// ---- props, guarded: a prop that doesn't exist (yet) is silently skipped
export const hasProp = n => PROP_NAMES.includes(n);
export const P = (m, n, x, y, o = {}) => (hasProp(n) ? m.prop(n, x, y, o) : null);

// critter look: enemy art if it exists, else a plain pigeon (always drawn)
export const critter = id => ({ enemyArt: ENEMY_ART_IDS.includes(id) ? id : (ENEMY_ART_IDS.includes('pigeon') ? 'pigeon' : id) });

// A city building with a working door. Uses the `building` prop when it exists;
// otherwise draws a brick block so the map is still playable.
//   x,y = tile whose bottom-centre the building's base sits on (door is at/near x)
//   o   = building prop options (w tiles, floors, sign, color, awning, glass ...)
// returns the warp (so callers can gate it with .when/.blocked) or null.
export function building(m, x, y, o = {}, to = null, spawn = null) {
  const h = P(m, 'building', x, y, o);
  if (h) {
    if (to && h.p.door) return m.door(h, to, spawn);
    if (to) return m.warp(x, y, 1, 1, to, spawn);
    return null;
  }
  // fallback block
  const w = o.w || 6, fh = (o.floors || 2) * 2 + 1;
  const x0 = x - Math.floor(w / 2);
  m.rect(o.glass ? T.OFFICE : T.BRICK, x0, y - fh + 1, w, fh);
  m.solid(x0, y - fh + 1, w, fh - 1);
  if (to) {
    m.solid(x0, y, x - x0, 1); m.solid(x + 1, y, x0 + w - x - 1, 1);
    return m.warp(x, y, 1, 1, to, spawn);
  }
  m.solid(x0, y, w, 1);
  return null;
}

// ---- story stage (which chapter the city is "in")
export function stage(s) {
  for (const n of [8, 7, 6, 5, 4]) if (s.flag(`ch${n}.done`)) return n;
  if (s.flag('ch3.done')) return 3;
  return 2;
}
// pick from {3: x, 5: y, 8: z} the entry with the highest key <= current stage
export function pick(s, table) {
  if (typeof table !== 'object' || Array.isArray(table)) return table;
  const st = stage(s);
  let best = null, bk = -1;
  for (const k of Object.keys(table)) { const n = +k; if (n <= st && n > bk) { bk = n; best = table[k]; } }
  if (best === null) best = table[Math.min(...Object.keys(table).map(Number))];
  return best;
}
// talk script: speaker says the stage-appropriate lines. Lines may be a function (g)=>lines.
export function lines(name, table) {
  return function* (g) {
    let t = pick(g.state, table);
    if (typeof t === 'function') t = t(g);
    if (t) yield g.say(name, t);
  };
}
// rotate through several remarks on repeat visits (per-NPC counter in flags)
export function rotate(name, key, list) {
  return function* (g) {
    const k = 'city.rot.' + key;
    const i = (g.flag(k) || 0) % list.length;
    g.state.set(k, i + 1);
    const t = list[i];
    yield g.say(name, typeof t === 'function' ? t(g) : t);
  };
}
// sign / object examine
export function sign(text) { return function* (g) { yield g.say(null, text); }; }

// party-member flavor line if that member is present
export function* chime(g, id, text) { if (g.inParty(id)) yield g.say(g.name(id), text); }

// ---- Pip (joins in Ch2; the raccoons hold him from the Ch4 street ambush until the Drain Hall hearing)
// Is Pip SUPPOSED to be away right now? Only between the ambush (ch4.pipTaken) and his rejoin (ch4.pipBack).
export const pipHeld = s => !!s.flag('ch4.pipTaken') && !s.flag('ch4.pipBack') && !s.flag('ch4.done');
// Put Pip (back) in the party, keeping his record (level, EXP, gear, skills), in his usual 3rd slot.
// Brand-new record only for saves from before Pip joined in Ch2 (level matched to the leader).
export function restorePip(s) {
  if (!s.members.pip) { s.addMember('pip', Math.max(5, s.members[s.party[0]]?.lv || 5)); s.party = s.party.filter(p => p !== 'pip'); }
  if (s.party.includes('pip') || s.party.length >= 5) return false;
  s.party.splice(Math.min(2, s.party.length), 0, 'pip');
  return true;
}
// Safety net, run from onEnter of city / drain / Drain Hall: no save can strand Pip outside the party.
export function ensurePip(g) {
  const s = g.state;
  if (!s.flag('ch3.done') || s.party.includes('pip') || pipHeld(s)) return;
  if (restorePip(s)) g.game.overworld?.rebuildParty();
}
// The Drain Hall rejoin: custom line instead of a second "Pip joined the party!".
export function* rejoinPip(g, npcId) {
  const s = g.state;
  if (npcId) g.npc(npcId).hide();
  g.set('ch4.pipBack');
  if (!s.members.pip) { s.addMember('pip', Math.max(5, s.members[s.party[0]]?.lv || 5)); s.party = s.party.filter(p => p !== 'pip'); }
  yield g.join('pip');                // existing record is kept as-is (level, EXP, gear, skills)
  s.party = s.party.filter(p => p !== 'pip'); s.party.splice(Math.min(2, s.party.length), 0, 'pip');   // his usual 3rd slot
  g.game.overworld?.rebuildParty();
  yield g.say(null, '(He kept his level. He kept his gear. He kept a Mystery Bag in his cheek the whole time.)');
}

// ---- interior room scaffold
// Draws a w x h room: VOID border, a 2-tile back wall band, floor, and a 2-wide door at the bottom.
// Defines spawn 'entrance' just inside the door. Returns { x0, x1, y0, y1 } of the walkable floor.
export function room(m, { w, h, floor = T.WOOD, wall = 'plain', doorX, to, spawn, doorW = 2 }) {
  m.fill(T.VOID);
  m.rect(floor, 1, 3, w - 2, h - 4);
  m.rect(T.BRICK, 1, 1, w - 2, 2);
  m.solid(1, 1, w - 2, 2);
  if (hasProp('wallface')) {
    for (let x = 1; x < w - 1; x += 4) {
      const ww = Math.min(4, w - 1 - x);
      m.prop('wallface', x, 2, { w: ww, style: wall, dx: -8, solid: false });
    }
  }
  const dx = doorX ?? Math.floor(w / 2) - 1;
  for (let i = 0; i < doorW; i++) m.set(floor, dx + i, h - 1);
  m.warp(dx, h - 1, doorW, 1, to, spawn);
  m.spawn('entrance', dx + (doorW > 1 ? 0 : 0), h - 2, 'up');
  P(m, 'rug', dx, h - 3, { w: doorW, h: 1, dx: -8, solid: false });
  return { x0: 1, x1: w - 2, y0: 3, y1: h - 2 };
}

// ---- human looks used around downtown
export const LOOK = {
  hotdog: { skin: 'b', hair: '#3a2a1a', shirt: '#e0a050', pants: '#c8443a', shoes: '#5a3a2a', hat: 'beanie', hatColor: '#e8b860', accent: '#f2d24a' },
  busker: { skin: 'c', hair: '#2a1a12', hairStyle: 'wild', shirt: '#5a8a5a', pants: '#3a3a5a', accent: '#c88a4e', accentStyle: 'vest' },
  meter: { skin: 'a', hair: '#8a5a3a', hairStyle: 'bun', shirt: '#4a6ab8', pants: '#2a3a5a', hat: 'cap', hatColor: '#2a3a6a', accent: '#f2d24a', accentStyle: 'badge' },
  pigeonman: { skin: 'a', hair: '#9a9a9a', hairStyle: 'bald', shirt: '#b87a4a', pants: '#5a5a4a', coat: true },
  touristA: { skin: 'd', hair: '#d8b060', shirt: '#f070a0', pants: '#f4ece0', hat: 'cap', hatColor: '#f2d24a' },
  touristB: { skin: 'd', hair: '#8a7a6a', hairStyle: 'bald', shirt: '#5ac8e8', pants: '#c8a87a', hat: 'ranger', hatColor: '#e8d8a0' },
  commuter1: { skin: 'a', hair: '#3a2a1a', shirt: '#e8e8f0', pants: '#3a3a4a', accent: '#c8303c', accentStyle: 'tie' },
  commuter2: { skin: 'c', hair: '#1a1210', hairStyle: 'long', shirt: '#7a5aa8', pants: '#2a2a3a', coat: true },
  commuter3: { skin: 'b', hair: '#2a1a10', hairStyle: 'bun', shirt: '#4a8a8a', pants: '#3a3a4a' },
  commuter4: { skin: 'a', hair: '#c87a3a', shirt: '#8a8aa0', pants: '#4a4a5a', coat: true, accent: '#3a6ac8', accentStyle: 'tie' },
  commuter5: { skin: 'd', hair: '#e8d8a0', hairStyle: 'long', shirt: '#e86a4a', pants: '#2a3a5a' },
  barista: { skin: 'b', hair: '#5a2a5a', hairStyle: 'bun', shirt: '#3a3a3a', pants: '#2a2a2a', accent: '#5a8a4a', accentStyle: 'vest' },
  gus: { skin: 'a', hair: '#8a8a8a', hairStyle: 'bald', shirt: '#f4ece0', pants: '#4a4a6a', accent: '#c8443a', accentStyle: 'vest' },
  thrift: { skin: 'c', hair: '#e86ab0', hairStyle: 'wild', shirt: '#f2d24a', pants: '#5a3a8a' },
  nurse: { skin: 'b', hair: '#2a1a10', hairStyle: 'bun', shirt: '#8ad0c8', pants: '#8ad0c8' },
  doctorA: { skin: 'a', hair: '#5a3a2a', shirt: '#ffffff', pants: '#4a5a8a', coat: true, accent: '#4a8ae8', accentStyle: 'tie' },
  doctorB: { skin: 'c', hair: '#c8c8c8', hairStyle: 'short', shirt: '#ffffff', pants: '#3a3a4a', coat: true },
  guard: { skin: 'b', hair: '#2a1a10', hairStyle: 'bald', shirt: '#2a2a3a', pants: '#2a2a3a', hat: 'cap', hatColor: '#1a1a2a', accent: '#f2d24a', accentStyle: 'badge' },
  cop: { skin: 'a', hair: '#3a2a1a', shirt: '#3a5aa8', pants: '#2a3a6a', hat: 'police', hatColor: '#2a3a6a', accent: '#f2d24a', accentStyle: 'badge' },
  oldlady: { skin: 'a', hair: '#e8e8f0', hairStyle: 'bun', shirt: '#b87ab0', pants: '#6a5a8a', coat: true },
  oldman: { skin: 'c', hair: '#d8d8d8', hairStyle: 'bald', shirt: '#7a6a4a', pants: '#4a4a3a', accent: '#c8443a', accentStyle: 'tie' },
  kid1: { skin: 'b', hair: '#3a2a1a', shirt: '#f2d24a', pants: '#3a6ac8', kid: true, hat: 'cap', hatColor: '#e84a52' },
  kid2: { skin: 'd', hair: '#e8c060', hairStyle: 'long', shirt: '#7ad07a', pants: '#5a3a8a', kid: true },
  mime: { skin: 'd', hair: '#1a1a1a', shirt: '#f4f4f4', pants: '#1a1a1a', hat: 'beanie', hatColor: '#1a1a1a', accent: '#e84a52', accentStyle: 'tie' },
  lumenpr: { skin: 'a', hair: '#f2d8a0', hairStyle: 'long', shirt: '#e8e8f0', pants: '#5a8ac8', accent: '#5ac8e8', accentStyle: 'badge' },
  cyclist: { skin: 'c', hair: '#1a1a1a', shirt: '#f28a2a', pants: '#2a2a2a', hat: 'cap', hatColor: '#2a2a2a' },
  preacher: { skin: 'a', hair: '#8a6a4a', hairStyle: 'wild', shirt: '#e8d8b0', pants: '#6a5a4a', coat: true },
  vendor: { skin: 'b', hair: '#1a1a1a', shirt: '#f4ece0', pants: '#3a3a4a', hat: 'chef', hatColor: '#ffffff' },
  councilman: { skin: 'a', hair: '#c8a060', shirt: '#2a3a5a', pants: '#2a3a5a', accent: '#e84a52', accentStyle: 'tie' },
  parade: { skin: 'c', hair: '#e84a8a', hairStyle: 'wild', shirt: '#7a5ae8', pants: '#2ac8c8', accent: '#f2d24a', accentStyle: 'vest' },
  parade2: { skin: 'a', hair: '#5ac8e8', shirt: '#f2d24a', pants: '#e84a8a' },
  parade3: { skin: 'b', hair: '#1a1a1a', hairStyle: 'bun', shirt: '#e84a52', pants: '#f4f4f4', accent: '#5ae87a', accentStyle: 'vest' },
  washer: { skin: 'a', hair: '#c87a3a', shirt: '#5a7a9a', pants: '#3a4a5a', hat: 'hardhat', hatColor: '#f2d24a' },
  writer: { skin: 'a', hair: '#5a3a2a', hairStyle: 'wild', shirt: '#6a6a7a', pants: '#3a3a4a', hat: 'beanie', hatColor: '#c8443a' },
  techbro: { skin: 'd', hair: '#d8b060', shirt: '#8a8a9a', pants: '#3a4a6a', accent: '#5a5a6a', accentStyle: 'vest' },
  date1: { skin: 'c', hair: '#2a1a12', hairStyle: 'long', shirt: '#e84a6a', pants: '#2a2a3a' },
  date2: { skin: 'b', hair: '#1a1a1a', shirt: '#f4ece0', pants: '#3a3a5a', accent: '#5a8ae8', accentStyle: 'tie' },
  super: { skin: 'b', hair: '#5a5a5a', hairStyle: 'bald', shirt: '#7a8a5a', pants: '#4a4a3a', hat: 'cap', hatColor: '#5a6a3a' },
  tuba: { skin: 'a', hair: '#c8603a', hairStyle: 'long', shirt: '#f2d24a', pants: '#3a3a5a' },
};

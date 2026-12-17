// Overworld scene: map runtime, camera, party + followers, NPCs, visible enemies,
// interaction, triggers, warps.
import { game, transition } from '../main.js';
import { screen } from '../core/screen.js';
import { btn, pressed, dirVector } from '../core/input.js';
import { sfx, playMusic, audio } from '../core/audio.js';
import { drawText, textWidth } from '../core/font.js';
import { TS, T } from '../art/terrain.js';
import { partySprite, humanSprite, WALK_SEQ } from '../art/characters.js';
import { prop as getProp, PROP_NAMES } from '../art/props.js';
import { buildMap, rebuildCollision, boxBlocked, MAPS, propsInView } from './map.js';
import { runScript, api, music } from '../game/script.js';
import { Toast } from '../game/dialogue.js';
import { PALS, ENEMIES, ITEMS } from '../game/data/registry.js';
import { makeCanvas } from '../core/gfx.js';
import { drawWindow, F } from '../art/ui.js';
import { Ambient } from './ambient.js';

let enemyArt = null, critterArt = null;
import('../art/enemies.js').then(m => { enemyArt = m; }).catch(() => {});
// an enemy def's artFallback stands in (overworld and battle alike) until its own art id is drawn
const pickEnemyArt = (art, fb) => (enemyArt && fb && !enemyArt.ENEMY_ART_IDS.includes(art)) ? fb : art;
import('../art/critters.js').then(m => { critterArt = m; }).catch(() => {});

const WALK_SPEED = 66, RUN_SPEED = 110;
// Followers sit at a fixed ARC LENGTH behind the one in front (speed-independent): sprites are 16px
// wide, so 16px keeps them shoulder-to-shoulder without overlapping. Pals are small: 14px.
const FOLLOW_GAP = 16, PAL_GAP = 14;
// terrain feel: hard floors click underfoot, soft ground kicks up coloured dust when running
const HARD = new Set([T.PATH, T.PLAZA, T.ROAD, T.SIDEWALK, T.WOOD, T.TILE, T.CAVE, T.BRICK, T.OFFICE, T.CONCRETE, T.CROSSWALK, T.PARADE]);
const DUST = { [T.GRASS]: '#9cc878', [T.LAWN]: '#9cc878', [T.FOREST]: '#7aa860', [T.PATH]: '#d8c08c', [T.SAND]: '#f0dca0',
  [T.MUD]: '#8a6a4a', [T.SOIL]: '#9a7a52', [T.PLAZA]: '#d8d0c0', [T.ROAD]: '#a8a4b4', [T.SIDEWALK]: '#d8d4e0',
  [T.CONCRETE]: '#c8c4cc', [T.CAVE]: '#8a8098', [T.ROOTS]: '#8a6a4a', [T.BRICK]: '#c89a8a', [T.CROSSWALK]: '#c8c4d0' };
const byY = (a, b) => a.y - b.y;
// footprint colours (soft ground only)
const PRINT = { [T.SAND]: '#d4b878', [T.MUD]: '#8a6038', [T.SOIL]: '#6a4430' };
const WATERISH = new Set([T.WATER, T.DEEP, T.CAVEWATER, T.CAVEDEEP]);
// Twinkling glints on open water: per visible tile, a deterministic hash picks ~1 in 9 tiles to show a
// short highlight dash that re-rolls ~1.3x a second. Only on-screen tiles; ~500 lookups, a few fillRects.
function drawWaterGlints(g, map, cx, cy, W, H, t) {
  const grid = map.grid, mw = map.w, mh = map.h;
  const tx0 = Math.max(1, Math.floor(cx / TS)), ty0 = Math.max(1, Math.floor(cy / TS));
  const tx1 = Math.min(mw - 2, Math.floor((cx + W) / TS)), ty1 = Math.min(mh - 2, Math.floor((cy + H) / TS));
  const dark = (map.dark || 0) >= 0.3;
  g.fillStyle = dark ? '#3c5c78' : '#c4e8fc';
  for (let ty = ty0; ty <= ty1; ty++) for (let tx = tx0; tx <= tx1; tx++) {
    const k = ty * mw + tx, id = grid[k];
    if (!WATERISH.has(id) || !WATERISH.has(grid[k - 1]) || !WATERISH.has(grid[k + 1]) || !WATERISH.has(grid[k - mw]) || !WATERISH.has(grid[k + mw])) continue;
    const ph = Math.floor(t * 1.3 + ((tx * 7 + ty * 13) & 15) / 16);
    const h = ((tx * 73856093) ^ (ty * 19349663) ^ (ph * 83492791)) >>> 0;
    if ((h & 1023) > 110) continue;
    const ox = 2 + ((h >>> 10) % 10), oy = 3 + ((h >>> 14) % 10), len = 2 + ((h >>> 18) & 1);
    g.fillRect(tx * TS + ox - cx, ty * TS + oy - cy, len, 1);
  }
}
const DIRS = { down: [0, 1], up: [0, -1], left: [-1, 0], right: [1, 0] };
const dirFrom = (dx, dy, cur) => Math.abs(dx) > Math.abs(dy) + 0.01 ? (dx < 0 ? 'left' : 'right') : (Math.abs(dy) > 0.01 ? (dy < 0 ? 'up' : 'down') : cur);

// ---------------------------------------------------------------- actors
class Actor {
  constructor(o) {
    Object.assign(this, { x: 0, y: 0, dir: 'down', moving: false, dist: 0, hidden: false, emote: null, z: 0, hw: 5, hh: 5 }, o);
    this.blinkT = 2 + Math.random() * 3;
  }
  faceDir(d) { if (d) this.dir = d; }
  spriteFrame(t) {
    const s = this.sprite;
    if (!s) return null;
    if (s.kind === 'dirs') {
      const d = s.dirs[this.dir] || s.dirs.down;
      if (this.moving) return d[WALK_SEQ[Math.floor(this.dist / 7) % 4]];
      const ph = this.phase || 0;
      if (((t + ph * 2.1) % 4.3) > 4.15) return d.blink;
      // standing NPCs breathe: the 'pass' frame (body up 1px) for a beat every ~2.4s
      if (this.breathe && d.pass && ((t + ph * 1.7) % 2.4) < 0.3) return d.pass;
      return d.idle;
    }
    if (s.kind === 'critter') {
      const i = Math.floor((this.moving ? this.dist / 6 : t * 2 + this.phase) % 2);
      return (this.dir === 'left' ? s.art.flipped : s.art.frames)[i];
    }
    if (s.kind === 'prop') { const f = s.p.frames; return f[Math.floor(t * (s.p.fps || 1)) % f.length]; }
    if (s.kind === 'canvas') return s.canvas;
    return null;
  }
}

function spriteFor(o) {
  if (o.party) return { kind: 'dirs', dirs: partySprite(o.party) };
  if (o.look) return { kind: 'dirs', dirs: humanSprite(o.look) };
  if (o.critter) {
    if (critterArt) return { kind: 'critter', art: critterArt.critterSprite(o.critter) };
    return { kind: 'pendingCritter', art: o.critter };
  }
  if (o.enemyArt) {
    if (enemyArt) return { kind: 'critter', art: enemyArt.overworldSprite(o.enemyArt) };
    return { kind: 'pending', art: o.enemyArt };
  }
  if (o.prop && PROP_NAMES.includes(o.prop)) return { kind: 'prop', p: getProp(o.prop, o.propOpts || {}) };
  if (o.canvas) return { kind: 'canvas', canvas: o.canvas };
  return null;
}

let presentCanvas = null;
function presentSprite(open) {
  presentCanvas ??= {};
  if (presentCanvas[open]) return presentCanvas[open];
  const c = makeCanvas(14, 13), g = c.getContext('2d');
  const ink = '#2b1d3a';
  g.fillStyle = ink; g.fillRect(0, open ? 5 : 3, 14, open ? 8 : 10);
  g.fillStyle = '#e8484e'; g.fillRect(1, open ? 6 : 4, 12, open ? 6 : 8);
  g.fillStyle = '#ff8a8e'; g.fillRect(1, open ? 6 : 4, 12, 1);
  if (!open) {
    g.fillStyle = ink; g.fillRect(0, 1, 14, 4);
    g.fillStyle = '#ff6a70'; g.fillRect(1, 2, 12, 2);
    g.fillStyle = '#f2d24a'; g.fillRect(6, 1, 2, 12); g.fillRect(4, 0, 2, 2); g.fillRect(8, 0, 2, 2);
  } else { g.fillStyle = '#5a1a2a'; g.fillRect(2, 6, 10, 2); }
  presentCanvas[open] = c;
  return c;
}

// ---------------------------------------------------------------- content hooks
// Generator fns `function*(g){...}` other content can push to (they may yield dialogue).
// PHONE_HOOKS run before Mom picks up (every save phone); BENCH_HOOKS run after a bench heal.
// A hook that throws is logged and skipped; the call/bench still completes.
export const PHONE_HOOKS = [];
export const BENCH_HOOKS = [];
function* runHooks(g, hooks, what) {
  for (const h of hooks) {
    try { yield* h(g); } catch (e) { console.error(what + ' hook failed', e); }
  }
}
// same, driven from async code (callMom is async): steps each generator, awaiting what it yields
async function runHooksAsync(hooks, what) {
  for (const h of hooks) {
    try {
      const gen = h(api);
      let v;
      while (true) { const r = gen.next(v); if (r.done) break; v = await r.value; }
    } catch (e) { console.error(what + ' hook failed', e); }
  }
}

// ---------------------------------------------------------------- scene
export class Overworld {
  constructor() {
    this.name = 'overworld';
    this.map = null;
    this.cam = { x: 0, y: 0 };
    this.camLock = null;  // cutscene camera: {x, y, speed, res, follow?}
    this.party = [];      // actors: [leader, ...followers, pal]
    this.trail = [];      // leader breadcrumbs, newest first: {x, y, dir}
    this.npcs = [];
    this.foes = [];
    this.busy = 0;
    this.scriptsRunning = 0;
    this.loadToken = 0;
    this.t = 0;
    this.toasts = [];
    this.banner = null;
    this.lastArea = null;
    this.hint = null;     // current interaction target (npc actor or check) for the "▼" hint
    this.hintT = 0;
    this.puffs = [];      // running dust particles (pooled)
    for (let i = 0; i < 24; i++) this.puffs.push({ on: false, x: 0, y: 0, t: 0, c: '#fff', vx: 0 });
    this.puffT = 0;
    this.stepFoot = 0;
    this.prints = [];     // footprints on sand/mud (pooled)
    for (let i = 0; i < 32; i++) this.prints.push({ on: false, x: 0, y: 0, t: 0, c: '#000', w: 2, h: 1 });
    this.shakeT = 0; this.shakeAmt = 0;
    this.invuln = 0;
    this.warpArmed = false;
    this.firedTriggers = new Set();
    this.dl = []; this.dlPool = []; // draw list (pooled records, no per-frame closures)
    game.overworld = this;
  }
  get leader() { return this.party[0]; }

  // ------------------------------------------------------------ loading
  load(mapId, a, b, dir) {
    if (!MAPS[mapId]) { console.error('no map', mapId); mapId = MAPS.park ? 'park' : MAPS.dev ? 'dev' : Object.keys(MAPS)[0]; a = undefined; if (!mapId) throw new Error('no maps registered'); }
    this.loadToken++;
    // NOTE: busy is NOT reset here: a script that warps keeps its lease and finishes on the new map.
    const map = this.map = buildMap(mapId);
    const st = game.state;
    st.map = mapId;
    let pos;
    if (typeof a === 'string') pos = map.spawnPoints[a] || (console.warn('missing spawn', mapId, a), map.start);
    else if (typeof a === 'number' && typeof b === 'number') pos = { x: a, y: b, dir: dir || st.dir };
    else pos = map.start;
    rebuildCollision(map, st);
    const free = this.freeSpot(pos.x, pos.y);
    st.x = free.x; st.y = free.y; st.dir = pos.dir || dir || 'down';
    this.camLock = null;
    this.rebuildParty(true);
    this.npcs = map.npcs.map(n => this.makeNpc(n));
    this.artPending = null;
    // visible enemies
    this.foes = [];
    for (const e of map.enemies) {
      if (e.once && st.flag(e.once)) continue;
      if (e.when && !e.when(st)) continue;
      this.addFoe(e.id, e.x, e.y, e);
    }
    for (const z of map.spawnZones) {
      for (let i = 0; i < z.count; i++) {
        const zone = z.zones[Math.floor(Math.random() * z.zones.length)];
        const id = weighted(z.table);
        for (let tries = 0; tries < 12; tries++) {
          const fx = zone.x + 8 + Math.random() * Math.max(1, zone.w - 16), fy = zone.y + 8 + Math.random() * Math.max(1, zone.h - 16);
          if (!boxBlocked(map, fx, fy) && Math.hypot(fx - st.x, fy - st.y) > 90) { this.addFoe(id, fx, fy, { wander: 3, chase: true, zone }); break; }
        }
      }
    }
    this.firedTriggers = new Set();
    this.warpArmed = false;
    this.hint = null;
    for (const p of this.puffs) p.on = false;
    for (const p of this.prints) p.on = false;
    this.ambient = new Ambient(map);
    this.snapCamera();
    // location banner: only when the AREA changes (def.area groups rooms of one building)
    const area = map.def.area || mapId;
    if (area !== this.lastArea && map.def.banner !== false && map.name) this.showBanner(map.def.bannerText || map.name, 0.35);
    this.lastArea = area;
    // music
    const M = music();
    if (map.music && M[map.music]) playMusic(M[map.music]);
    // enter scripts
    for (const s of map.enterScripts) runScript(s);
  }
  // nearest position whose collision box is free (spawn points sometimes land inside a prop collider)
  freeSpot(x, y) {
    const map = this.map;
    if (!boxBlocked(map, x, y)) return { x, y };
    for (let r = 2; r <= 48; r += 2)
      for (let k = 0; k < 16; k++) {
        const ang = k / 16 * Math.PI * 2, nx = x + Math.cos(ang) * r, ny = y + Math.sin(ang) * r;
        if (nx > 6 && ny > 6 && nx < map.pw - 6 && ny < map.ph - 1 && !boxBlocked(map, nx, ny)) return { x: nx, y: ny };
      }
    return { x, y };
  }
  makeNpc(n) {
    const st = game.state;
    const ac = new Actor({ ...n, homeX: n.x, homeY: n.y, solid: n.solid !== false, phase: Math.random() * 2, wanderT: 1 + Math.random() * 3, breathe: true });
    ac.sprite = spriteFor(n);
    if (n.kind === 'present') ac.sprite = { kind: 'canvas', canvas: presentSprite(!!st.flag(n.flag)) };
    if (n.kind === 'phone' && !ac.sprite) ac.sprite = { kind: 'canvas', canvas: phoneCanvas() };
    return ac;
  }
  addFoe(id, x, y, o = {}) {
    const def = ENEMIES[id];
    const art = def?.art || id;
    const f = new Actor({ id, x, y, homeX: x, homeY: y, foe: true, enc: o.encounter || id, once: o.once, wander: o.wander ?? 4, chase: o.chase !== false, zone: o.zone, wanderT: Math.random() * 2, phase: Math.random() * 2, stun: 0, artId: art, dir: Math.random() < 0.5 ? 'left' : 'right' });
    f.sprite = enemyArt ? { kind: 'critter', art: enemyArt.overworldSprite(pickEnemyArt(art, def?.artFallback)) } : { kind: 'pending', art, fb: def?.artFallback };
    this.foes.push(f);
    this.artPending = null;
  }
  rebuildParty(fromState = false) {
    const st = game.state;
    const lead = fromState ? null : this.party[0];
    const lx = lead ? lead.x : st.x, ly = lead ? lead.y : st.y, ld = lead ? lead.dir : st.dir;
    this.party = st.party.map((id) => {
      const a = new Actor({ id, x: lx, y: ly, dir: ld, member: true });
      a.sprite = { kind: 'dirs', dirs: partySprite(id) };
      return a;
    });
    if (st.pal && PALS[st.pal]) {
      const art = PALS[st.pal].art || st.pal;
      const a = new Actor({ id: '_pal', x: lx, y: ly, dir: ld, pal: true, artId: art, phase: 0 });
      a.sprite = enemyArt ? { kind: 'critter', art: enemyArt.overworldSprite(art) } : { kind: 'pending', art };
      this.party.push(a);
    }
    this.palId = st.pal;
    this.artPending = null;
    this.seedTrail(lx, ly, ld);
    this.placeFollowers(true);
  }
  // lay a breadcrumb line straight behind the leader (as far as it is walkable) so followers
  // start out in a tidy line instead of stacked on the leader
  seedTrail(x, y, dir) {
    this.trail = [];
    const [bx, by] = DIRS[dir] || DIRS.down;
    const need = this.party.length * FOLLOW_GAP + 4;
    for (let d = 2; d <= need; d += 2) {
      const px = x - bx * d, py = y - by * d;
      if (!this.map || boxBlocked(this.map, px, py, 4, 3)) break;
      this.trail.push({ x: px, y: py, dir });
    }
  }
  pushTrail(x, y, dir) {
    const h = this.trail[0];
    if (h && Math.abs(h.x - x) + Math.abs(h.y - y) < 1) return;
    let p;
    if (this.trail.length >= 160) p = this.trail.pop(); else p = {};
    p.x = x; p.y = y; p.dir = dir;
    this.trail.unshift(p);
  }
  // followers ride the trail at fixed arc-length gaps behind the leader
  placeFollowers(snap = false, dt = 1 / 60) {
    const lead = this.leader; if (!lead) return;
    const tr = this.trail;
    let px = lead.x, py = lead.y, acc = 0, k = 0, target = 0;
    let lastDir = lead.dir;
    for (let i = 1; i < this.party.length; i++) {
      const f = this.party[i];
      target += f.pal ? PAL_GAP : FOLLOW_GAP;
      let fx = px, fy = py, fd = lastDir;
      while (k < tr.length) {
        const q = tr[k], seg = Math.hypot(q.x - px, q.y - py);
        if (acc + seg >= target) { const u = seg ? (target - acc) / seg : 0; fx = px + (q.x - px) * u; fy = py + (q.y - py) * u; fd = q.dir; break; }
        acc += seg; px = q.x; py = q.y; lastDir = q.dir; k++;
        fx = px; fy = py; fd = lastDir;
      }
      if (f.path) { this.followPath(f, dt); continue; }
      if (f.free && !snap) { // walking back into line after a scripted walk
        const dx = fx - f.x, dy = fy - f.y, d = Math.hypot(dx, dy), s = RUN_SPEED * dt;
        if (d <= s) { f.free = false; f.x = fx; f.y = fy; }
        else { f.x += dx / d * s; f.y += dy / d * s; f.dir = dirFrom(dx, dy, f.dir); f.moving = true; f.dist += s; continue; }
      }
      const d = Math.hypot(fx - f.x, fy - f.y);
      f.moving = !snap && d > 0.05;
      if (f.moving) f.dist += d;
      f.x = fx; f.y = fy; f.dir = fd;
    }
  }
  refresh() {
    if (!this.map) return;
    rebuildCollision(this.map, game.state);
  }

  // ------------------------------------------------------------ lookups for scripts
  npcById(id) { return this.npcs.find(n => n.id === id); }
  actor(id) {
    if (id === 'player' || id === 'leader') return this.leader;
    return this.npcById(id) || this.party.find(p => p.id === id) || this.foes.find(f => f.id === id);
  }
  npcHandle(id) {
    const a = this.npcById(id);
    if (!a) return { hide() {}, show() {}, setPos() {}, face() {}, remove() {}, get x() { return 0; }, get y() { return 0; }, exists: false };
    return {
      exists: true, actor: a,
      hide: () => { a.hidden = true; a.forceShow = false; },
      show: () => { a.hidden = false; a.forceShow = true; },
      setPos: (tx, ty) => { a.x = tx * TS + TS / 2; a.y = ty * TS + TS - 2; a.homeX = a.x; a.homeY = a.y; a.walkTo = null; },
      face: (d) => { a.dir = d; },
      remove: () => this.removeNpc(id),
      get x() { return a.x; }, get y() { return a.y; },
      get tx() { return Math.floor(a.x / TS); }, get ty() { return Math.floor(a.y / TS); },
    };
  }
  // runtime NPCs: g.spawnNpc(id, tileX, tileY, {look|party|enemyArt|critter|prop, dir, talk, wander, when, solid, face})
  spawnNpc(id, tx, ty, o = {}) {
    this.removeNpc(id);
    const n = { id, x: tx * TS + TS / 2, y: ty * TS + TS - 2, dir: o.dir || 'down', ...o };
    const ac = this.makeNpc(n);
    this.npcs.push(ac);
    this.artPending = null;
    return this.npcHandle(id);
  }
  removeNpc(id) { if (this.npcs.some(n => n.id === id)) this.npcs = this.npcs.filter(n => n.id !== id); }
  visible(n) {
    if (n.hidden) return false;
    if (n.forceShow) return true;
    if (n.when && !n.when(game.state)) return false;
    return true;
  }

  // ------------------------------------------------------------ script helpers
  scriptWalk(id, path, opts = {}) {
    const a = this.actor(id);
    if (!a) { console.warn('g.walk: no actor', id); return Promise.resolve(); }
    const speed = opts.speed || 60;
    const pts = path.map(([tx, ty]) => ({ x: tx * TS + TS / 2, y: ty * TS + TS - 2 }));
    if (a.path) a.path.res(); // a new walk replaces an unfinished one
    if (a.member && a !== this.leader) a.free = true;
    a.walkTo = null;
    return new Promise(res => { a.path = { pts, i: 0, speed, res }; });
  }
  shake(sec, amt) { this.shakeT = sec; this.shakeAmt = amt; }
  toast(text) { this.toasts.push(new Toast(text)); sfx.blip?.(1.3); }
  showBanner(text, delay = 0) { this.banner = { text, t: -delay, dur: 2.4 }; }

  // cutscene camera (pixel centre). Resolves on arrival; the lock stays until cameraFollow()
  // or until no script is running any more (auto-release, so a forgotten cameraFollow can't strand it).
  panCamera(x, y, o = {}) {
    if (this.camLock?.res) this.camLock.res();
    return new Promise(res => { this.camLock = { x, y, speed: o.speed || 90, res, arrived: false }; });
  }
  cameraFollow(o = {}) {
    if (!this.camLock) return Promise.resolve();
    if (this.camLock.res && !this.camLock.arrived) this.camLock.res();
    return new Promise(res => { this.camLock = { follow: true, speed: o.speed || 120, res, arrived: false }; });
  }

  async warpTo(mapId, a, b, dir) {
    sfx.door?.();
    await transition(() => this.load(mapId, typeof a === 'number' && b !== undefined && !isNaN(b) ? a * TS + TS / 2 : a, typeof b === 'number' ? b * TS + TS - 2 : b, dir));
  }

  async gameOver() {
    let menus = null;
    try { menus = await import('../game/menus.js'); } catch {}
    if (menus?.GameOverScene) game.push(new menus.GameOverScene());
    else { await api.say(null, 'The party got overwhelmed and had to sit down for a while.'); game.respawn(); }
  }

  async callMom() {
    await runHooksAsync(PHONE_HOOKS, 'phone');   // every phone (kind:'phone' NPCs and custom ones that call g.callMom())
    sfx.phone?.();
    const st = game.state;
    const lines = [
      "Hello? Shelly? Is that you, sweetie? You sound taller.",
      "Shelly! I was just thinking about you. And about lunch. Mostly you.",
      "Oh, Shelly. I'm on the porch. I've been on the porch since 1971. It's a good porch.",
      "Sweetheart! Your father says hi. He's a rock. I mean that literally, I've been talking to a rock.",
      "Shelly, honey, are you eating your lettuce? Don't lie to your mother. I can hear lettuce.",
    ];
    // skip the generic hello if Mom ALREADY spoke in the box just before (a region's own call script or a phone hook)
    if (!(game.time - (game._momSpokeAt ?? -99) < 1.5)) await api.say('Mom', api.random(lines));
    if (Object.values(st.members).some(m => m.status?.homesick)) {
      for (const m of Object.values(st.members)) delete m.status.homesick;
      await api.say('Mom', "You sound homesick. Here, listen to the ocean for a second. ... ... Feel better? Good.");
    }
    const r = await api.ask('Mom', 'Do you want me to write down everything you did today? In my book?', ['Save', "Don't save"]);
    if (r === 0) {
      st.x = this.leader.x; st.y = this.leader.y; st.dir = this.leader.dir;
      st.lastPhone = { map: st.map, x: this.leader.x, y: this.leader.y };
      if (st.save()) { sfx.save?.(); await api.say('Mom', `Okay! It's all in the book. Page ${Object.keys(st.flags).length + 12}. Call your mother.`); }
      else await api.say('Mom', 'Oh no. My pen ran out. (Saving failed.)');
    }
    // EXP report + goodbye in ONE box (saving is the most-repeated action; keep it short)
    const m = st.leader(), need = m ? st.expToNext(m) : 0;
    await api.say('Mom', (need > 0 ? `By the way, ${m.name} needs ${need} more EXP to grow up a little. I'm so proud. ` : '') + 'Love you! Wear a scarf! Bye-bye!');
  }

  // ------------------------------------------------------------ update
  update(dt) {
    this.t += dt;
    if (pressed('debug')) game.debug = !game.debug;
    for (let i = this.toasts.length - 1; i >= 0; i--) if (!this.toasts[i].update(dt)) this.toasts.splice(i, 1);
    if (this.banner) { this.banner.t += dt; if (this.banner.t > this.banner.dur) this.banner = null; }
    if (this.shakeT > 0) this.shakeT -= dt;
    if (this.invuln > 0) this.invuln -= dt;
    if (!this.map) return;
    this.resolvePendingArt();

    const lead = this.leader;
    let moved = false;
    if (!lead.path && !this.busy) {
      if (pressed('menu')) { this.openMenu(); return; }
      if (pressed('map')) { this.openWorldMap(); return; }
      const { x: vx, y: vy } = dirVector();
      if (vx || vy) {
        const len = Math.hypot(vx, vy);
        const running = btn('run');
        const sp = (running ? RUN_SPEED : WALK_SPEED) * dt;
        const dx = vx / len * sp, dy = vy / len * sp;
        lead.dir = dirFrom(vx, vy, lead.dir);
        const ox = lead.x, oy = lead.y;
        moved = this.tryMove(lead, dx, dy);
        if (!moved) { lead.bumpT = (lead.bumpT || 0) + dt; } else lead.bumpT = 0;
        if (moved) {
          lead.dist += Math.hypot(lead.x - ox, lead.y - oy) * 0.9;
          this.footfall(lead, running, dt);
        }
      }
      if (pressed('a')) this.interact();
    }
    if (!lead.path) {
      lead.moving = moved;
      if (moved) this.pushTrail(lead.x, lead.y, lead.dir);
    }
    if (this.camLock && !this.camLock.follow && !this.busy && !this.scriptsRunning) this.camLock = null;
    this.tickWorld(dt);
    if (!this.busy && !lead.path) {
      this.checkWarps();
      this.checkTriggers();
      this.checkFoes(moved);
      this.updateHint(dt);
    } else { this.hint = null; this.hintT = 0; }
  }
  // enemies.js / critters.js load async; sprites made before they land are 'pending'. Resolved from
  // update() AND draw() (an onEnter dialogue on top stops update() but the world is still drawn).
  resolvePendingArt() {
    if (!enemyArt && !critterArt) return;
    let left = 0;
    const fix = (a) => {
      const k = a.sprite?.kind;
      if (k === 'pending') { if (enemyArt) a.sprite = { kind: 'critter', art: enemyArt.overworldSprite(pickEnemyArt(a.sprite.art, a.sprite.fb)) }; else left++; }
      else if (k === 'pendingCritter') { if (critterArt) a.sprite = { kind: 'critter', art: critterArt.critterSprite(a.sprite.art) }; else left++; }
    };
    if (this.artPending === false) return;
    for (const a of this.npcs) fix(a);
    for (const a of this.foes) fix(a);
    for (const a of this.party) fix(a);
    this.artPending = left > 0 || !(enemyArt && critterArt) ? null : false;
  }
  terrainAt(x, y) {
    const m = this.map, tx = Math.floor(x / TS), ty = Math.floor(y / TS);
    if (tx < 0 || ty < 0 || tx >= m.w || ty >= m.h) return -1;
    return m.grid[ty * m.w + tx];
  }
  // footsteps on hard floors + dust puffs when running on open ground
  footfall(a, running, dt) {
    const ter = this.terrainAt(a.x, a.y);
    const foot = Math.floor(a.dist / 14);
    if (foot !== this.stepFoot) {
      this.stepFoot = foot;
      if (HARD.has(ter) && (running || foot % 2 === 0)) sfx.step?.();
      const pc = PRINT[ter];
      if (pc) { // footprints that fade after a few seconds
        const p = this.prints.find(p => !p.on) || this.prints.reduce((a, b) => (a.t > b.t ? a : b));
        const side = foot & 1 ? 2 : -2, vert = a.dir === 'up' || a.dir === 'down';
        p.on = true; p.t = 0; p.c = pc;
        p.x = Math.round(a.x + (vert ? side : 0)) - 1; p.y = Math.round(a.y + (vert ? 0 : side * 0.5)) - 1;
        p.w = vert ? 2 : 3; p.h = vert ? 3 : 2;
      }
    }
    if (!running) return;
    this.puffT -= dt;
    if (this.puffT > 0) return;
    this.puffT = 0.11;
    const c = DUST[ter];
    if (!c) return;
    const p = this.puffs.find(p => !p.on);
    if (!p) return;
    const [bx, by] = DIRS[a.dir];
    p.on = true; p.t = 0; p.c = c;
    p.x = a.x - bx * 5 + (Math.random() * 4 - 2); p.y = a.y - by * 3; p.vx = -bx * 8 + (Math.random() * 6 - 3);
  }

  // world simulation that also runs during g.wait()
  tickWorld(dt) {
    this.ambient?.update(dt, this.t);
    for (const p of this.puffs) if (p.on) { p.t += dt; p.x += p.vx * dt; if (p.t > 0.45) p.on = false; }
    for (const p of this.prints) if (p.on) { p.t += dt; if (p.t > 4) p.on = false; }
    const lead = this.leader;
    // leader + followers (scripted walks advance here so they also progress during g.wait)
    if (lead) {
      if (lead.path) { this.followPath(lead, dt); this.placeFollowers(false, dt); }
      else this.placeFollowers(false, dt);
      for (const p of this.party) if (p.emote) { p.emote.t -= dt; if (p.emote.t <= 0) p.emote = null; }
    }
    for (const n of this.npcs) {
      if (n.emote) { n.emote.t -= dt; if (n.emote.t <= 0) n.emote = null; }
      if (n.path) { this.followPath(n, dt); continue; }
      n.moving = false;
      if (n.wander && !this.busy && this.visible(n)) {
        n.wanderT -= dt;
        if (n.wanderT <= 0) {
          if (n.walkTo) n.walkTo = null;
          else {
            const r = n.wander * TS;
            n.walkTo = { x: n.homeX + (Math.random() * 2 - 1) * r, y: n.homeY + (Math.random() * 2 - 1) * r };
          }
          n.wanderT = 1 + Math.random() * 2.5;
        }
        if (n.walkTo) {
          const dx = n.walkTo.x - n.x, dy = n.walkTo.y - n.y, d = Math.hypot(dx, dy);
          if (d < 1) n.walkTo = null;
          else {
            const sp = 30 * dt;
            n.dir = dirFrom(dx, dy, n.dir);
            if (this.tryMove(n, dx / d * sp, dy / d * sp, true)) { n.moving = true; n.dist += sp; }
            else n.walkTo = null;
          }
        }
      }
    }
    for (const f of this.foes) {
      if (f.gone) continue;
      if (f.emote) { f.emote.t -= dt; if (f.emote.t <= 0) f.emote = null; }
      if (f.path) { this.followPath(f, dt); continue; }
      if (this.busy) { f.moving = false; continue; }
      if (f.stun > 0) { f.stun -= dt; f.moving = false; continue; }
      const dx = lead.x - f.x, dy = lead.y - f.y, d = Math.hypot(dx, dy);
      let tx = null, ty = null, sp = 26;
      // foes only SEE ahead of them (72px); they don't notice you creeping up from behind
      const [ffx, ffy] = DIRS[f.dir] || DIRS.down;
      const seen = f.noticed ? d < 96 : d < 72 && (ffx * dx + ffy * dy) > -0.25 * d;
      if (f.chase && seen && this.invuln <= 0) { tx = lead.x; ty = lead.y; sp = 48; if (!f.noticed) { f.noticed = true; f.dir = dx < 0 ? 'left' : 'right'; f.emote = { kind: '!', t: 0.6 }; f.stun = 0.35; continue; } }
      else {
        f.noticed = false;
        f.wanderT -= dt;
        if (f.wanderT <= 0) { f.walkTo = Math.random() < 0.6 ? { x: f.homeX + (Math.random() * 2 - 1) * f.wander * TS, y: f.homeY + (Math.random() * 2 - 1) * f.wander * TS } : null; f.wanderT = 1 + Math.random() * 2; }
        if (f.walkTo) { tx = f.walkTo.x; ty = f.walkTo.y; }
      }
      f.moving = false;
      if (tx !== null) {
        const ex = tx - f.x, ey = ty - f.y, ed = Math.hypot(ex, ey);
        if (ed > 1) {
          const s = sp * dt;
          if (Math.abs(ex) > 0.5) f.dir = ex < 0 ? 'left' : 'right';
          if (this.tryMove(f, ex / ed * s, ey / ed * s, true, true)) { f.moving = true; f.dist += s; }
          else f.walkTo = null;
        }
      }
    }
    this.updateCamera(dt);
  }

  followPath(a, dt) {
    const P = a.path;
    const tgt = P.pts[P.i];
    if (!tgt) { const r = P.res; a.path = null; a.moving = false; if (a.foe || a.npc) { a.homeX = a.x; a.homeY = a.y; } r(); return false; }
    const dx = tgt.x - a.x, dy = tgt.y - a.y, d = Math.hypot(dx, dy);
    const s = P.speed * dt;
    if (d <= s) { a.x = tgt.x; a.y = tgt.y; P.i++; }
    else { a.x += dx / d * s; a.y += dy / d * s; }
    if (d > 0.01) a.dir = dirFrom(dx, dy, a.dir);
    a.moving = true; a.dist += Math.min(s, d);
    if (a === this.leader) this.pushTrail(a.x, a.y, a.dir);
    return true;
  }

  // ------------------------------------------------------------ collision
  // static collision + NPC bodies. An NPC that ALREADY overlaps the mover never blocks it
  // (so an NPC that wandered/was placed onto the player can't trap them).
  blockedAt(a, x, y, isNpc, isFoe) {
    if (boxBlocked(this.map, x, y, a.hw, a.hh)) return true;
    if (!isNpc) {
      for (const n of this.npcs) {
        if (!n.solid || !this.visible(n)) continue;
        if (Math.abs(n.x - x) < 11 && Math.abs(n.y - y) < 7 && !(Math.abs(n.x - a.x) < 11 && Math.abs(n.y - a.y) < 7)) return true;
      }
    } else if (!isFoe) {
      const l = this.leader;
      if (Math.abs(l.x - x) < 11 && Math.abs(l.y - y) < 7 && !(Math.abs(l.x - a.x) < 11 && Math.abs(l.y - a.y) < 7)) return true;
    }
    return false;
  }
  // movement with wall sliding + corner nudging (pushing straight into a corner within 7px of an
  // opening slides you around it, like Mother 2 / Zelda)
  tryMove(a, dx, dy, isNpc = false, isFoe = false) {
    const map = this.map;
    // already inside a static collider (spawned/pushed into a prop): let them walk out freely
    if (!isNpc && boxBlocked(map, a.x, a.y, a.hw, a.hh)) {
      const nx = Math.max(6, Math.min(map.pw - 6, a.x + dx)), ny = Math.max(6, Math.min(map.ph - 1, a.y + dy));
      const moved = nx !== a.x || ny !== a.y; a.x = nx; a.y = ny; return moved;
    }
    let moved = false;
    if (dx) {
      if (!this.blockedAt(a, a.x + dx, a.y, isNpc, isFoe)) { a.x += dx; moved = true; }
      else if (!isNpc && !dy) { const n = this.nudge(a, dx, 0, Math.abs(dx)); if (n) { a.y += n; moved = true; } }
    }
    if (dy) {
      if (!this.blockedAt(a, a.x, a.y + dy, isNpc, isFoe)) { a.y += dy; moved = true; }
      else if (!isNpc && !dx) { const n = this.nudge(a, 0, dy, Math.abs(dy)); if (n) { a.x += n; moved = true; } }
    }
    return moved;
  }
  // find the nearest free lane perpendicular to the blocked move; returns the signed step to take now
  nudge(a, dx, dy, sp) {
    for (let off = 1; off <= 7; off++) {
      for (const sgn of [1, -1]) {
        const o = off * sgn;
        const ox = dy ? o : 0, oy = dx ? o : 0;
        if (this.blockedAt(a, a.x + dx + ox, a.y + dy + oy, false, false)) continue;
        const step = Math.min(sp, off) * sgn;
        if (this.blockedAt(a, a.x + (dy ? step : 0), a.y + (dx ? step : 0), false, false)) continue;
        return step;
      }
    }
    return 0;
  }

  // ------------------------------------------------------------ interaction
  interactive(n) { return !!(n.talk || n.text || n.kind); }
  hintable(t) { return t && t.hint !== false; }
  findTarget() {
    const l = this.leader, [fx, fy] = DIRS[l.dir];
    const px = l.x + fx * 12, py = l.y - 3 + fy * 12;
    let best = null, bd = 15;
    for (const n of this.npcs) {
      if (!this.interactive(n) || !this.visible(n)) continue;
      const d = Math.hypot(n.x - px, (n.y - 3) - py);
      if (d < bd) { bd = d; best = n; }
    }
    if (best) return best;
    for (const c of this.map.checks) {
      if (c.when && !c.when(game.state)) continue;
      if (!c.script && c.kind !== 'bench') continue;
      if (px >= c.x - 2 && px <= c.x + c.w + 2 && py >= c.y - 2 && py <= c.y + c.h + 2) return c;
    }
    return null;
  }
  interact() {
    const t = this.findTarget();
    if (!t) return;
    if (t instanceof Actor) return this.talkTo(t);
    if (t.kind === 'bench') return runScript(benchScript);
    if (t.script) return runScript(t.script);
  }
  updateHint(dt) {
    const t = this.findTarget();
    if (t !== this.hint) { this.hint = t; this.hintT = 0; } else this.hintT += dt;
  }
  talkTo(n) {
    const l = this.leader;
    const opp = { up: 'down', down: 'up', left: 'right', right: 'left' }[l.dir];
    if (n.face !== false && n.sprite?.kind === 'dirs') n.dir = opp;
    else if (n.sprite?.kind === 'critter') n.dir = l.x < n.x ? 'left' : 'right';
    n.walkTo = null;
    if (n.kind === 'phone') return runScript(function* (g) { yield g.callMom(); });   // PHONE_HOOKS run inside callMom()
    if (n.kind === 'present') return runScript(presentScript(n));
    if (n.talk && n.emoteOnTalk) { const talk = n.talk, id = n.id, k = n.emoteOnTalk; return runScript(function* (g) { yield g.emote(id, k === true ? '!' : k); yield* talk(g); }); }
    if (n.talk) return runScript(n.talk);
    if (n.text) return runScript(function* (g) { yield g.say(n.name || null, n.text); });
  }

  checkTriggers() {
    const l = this.leader, st = game.state;
    for (const t of this.map.triggers) {
      if (l.x < t.x || l.x > t.x + t.w || l.y < t.y || l.y > t.y + t.h) { this.firedTriggers.delete(t); continue; }
      if (this.firedTriggers.has(t)) continue;
      if (t.when && !t.when(st)) continue;
      if (t.once) {
        const key = typeof t.once === 'string' ? t.once : `_trig.${this.map.id}.${t.x}.${t.y}`;
        if (st.flag(key)) continue;
        st.set(key);
      }
      this.firedTriggers.add(t);
      runScript(t.script);
      return;
    }
  }

  checkWarps() {
    const l = this.leader, st = game.state;
    let inside = null;
    for (const w of this.map.warps) {
      if (l.x >= w.x && l.x <= w.x + w.w && l.y >= w.y && l.y <= w.y + w.h) { inside = w; break; }
    }
    if (!inside) { this.warpArmed = true; return; }
    if (!this.warpArmed) return;
    this.warpArmed = false;
    if (inside.when && !inside.when(st)) {
      const back = DIRS[l.dir];
      const ow = this;
      runScript(function* (g) {
        if (inside.blocked) yield* inside.blocked(g);
        else yield g.say(null, "You can't go that way yet.");
        // step back out (only as far as is walkable)
        for (let i = 0; i < 10; i++) if (!ow.tryMove(l, -back[0], -back[1])) break;
        ow.pushTrail(l.x, l.y, l.dir);
      });
      return;
    }
    if (!MAPS[inside.to]) { this.toast(`(${inside.to} isn't built yet)`); return; }
    if (inside.spawn) this.warpTo(inside.to, inside.spawn);
    else this.warpTo(inside.to, inside.tx, inside.ty, inside.dir);
  }

  // Contact rules: touching a foe from BEHIND (it faces away and hasn't noticed you) = party first
  // strike; a foe touching the leader from behind = enemy first strike. Passed as spec.firstStrike.
  checkFoes(leaderMoved) {
    if (this.invuln > 0) return;
    const l = this.leader;
    for (const f of this.foes) {
      if (f.gone || f.stun > 0) continue;
      if (Math.abs(f.x - l.x) < 12 && Math.abs(f.y - l.y) < 9) { this.startEncounter(f, contactStrike(l, f, leaderMoved)); return; }
    }
  }
  async startEncounter(f, firstStrike) {
    this.busy++;
    const token = this.loadToken;
    sfx.encounter?.();
    let r = 'win';
    try {
      // nearby foes (within 40px) join in: at most party size + 1 (max 3), and none during the prologue,
      // so a solo Shelly never gets ganged by three
      const st = game.state;
      const maxGroup = !st.flag('prologue.done') ? 1 : Math.min(3, Math.max(1, st.alive().length) + 1);
      const group = [f];
      for (const o of this.foes) if (o !== f && !o.gone && group.length < maxGroup && Math.hypot(o.x - f.x, o.y - f.y) < 40) group.push(o);
      let startBattle = null;
      try { ({ startBattle } = await import('../game/battle.js')); }
      catch (e) { console.warn('battle module unavailable', e?.message || e); this.toast('(battle skipped: battle.js not ready)'); }
      const prev = audio.current;
      if (startBattle) {
        const isEnc = !!(await import('../game/data/registry.js')).ENCOUNTERS[f.enc] && f.enc !== f.id;
        const spec = isEnc ? { encounter: f.enc } : { enemies: group.map(g => g.id) };
        if (firstStrike) spec.firstStrike = firstStrike;
        r = await startBattle(game, spec);
      }
      if (token !== this.loadToken) return;
      if (r === 'win') { for (const g of group) { g.gone = true; if (g.once) game.state.set(g.once); } }
      else if (r === 'run') { for (const g of group) g.stun = 2.5; this.invuln = 2.5; }
      if (r !== 'lose' && prev) playMusic(prev, true);
    } catch (e) { console.error(e); f.gone = true; }
    finally { this.busy = Math.max(0, this.busy - 1); }
    this.foes = this.foes.filter(x => !x.gone);
    if (r === 'lose') this.gameOver();
  }

  async openMenu() {
    this.busy++;
    try {
      const m = await import('../game/menus.js');
      game.state.x = this.leader.x; game.state.y = this.leader.y; game.state.dir = this.leader.dir;
      await m.openPauseMenu(game);
    } catch (e) { console.error(e); this.toast('(menu not ready)'); }
    finally { this.busy = Math.max(0, this.busy - 1); }
    this.rebuildPartyKeepPos();
  }
  // M / gamepad Select: src/game/worldmap.js openWorldMap(game) if that module exists
  async openWorldMap() {
    this.busy++;
    try {
      let m = null;
      try { m = await import('../game/worldmap.js'); } catch (e) { if (!String(e).includes('fetch') && !String(e).includes('Failed')) console.error(e); }
      if (m?.openWorldMap) await m.openWorldMap(game);
      else this.toast("(The map isn't drawn yet.)");
    } catch (e) { console.error('world map failed', e); }
    finally { this.busy = Math.max(0, this.busy - 1); }
  }
  syncPal() { this.rebuildPartyKeepPos(); }
  rebuildPartyKeepPos() {
    const before = this.party.map(p => p.id).join(), pal = game.state.pal;
    const now = game.state.party.join() + (pal && PALS[pal] ? ',_pal' : '');
    if (before !== now || this.palId !== pal) {
      const trail = this.trail;
      this.rebuildParty();
      if (trail.length) { this.trail = trail; this.placeFollowers(true); }
    }
  }

  // ------------------------------------------------------------ camera & draw
  snapCamera() { this.updateCamera(0, true); }
  clampCam(tx, ty) {
    const W = screen.W, H = screen.H, map = this.map;
    // maps smaller than the screen are centred (interiors); bigger ones clamp to their edges
    tx = map.pw <= W ? (map.pw - W) / 2 : Math.max(0, Math.min(map.pw - W, tx));
    ty = map.ph <= H ? (map.ph - H) / 2 : Math.max(0, Math.min(map.ph - H, ty));
    return [Math.round(tx * 2) / 2, Math.round(ty * 2) / 2];
  }
  updateCamera(dt, snap) {
    const l = this.leader; if (!l || !this.map) return;
    const W = screen.W, H = screen.H;
    const lock = this.camLock;
    if (lock) {
      const cxW = lock.follow ? l.x : lock.x, cyW = lock.follow ? l.y - 8 : lock.y;
      const [tx, ty] = this.clampCam(cxW - W / 2, cyW - H / 2);
      const dx = tx - this.cam.x, dy = ty - this.cam.y, d = Math.hypot(dx, dy), s = lock.speed * dt;
      if (snap || d <= Math.max(s, 0.5)) {
        this.cam.x = tx; this.cam.y = ty;
        if (!lock.arrived) { lock.arrived = true; const r = lock.res; if (lock.follow) this.camLock = null; r?.(); }
      } else { this.cam.x += dx / d * s; this.cam.y += dy / d * s; }
      return;
    }
    const [tx, ty] = this.clampCam(l.x - W / 2, l.y - 8 - H / 2);
    if (snap) { this.cam.x = tx; this.cam.y = ty; }
    else { const k = Math.min(1, dt * 10); this.cam.x += (tx - this.cam.x) * k; this.cam.y += (ty - this.cam.y) * k; if (Math.abs(tx - this.cam.x) < 0.05) this.cam.x = tx; if (Math.abs(ty - this.cam.y) < 0.05) this.cam.y = ty; }
  }

  // pooled draw records: {y, kind:0 image|1 actor, img, x, y2, a}
  dlAdd(y, kind, img, x, y2, a) {
    const n = this.dl.length;
    let r = this.dlPool[n];
    if (!r) r = this.dlPool[n] = { y: 0, kind: 0, img: null, x: 0, y2: 0, a: null };
    r.y = y; r.kind = kind; r.img = img; r.x = x; r.y2 = y2; r.a = a;
    this.dl.push(r);
  }

  draw(g) {
    const map = this.map; if (!map) return;
    this.resolvePendingArt();
    let cx = Math.round(this.cam.x), cy = Math.round(this.cam.y);
    if (this.shakeT > 0) { cx += Math.round((Math.random() * 2 - 1) * this.shakeAmt); cy += Math.round((Math.random() * 2 - 1) * this.shakeAmt); }
    const W = screen.W, H = screen.H;
    g.fillStyle = map.def.bgColor || '#1a1428'; g.fillRect(0, 0, W, H);
    drawGround(g, map.ground, cx, cy, W, H);
    this.ambient?.drawBelow(g, cx, cy);
    const t = this.t, st = game.state;
    this.dl.length = 0;
    // props near the view (bucketed spatial index); flat ones draw now, overhead ones last
    const overhead = this._overhead || (this._overhead = []);
    overhead.length = 0;
    propsInView(map, cx, cy, W, H, (p) => {
      if (p.hidden || (p.when && !p.when(st))) return;
      const pp = p.p, f = pp.frames.length > 1 ? pp.frames[Math.floor((t + p.t) * (pp.fps || 0)) % pp.frames.length] : pp.frames[0];
      const x = Math.round(p.x - pp.ax), y = Math.round(p.y - pp.ay);
      if (x + f.width <= cx || x >= cx + W || y + f.height <= cy || y >= cy + H) return;
      if (pp.overhead) overhead.push(p, f, x, y);
      else if (pp.flat) g.drawImage(f, x - cx, y - cy);
      else this.dlAdd(p.y + (pp.zb || 0), 0, f, x - cx, y - cy, null);   // zb: y-sort bias (windows/doors over a wallface)
    });
    // footprints (flat, under everything else that moves)
    for (const p of this.prints) {
      if (!p.on || p.t > 3.2 && (Math.floor(p.t * 8) & 1)) continue; // blink out at the end
      const x = p.x - cx, y = p.y - cy;
      if (x < -4 || y < -4 || x > W || y > H) continue;
      g.fillStyle = p.c; g.fillRect(x, y, p.w, p.h);
    }
    drawWaterGlints(g, map, cx, cy, W, H, t);
    // running dust (under sprites)
    for (const p of this.puffs) {
      if (!p.on) continue;
      const k = p.t / 0.45, r = 1 + Math.floor(k * 3);
      g.globalAlpha = 0.75 * (1 - k); g.fillStyle = p.c;
      g.fillRect(Math.round(p.x - r) - cx, Math.round(p.y - r * 0.6 - k * 4) - cy, r * 2, Math.max(1, Math.round(r * 1.2)));
    }
    g.globalAlpha = 1;
    for (const n of this.npcs) if (this.visible(n)) this.queueActor(n, t, cx, cy, W, H);
    for (const f of this.foes) if (!f.gone) this.queueActor(f, t, cx, cy, W, H);
    for (let i = this.party.length - 1; i >= 0; i--) this.queueActor(this.party[i], t, cx, cy, W, H);
    this.dl.sort(byY);
    for (const r of this.dl) {
      if (r.kind === 0) { g.drawImage(r.img, r.x, r.y2); continue; }
      const a = r.a;
      g.fillStyle = 'rgba(20,10,40,0.22)'; g.fillRect(Math.round(a.x - 5) - cx, Math.round(a.y) - cy, 10, 2); g.fillRect(Math.round(a.x - 4) - cx, Math.round(a.y) + 1 - cy, 8, 1);
      if (a.foe && this.invuln > 0 && Math.floor(t * 10) % 2) g.globalAlpha = 0.5;
      if (a.stun > 0 && a.foe) g.globalAlpha = 0.55;
      g.drawImage(r.img, r.x, r.y2);
      g.globalAlpha = 1;
      if (a.emote) drawEmote(g, a.emote.kind, Math.round(a.x) - cx, r.y2 - 2, t);
    }
    for (let i = 0; i < overhead.length; i += 4) g.drawImage(overhead[i + 1], overhead[i + 2] - cx, overhead[i + 3] - cy);
    this.drawHint(g, cx, cy, t);
    this.ambient?.drawAbove(g, cx, cy, t);
    // darkness + lights
    if (map.dark > 0) drawDarkness(g, map, cx, cy, this.party[0], t);
    if (map.tint) { g.fillStyle = map.tint; g.fillRect(0, 0, W, H); }
    this.drawBanner(g);
    let oy = 0;
    for (const to of this.toasts) oy += to.draw(g, oy) || 0;
    if (game.debug) {
      g.globalAlpha = 0.35; g.fillStyle = '#f00';
      for (const w of map.warps) g.fillRect(w.x - cx, w.y - cy, w.w, w.h);
      g.fillStyle = '#ff0'; for (const tr of map.triggers) g.fillRect(tr.x - cx, tr.y - cy, tr.w, tr.h);
      g.fillStyle = '#0ff'; for (const c of map.checks) g.fillRect(c.x - cx, c.y - cy, c.w, c.h);
      g.globalAlpha = 1;
    }
  }
  queueActor(a, t, cx, cy, W, H) {
    const f = a.spriteFrame(t);
    if (!f) return;
    const x = Math.round(a.x - f.width / 2), y = Math.round(a.y - f.height + 2);
    if (x + f.width <= cx || x >= cx + W || y - 16 >= cy + H || y + f.height + 16 <= cy) return;
    this.dlAdd(a.y, 1, f, x - cx, y - cy, a);
  }
  // small bouncing ▼ over whatever A would interact with (after a short beat, so it doesn't flicker)
  drawHint(g, cx, cy, t) {
    const h = this.hint;
    if (!h || this.hintT < 0.12 || this.busy || h.hint === false) return;
    let x, y;
    if (h instanceof Actor) {
      if (h.emote) return;
      const f = h.spriteFrame(t);
      x = Math.round(h.x) - cx; y = Math.round(h.y - (f ? f.height : 16)) - cy - 2;
    } else { x = Math.round(h.x + h.w / 2) - cx; y = h.y - cy - 4; }
    y -= Math.floor(t * 3) % 2;
    g.fillStyle = '#2b1d3a';
    g.fillRect(x - 3, y - 5, 7, 2); g.fillRect(x - 2, y - 3, 5, 2); g.fillRect(x - 1, y - 1, 3, 1);
    g.fillStyle = '#fff';
    g.fillRect(x - 2, y - 5, 5, 1); g.fillRect(x - 1, y - 4, 3, 1); g.fillRect(x, y - 3, 1, 1);
    g.fillStyle = '#f2d24a'; g.fillRect(x - 1, y - 4, 1, 1);
  }
  drawBanner(g) {
    const b = this.banner;
    if (!b || b.t < 0) return;
    const f = F();
    const w = textWidth(b.text) + 22, h = 19;
    const slide = Math.min(1, b.t * 5, (b.dur - b.t) * 5);
    const x = Math.round(-w + (w + 6) * slide), y = 6;
    drawWindow(g, x, y, w, h);
    drawText(g, b.text, x + 11, y + 5, f.text);
  }
}

// Contact direction rule (see checkFoes). leaderMoved = the leader walked into it this frame.
function contactStrike(l, f, leaderMoved) {
  const [lfx, lfy] = DIRS[l.dir] || DIRS.down;
  const [ffx, ffy] = DIRS[f.dir] || DIRS.down;
  let dx = l.x - f.x, dy = l.y - f.y; const d = Math.hypot(dx, dy) || 1; dx /= d; dy /= d;
  const leaderBehindFoe = !f.noticed && (ffx * dx + ffy * dy) < -0.3;   // foe faces away from the leader
  const foeBehindLeader = (lfx * -dx + lfy * -dy) < -0.3;               // leader faces away from the foe
  if (leaderBehindFoe && !foeBehindLeader) return 'party';
  if (foeBehindLeader && !leaderBehindFoe) return 'enemy';
  if (leaderBehindFoe && foeBehindLeader) return leaderMoved ? 'party' : 'enemy';
  return undefined;
}

// ground: one canvas, or chunk canvases for huge maps (see map.js). Source-rect blits only the view.
function drawGround(g, ground, cx, cy, W, H) {
  if (!ground) return;
  if (ground.chunks) {
    for (const c of ground.chunks) {
      if (c.x + c.w <= cx || c.x >= cx + W || c.y + c.h <= cy || c.y >= cy + H) continue;
      blit(g, c.canvas, cx - c.x, cy - c.y, W, H, c.x - cx, c.y - cy);
    }
  } else blit(g, ground.canvas, cx, cy, W, H, -cx, -cy);
}
function blit(g, img, sx, sy, W, H) {
  // copy the part of img visible through a W x H window whose top-left is at (sx, sy) in img space
  const x0 = Math.max(0, sx), y0 = Math.max(0, sy);
  const x1 = Math.min(img.width, sx + W), y1 = Math.min(img.height, sy + H);
  if (x1 <= x0 || y1 <= y0) return;
  g.drawImage(img, x0, y0, x1 - x0, y1 - y0, x0 - sx, y0 - sy, x1 - x0, y1 - y0);
}

function drawEmote(g, kind, x, y, t) {
  const w = Math.max(9, textWidth(kind) + 6), h = 12;
  const bx = x - Math.floor(w / 2), by = y - h - 2 + (Math.floor(t * 4) % 2);
  g.fillStyle = '#2b1d3a'; g.fillRect(bx, by, w, h); g.fillRect(x - 1, by + h, 3, 2);
  g.fillStyle = '#fff'; g.fillRect(bx + 1, by + 1, w - 2, h - 2); g.fillRect(x, by + h - 1, 1, 2);
  const col = kind === '!' ? '#e8484e' : kind === '♥' ? '#e85a8a' : '#2b1d3a';
  drawText(g, kind, bx + 3, by + 2, col);
}

let darkCanvas = null;
// light "hole" stamps are pre-rendered per radius (no per-frame gradient allocation)
const holeStamps = new Map();
function holeStamp(r) {
  r = Math.max(4, Math.round(r));
  let c = holeStamps.get(r);
  if (c) return c;
  c = makeCanvas(r * 2, r * 2);
  const d = c.getContext('2d');
  const gr = d.createRadialGradient(r, r, 0, r, r, r);
  gr.addColorStop(0, 'rgba(0,0,0,1)'); gr.addColorStop(0.6, 'rgba(0,0,0,0.7)'); gr.addColorStop(1, 'rgba(0,0,0,0)');
  d.fillStyle = gr; d.fillRect(0, 0, r * 2, r * 2);
  holeStamps.set(r, c);
  return c;
}
function drawDarkness(g, map, cx, cy, lead, t) {
  const W = screen.W, H = screen.H;
  if (!darkCanvas || darkCanvas.width !== W || darkCanvas.height !== H) darkCanvas = makeCanvas(W, H);
  const d = darkCanvas.getContext('2d');
  d.globalCompositeOperation = 'source-over';
  d.clearRect(0, 0, W, H);
  d.fillStyle = `rgba(10,6,30,${map.dark})`; d.fillRect(0, 0, W, H);
  d.globalCompositeOperation = 'destination-out';
  const hole = (x, y, r) => { if (x + r < 0 || y + r < 0 || x - r > W || y - r > H) return; const s = holeStamp(r); d.drawImage(s, Math.round(x - s.width / 2), Math.round(y - s.height / 2)); };
  if (lead) hole(lead.x - cx, lead.y - 8 - cy, 56 + Math.round(Math.sin(t * 2) * 2));
  for (const l of map.lights) hole(l.x - cx, l.y - cy, l.r);
  propsInView(map, cx, cy, W, H, p => { if (p.p.glow && !p.hidden) hole(p.x - cx, p.y - 10 - cy, 34); });
  d.globalCompositeOperation = 'source-over';
  g.drawImage(darkCanvas, 0, 0);
}

let phoneC = null;
function phoneCanvas() {
  if (phoneC) return phoneC;
  const c = makeCanvas(12, 26), g = c.getContext('2d');
  g.fillStyle = '#2b1d3a'; g.fillRect(4, 8, 4, 18); g.fillRect(0, 0, 12, 11);
  g.fillStyle = '#e8484e'; g.fillRect(1, 1, 10, 9);
  g.fillStyle = '#ffd0c0'; g.fillRect(2, 3, 8, 3);
  g.fillStyle = '#5a5a7a'; g.fillRect(5, 11, 2, 14);
  phoneC = c;
  return c;
}

function weighted(table) {
  const tot = table.reduce((a, [, w]) => a + (w || 1), 0);
  let r = Math.random() * tot;
  for (const [id, w] of table) { r -= (w || 1); if (r <= 0) return id; }
  return table[0][0];
}

function* benchScript(g) {
  const lead = g.state.leader();
  const sits = g.state.flags._benchSits = (g.state.flags._benchSits || 0) + 1;
  yield g.say(null, sits === 1
    ? `${lead.name} sat down on the bench for a minute. The party rested.`
    : g.random([`${lead.name} sat down. The bench remembers you.`, `${lead.name} sat down. The bench remembers you. It doesn't say how.`,
      `${lead.name} sat down for a minute. Somewhere, a pigeon nodded.`, `${lead.name} took a load off. The bench remembers you.`]));
  g.heal();
  yield g.say(null, 'The party feels refreshed! (HP and PP restored.)');
  yield* runHooks(g, BENCH_HOOKS, 'bench');
}

function presentScript(n) {
  return function* (g) {
    if (g.flag(n.flag)) { yield g.say(null, 'It\'s an empty gift box. Somebody already had a nice day.'); return; }
    yield g.say(null, 'There\'s a present here!');
    const ok = yield g.give(n.item);
    if (ok) { g.set(n.flag); n.sprite = { kind: 'canvas', canvas: presentSprite(true) }; }
  };
}

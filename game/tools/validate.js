// Park Friends content validator. Open http://localhost:8766/tools/validate.html
// Loads src/content/index.js (all data + content), builds every map, and checks the
// contract in docs/ARCHITECTURE.md. Report goes to the page, the console, and
// window.VALIDATION / window.REPORT_TEXT. Owned by the QA agent.
import { MAPS, MAP_HOOKS, buildMap, solidAt } from '../src/world/map.js';
import { MEMBERS, SKILLS, ITEMS, ENEMIES, PALS, SHOPS, ENCOUNTERS } from '../src/game/data/registry.js';
import { ENEMY_ART_IDS } from '../src/art/enemies.js';
import { PROP_NAMES } from '../src/art/props.js';
import { PARTY_IDS } from '../src/art/characters.js';
let CRITTER_IDS = null; try { CRITTER_IDS = (await import('../src/art/critters.js')).CRITTER_IDS || null; } catch {}
import { GameState } from '../src/game/state.js';
import { sfx as SFX } from '../src/core/audio.js';
import * as L from './validate_lib.js';

Error.stackTraceLimit = 80;
const T0 = performance.now();
const BASE = new URL('../', import.meta.url).href; // .../game/
const params = new URLSearchParams(location.search);

// ------------------------------------------------------------------ issue log
const ISSUES = [];
const seenIssue = new Set();
function issue(sev, file, cat, msg) {
  file = file || 'unknown';
  const k = sev + '|' + file + '|' + cat + '|' + msg;
  if (seenIssue.has(k)) return;
  seenIssue.add(k);
  ISSUES.push({ sev, file, cat, msg });
}
const E = (f, c, m) => issue('error', f, c, m), W = (f, c, m) => issue('warn', f, c, m), I = (f, c, m) => issue('info', f, c, m);

// ------------------------------------------------------------------ console capture
const LOG = [];
for (const lvl of ['warn', 'error']) {
  const orig = console[lvl].bind(console);
  console[lvl] = (...a) => { LOG.push({ lvl, phase: PHASE, text: a.map(x => x instanceof Error ? (x.message + '\n' + x.stack) : typeof x === 'string' ? x : (() => { try { return JSON.stringify(x); } catch { return String(x); } })()).join(' '), src: L.srcFromStack(new Error().stack), csrc: L.srcFromStack(new Error().stack, /^content\//), err: a.find(x => x instanceof Error) }); orig(...a); };
}
let PHASE = 'load';
window.addEventListener('error', e => LOG.push({ lvl: 'uncaught', phase: PHASE, text: String(e.message) + ' @ ' + (e.filename || '') + ':' + (e.lineno || ''), src: null }));
window.addEventListener('unhandledrejection', e => LOG.push({ lvl: 'unhandled', phase: PHASE, text: String(e.reason?.message || e.reason) + '\n' + (e.reason?.stack || ''), src: L.srcFromStack(e.reason?.stack) }));

// ------------------------------------------------------------------ record where ids are defined
const DEFSRC = { MAPS: {}, MEMBERS: {}, SKILLS: {}, ITEMS: {}, ENEMIES: {}, PALS: {}, SHOPS: {}, ENCOUNTERS: {}, HOOKS: {} };
const SRC = new WeakMap(); // built item / script fn -> 'content/x.js:line'
function trackTable(name, table, onNew) {
  Object.setPrototypeOf(table, new Proxy({}, {
    set(t, k, v, recv) {
      DEFSRC[name][k] = L.srcFromStack(new Error().stack);
      if (onNew) v = onNew(k, v) ?? v;
      return Reflect.defineProperty(recv, k, { value: v, writable: true, enumerable: true, configurable: true });
    },
  }));
}
for (const [n, t] of Object.entries({ MEMBERS, SKILLS, ITEMS, ENEMIES, PALS, SHOPS, ENCOUNTERS })) trackTable(n, t);
trackTable('MAPS', MAPS);
const snapB = b => ({ props: b.props.length, npcs: b.npcs.length, checks: b.checks.length, triggers: b.triggers.length, warps: b.warps.length, enemies: b.enemies.length, spawnZones: b.spawnZones.length, enterScripts: b.enterScripts.length, sp: new Set(Object.keys(b.spawnPoints)) });
const SPAWNSRC = {}; // mapId -> {spawnName: src}
function tagB(b, before, src, mapId) {
  for (const k of ['props', 'npcs', 'checks', 'triggers', 'warps', 'enemies', 'spawnZones', 'enterScripts'])
    for (let i = before[k]; i < b[k].length; i++) if (b[k][i] && !SRC.has(b[k][i])) SRC.set(b[k][i], src);
  for (const k of Object.keys(b.spawnPoints)) if (!before.sp.has(k)) (SPAWNSRC[mapId] ||= {})[k] ??= src;
}
let CURMAP = null;
trackTable('HOOKS', MAP_HOOKS, (id, arr) => {
  if (Array.isArray(arr)) arr.push = function (fn) {
    const src = L.srcFromStack(new Error().stack);
    const wrapped = function (b) { const before = snapB(b); try { return fn(b); } finally { tagB(b, before, src, CURMAP); } };
    wrapped._src = src; wrapped._orig = fn;
    return Array.prototype.push.call(this, wrapped);
  };
});

// ------------------------------------------------------------------ load content
const status = document.getElementById('status');
const say = t => { if (status) status.textContent = t; };
say('loading content…');
let loaded = {};
try { loaded = (await import('../src/content/index.js')).loaded || {}; }
catch (e) { E('content/index.js', 'load', 'content/index.js threw: ' + e.message); }
let MUSIC = {};
try { MUSIC = (await import('../src/core/music.js')).MUSIC || {}; } catch (e) { W('core/music.js', 'load', 'music.js failed to load: ' + e.message); }
PHASE = 'checks';

async function exists(path) { try { const r = await fetch(BASE + path, { method: 'HEAD', cache: 'no-store' }); return r.ok; } catch { return false; } }
async function text(path) { try { const r = await fetch(BASE + path, { cache: 'no-store' }); return r.ok ? await r.text() : null; } catch { return null; } }
async function listDir(path) {
  const t = await text(path); if (!t) return [];
  return [...t.matchAll(/href="([^"?#/]+\.js)"/g)].map(m => path + decodeURIComponent(m[1]));
}
// find which leaf module of a failed import is broken (syntax / missing import)
async function diagnose(path, seen = new Set()) {
  if (seen.has(path)) return []; seen.add(path);
  const src = await text(path);
  if (src === null) return [`${path} does not exist (404)`];
  const out = [];
  const dir = path.replace(/[^/]+$/, '');
  for (const m of L.stripComments(src).matchAll(/(?:^|\n)\s*(?:import|export)\s[^'"`;]*?from\s*['"](\.{1,2}\/[^'"]+)['"]|(?:^|\n)\s*import\s*['"](\.{1,2}\/[^'"]+)['"]/g)) {
    const rel = m[1] || m[2];
    const abs = new URL(rel, BASE + dir).href.slice(BASE.length);
    if (!(await exists(abs))) { out.push(`${path} imports missing file ${abs}`); continue; }
    try { await import(BASE + abs); } catch (e) { const sub = await diagnose(abs, seen); out.push(...(sub.length ? sub : [`${abs}: ${e.name}: ${e.message}`])); }
    // check named imports exist
  }
  if (!out.length) { try { await import(BASE + path); } catch (e) { out.push(`${path}: ${e.name}: ${e.message}`); } }
  return out;
}
for (const [f, ok] of Object.entries(loaded)) {
  const path = f.startsWith('../') ? 'src/' + f.slice(3) : 'src/content/' + f.slice(2);
  const file = path.slice(4);
  if (ok) continue;
  if (!(await exists(path))) { I(file, 'load', `${file} not present yet (listed in content/index.js)`); continue; }
  const why = await diagnose(path);
  E(file, 'load', `${file} FAILED TO LOAD — ${why.join(' | ') || 'see console'}`);
}
for (const l of LOG) if (l.phase === 'load') {
  if (/registry: overriding (\S+)/.test(l.text)) W(L.fileOf(l.src), 'dup-id', `registry id '${l.text.match(/overriding (\S+)/)[1]}' registered twice (second definition here: ${l.src})`);
  else if (/defineMap: redefining/.test(l.text)) E(L.fileOf(l.src), 'dup-map', `map redefined: ${l.text} (${l.src})`);
  else if (/content not present yet|content load failed/.test(l.text)) { /* handled above */ }
  else if (l.lvl !== 'warn') E(L.fileOf(l.src), 'load', `console ${l.lvl} during load: ${l.text.split('\n')[0].slice(0, 220)}`);
}

// ------------------------------------------------------------------ owner helpers
const mapFile = id => L.fileOf(DEFSRC.MAPS[id]) !== 'unknown' ? L.fileOf(DEFSRC.MAPS[id]) : guessRegion(id);
function guessRegion(id) {
  if (/^park/.test(id)) return 'content/park.js';
  if (/^suburb/.test(id)) return 'content/suburb.js';
  if (/^city/.test(id)) return 'content/city.js';
  if (/^construction/.test(id)) return 'content/construction.js';
  if (/^lumen/.test(id)) return 'content/lumen.js';
  if (/^under|^parade/.test(id)) return 'content/underground.js';
  return 'unknown';
}
const FAILED = new Set(Object.entries(loaded).filter(([, ok]) => !ok).map(([f]) => 'content/' + f.replace(/^\.\//, '')));
const regionPending = id => FAILED.has(guessRegion(id));
const regFile = (t, id) => L.fileOf(DEFSRC[t][id]);
const itemSrc = (it, mapId) => L.fileOf(SRC.get(it) || DEFSRC.MAPS[mapId]) === 'unknown' ? mapFile(mapId) : L.fileOf(SRC.get(it) || DEFSRC.MAPS[mapId]);
const MUSIC_OK = n => n == null || n === 'none' || !!MUSIC[n];
const artOk = a => ENEMY_ART_IDS.includes(a);
const hint = (id, pool) => { const s = L.suggest(String(id), pool); return s.length ? ` (did you mean ${s.map(x => `'${x}'`).join(', ')}?)` : ''; };

// ------------------------------------------------------------------ flag bookkeeping
const SETS = new Map(), READS = new Map(), DYNSET = [];
// audit recorder (tools/validate_audit.js): what scripts give/battle/shop/say, and from where
const AUD = { cur: null, battles: [], gives: [], shops: [], music: [], warps: [], palGrants: [], runs: [], text: new Map(), itemUse: new Map() };
const GATEREADS = new Map(); // flag -> Set('<when label> (file)') read inside a `when` (visibility / gate)
const audRec = (list, o) => { if (AUD.cur) list.push({ ...AUD.cur, ...o }); };
const addLoc = (M, k, loc) => { if (!M.has(k)) M.set(k, new Set()); if (loc) M.get(k).add(loc); };

// ------------------------------------------------------------------ data checks
say('checking data…');
const ITEM_KINDS = ['food', 'battle', 'gear', 'charm', 'key', 'snack'];
const SKILL_TARGETS = ['enemy', 'allEnemies', 'ally', 'allAllies', 'self', 'randomEnemies']; // randomEnemies: battle.js extension (hits:[min,max])
for (const [id, m] of Object.entries(MEMBERS)) {
  const f = regFile('MEMBERS', id);
  for (const s of m.skills || []) {
    if (!Array.isArray(s) || s.length < 2) { E(f, 'data', `MEMBERS.${id}.skills entry ${JSON.stringify(s)} is not [lv, skillId]`); continue; }
    if (!SKILLS[s[1]]) E(f, 'data', `MEMBERS.${id} learns unknown skill '${s[1]}' at Lv${s[0]}${hint(s[1], Object.keys(SKILLS))}`);
  }
  if (!m.base) E(f, 'data', `MEMBERS.${id} has no base stats`);
  if (!PARTY_IDS.includes(id)) W('art/characters.js', 'art', `member '${id}' has no party sprite in characters.js PARTY`);
}
for (const [id, s] of Object.entries(SKILLS)) {
  const f = regFile('SKILLS', id);
  if (s.target && !SKILL_TARGETS.includes(s.target)) W(f, 'data', `SKILLS.${id}.target '${s.target}' not one of ${SKILL_TARGETS.join('|')}`);
}
for (const [id, it] of Object.entries(ITEMS)) {
  const f = regFile('ITEMS', id);
  if (it.kind && !ITEM_KINDS.includes(it.kind)) W(f, 'data', `ITEMS.${id}.kind '${it.kind}' not one of ${ITEM_KINDS.join('|')}`);
  if (!it.name) E(f, 'data', `ITEMS.${id} has no name`);
  for (const w of it.who || []) if (!MEMBERS[w]) W(f, 'data', `ITEMS.${id}.who references unknown member '${w}'`);
}
for (const [id, p] of Object.entries(PALS)) {
  const f = regFile('PALS', id);
  // critter:true pals (quest friends, no enemy) are drawn from art/critters.js by menus.js palSprite and battle.js doPal
  if (p.critter) { if (!CRITTER_IDS) I(f, 'art', `PALS.${id} is a critter pal but art/critters.js did not load; art not checked`); else if (!CRITTER_IDS.includes(p.art || id)) E(f, 'art', `PALS.${id} (critter pal) art '${p.art || id}' not in CRITTER_IDS${hint(p.art || id, CRITTER_IDS)}`); }
  else if (!artOk(p.art || id)) E(f, 'art', `PALS.${id} art '${p.art || id}' not in ENEMY_ART_IDS${hint(p.art || id, ENEMY_ART_IDS)}`);
  if (!p.assist) W(f, 'data', `PALS.${id} has no assist move`);
}
const palRefs = new Set();
for (const [id, e] of Object.entries(ENEMIES)) {
  const f = regFile('ENEMIES', id);
  if (!artOk(e.art || id)) {
    if (e.artFallback && artOk(e.artFallback)) I(f, 'art', `ENEMIES.${id} art '${e.art || id}' not drawn yet — battle and overworld use artFallback '${e.artFallback}'`);
    else E(f, 'art', `ENEMIES.${id} art '${e.art || id}' not in ENEMY_ART_IDS (renders as "?" blob)${e.artFallback ? ` and artFallback '${e.artFallback}' doesn't exist either` : ''}${hint(e.art || id, ENEMY_ART_IDS)}`);
  }
  if (e.pal) { palRefs.add(e.pal); if (!PALS[e.pal]) E(f, 'data', `ENEMIES.${id}.pal '${e.pal}' not in PALS${hint(e.pal, Object.keys(PALS))}`); }
  for (const d of e.drops || []) if (!ITEMS[d.item]) E(f, 'data', `ENEMIES.${id} drops unknown item '${d.item}'${hint(d.item, Object.keys(ITEMS))}`);
  if (!Array.isArray(e.moves) || !e.moves.length) W(f, 'data', `ENEMIES.${id} has no moves`);
  for (const k of ['hp', 'off', 'def', 'spd', 'exp', 'lv']) if (typeof e[k] !== 'number' || isNaN(e[k])) E(f, 'data', `ENEMIES.${id}.${k} is not a number (${e[k]})`);
  if (e.music && !MUSIC_OK(e.music)) W(f, 'music', `ENEMIES.${id}.music '${e.music}' not in MUSIC`);
}
for (const id of Object.keys(PALS)) if (!palRefs.has(id) && !PALS[id].critter) I(regFile('PALS', id), 'data', `PALS.${id} is not referenced by any ENEMIES.pal (cannot be befriended)`);
for (const [id, enc] of Object.entries(ENCOUNTERS)) {
  const f = regFile('ENCOUNTERS', id);
  if (!Array.isArray(enc.enemies) || !enc.enemies.length) { E(f, 'data', `ENCOUNTERS.${id} has no enemies list`); continue; }
  for (const e of enc.enemies) if (!ENEMIES[e]) E(f, 'data', `ENCOUNTERS.${id} uses unknown enemy '${e}'${hint(e, Object.keys(ENEMIES))}`);
  if (enc.music && !MUSIC_OK(enc.music)) W(f, 'music', `ENCOUNTERS.${id}.music '${enc.music}' not in MUSIC (${Object.keys(MUSIC).join(',')})`);
}
for (const [id, s] of Object.entries(SHOPS)) {
  const f = regFile('SHOPS', id);
  if (!Array.isArray(s.items) || !s.items.length) { E(f, 'data', `SHOPS.${id} has no items`); continue; }
  for (const it of s.items) {
    if (!ITEMS[it]) E(f, 'data', `SHOPS.${id} sells unknown item '${it}'${hint(it, Object.keys(ITEMS))}`);
    else if (!(ITEMS[it].price > 0)) W(f, 'data', `SHOPS.${id} sells '${it}' which has no price (${ITEMS[it].price})`);
  }
}

// ------------------------------------------------------------------ state variants for `when` + smoke tests
function makeState(late, ctxRef) {
  const st = new GameState();
  try { st.addMember('shelly', late ? 30 : 1); } catch {}
  if (late) for (const id of Object.keys(MEMBERS)) { try { st.addMember(id, 30); } catch {} }
  st.coins = late ? 9999 : 0; st.chapter = late ? 9 : 0;
  // record scripted Friend Book grants (state.pals[id] = true) for the pal audit
  st.pals = new Proxy({}, { set(t, k, v) { if (v && typeof k === 'string') audRec(AUD.palGrants, { pal: k, map: AUD.cur?.home }); t[k] = v; return true; } });
  const of = st.flag.bind(st), os = st.set.bind(st);
  st.flag = n => { AUD.cur?.run?.reads.add(n); if (CTX.gate) addLoc(GATEREADS, n, `${CTX.gate} (${CTX.file()})`); addLoc(READS, n, ctxRef.loc()); if (typeof n !== 'string') W(ctxRef.file(), 'flag', `flag() called with non-string ${String(n)} in ${ctxRef.label()}`); return late ? (VALUED.has(n) ? (st.flags[n] ?? 1) : true) : of(n); };
  st.set = (n, v) => { AUD.cur?.run?.sets.add(n); addLoc(SETS, n, ctxRef.loc()); os(n, v); };
  if (late) { st.has = id => { checkItem(id, ctxRef, 'has'); return true; }; st.count = id => { checkItem(id, ctxRef, 'count'); return 9; }; }
  else { const oh = st.has.bind(st), oc = st.count.bind(st); st.has = id => { checkItem(id, ctxRef, 'has'); return oh(id); }; st.count = id => { checkItem(id, ctxRef, 'count'); return oc(id); }; }
  return st;
}
const CTX = { file: () => 'unknown', loc: () => null, label: () => '?' };
// flags that hold numbers/values (set(name, <not true>)) — the late-game state returns 1 for these instead of true
const VALUED = new Set();
for (const p of [...(await listDir('src/content/'))]) { const t = await text(p); if (t) for (const m of t.matchAll(/\.set\(\s*['"`]([^'"`$]+)['"`]\s*,\s*(?!true\b)/g)) VALUED.add(m[1]); }
const STATE_A = makeState(false, CTX), STATE_B = makeState(true, CTX);
function checkItem(id, ctx, verb) {
  if (verb !== 'give' && typeof id === 'string') { if (!AUD.itemUse.has(id)) AUD.itemUse.set(id, new Set()); if (AUD.itemUse.get(id).size < 6) AUD.itemUse.get(id).add(`${verb} in ${ctx.label()}`); }
  if (!ITEMS[id]) dyn('error', ctx, 'item', id, `${verb}('${id}'): unknown item${hint(id, Object.keys(ITEMS))}`);
}
const STATIC_KEYS = new Set();
function dyn(sev, ctx, kind, id, msg) {
  const f = ctx.file();
  if (STATIC_KEYS.has(`${kind}:${id}:${f}`)) return;
  issue(sev, f, 'script', `${msg} — in ${ctx.label()}`);
}
function evalWhen(fn, ctxF, label, ctxL) {
  if (typeof fn !== 'function') { if (fn != null) E(ctxF, 'when', `${label}: when is not a function (${typeof fn})`); return; }
  CTX.file = () => ctxF; CTX.loc = () => ctxF; CTX.label = () => label; CTX.gate = label;
  try { for (const st of [STATE_A, STATE_B]) { try { fn(st); } catch (e) { E(L.fileOf(L.srcFromStack(e.stack)) !== 'unknown' ? L.fileOf(L.srcFromStack(e.stack)) : ctxF, 'when', `${label}: when() throws: ${e.message} (${L.srcFromStack(e.stack) || ''})`); break; } } } finally { CTX.gate = null; }
}

// ------------------------------------------------------------------ build maps
say('building maps…');
const BUILT = {};
const BUILD_ERR = {};
for (const id of Object.keys(MAPS)) {
  CURMAP = id;
  const before = LOG.length;
  try {
    const map = buildMap(id);
    BUILT[id] = map;
  } catch (e) {
    BUILD_ERR[id] = e;
    const s = L.srcFromStack(e.stack);
    const sc = L.srcFromStack(e.stack, /^content\//);
    const chain = L.stackChain(e.stack);
    E(sc ? L.fileOf(sc) : (s ? L.fileOf(s) : mapFile(id)), 'build', `map '${id}' THROWS during buildMap: ${e.message} (at ${chain || 'no stack'})`);
  }
  for (const l of LOG.slice(before)) {
    if (/extendMap hook failed/.test(l.text)) E(L.fileOf(L.srcFromStack(l.err?.stack)) || 'unknown', 'build', `extendMap('${id}') hook throws: ${(l.err?.message || l.text).slice(0, 200)} (${L.srcFromStack(l.err?.stack) || ''})`);
    else { issue(l.lvl === 'warn' ? 'warn' : 'error', l.csrc ? L.fileOf(l.csrc) : (l.src ? L.fileOf(l.src) : mapFile(id)), 'build', `console ${l.lvl} while building '${id}': ${l.text.split('\n')[0].slice(0, 200)}${l.csrc ? ` (${l.csrc})` : ''}`); }
  }
}
// hooks targeting maps that don't exist
{ const perSrc = {}; for (const hooks of Object.values(MAP_HOOKS)) for (const h of hooks) perSrc[h._src] = (perSrc[h._src] || 0) + 1;
  for (const [id, hooks] of Object.entries(MAP_HOOKS)) if (!MAPS[id]) for (const h of hooks) issue(perSrc[h._src] > 1 ? 'info' : 'warn', L.fileOf(h._src), 'link', `extendMap('${id}') but map '${id}' is not defined (${h._src})`); }

// ------------------------------------------------------------------ per-map checks
say('checking maps…');
const SUMMARY = [];
const REACH = {}; // mapId -> { W: Walk, union: reachable cells from any spawn }
const SOFTLOCK = []; // spawns with no walkable exit; resolved after the smoke runs (a reachable script may g.warp out)
const UNREACH = [];  // warps unreachable from some spawn; re-checked after the smoke runs with scripted in-map warps
const PRESENT_FLAGS = new Map(); // flag -> [where]
const SCRIPTWARPS = {}; // mapId -> Set('to:spawn')
const ACTOR_IDS = m => new Set([...m.npcs.map(n => n.id), ...Object.keys(MEMBERS), ...PARTY_IDS, 'player', 'leader', '_pal', ...m.enemies.map(e => e.id)]);
const where = (m, px, py) => `${m.id} tile ${L.tileOf(px, py)}`;

for (const [id, m] of Object.entries(BUILT)) {
  const mf = mapFile(id);
  const def = m.def;
  if (!(def.w > 0 && def.h > 0)) E(mf, 'map', `map '${id}' has bad size ${def.w}x${def.h}`);
  if (def.music && !MUSIC_OK(def.music)) W(mf, 'music', `map '${id}' music '${def.music}' not in MUSIC (${Object.keys(MUSIC).join(',')})`);
  if (!def.music) I(mf, 'music', `map '${id}' has no music`);
  const inB = (x, y) => x >= 0 && y >= 0 && x < m.pw && y < m.ph;
  const optCol = L.collisionVariant(m, true), pesCol = L.collisionVariant(m, false);
  const solidOpt = (x, y) => solidAt(optCol, x, y);

  // props
  for (const p of m.props) if (p.when) evalWhen(p.when, itemSrc(p, id), `prop '${p.name}' @ ${where(m, p.x, p.y - 1)}`);
  // spawns
  const spawns = Object.entries(m.spawnPoints);
  if (!spawns.length) W(mf, 'spawn', `map '${id}' has no named spawn points (no m.spawn / m.start)`);
  for (const [sn, s] of spawns) {
    const f = L.fileOf(SPAWNSRC[id]?.[sn]) !== 'unknown' ? L.fileOf(SPAWNSRC[id]?.[sn]) : mf;
    if (!inB(s.x, s.y)) E(f, 'spawn', `spawn '${id}:${sn}' out of bounds at ${L.tileOf(s.x, s.y)} (map ${m.w}x${m.h})`);
    else if (!['down', 'up', 'left', 'right'].includes(s.dir)) W(f, 'spawn', `spawn '${id}:${sn}' bad dir '${s.dir}'`);
  }
  // NPCs
  const ids = new Map();
  for (const n of m.npcs) {
    const f = itemSrc(n, id);
    const lbl = n.kind === 'present' ? `present '${n.flag}' (${n.item}) @ ${where(m, n.x, n.y)}` : `npc '${n.id}' @ ${where(m, n.x, n.y)}`;
    if (!inB(n.x, n.y)) E(f, 'bounds', `${lbl} is outside map bounds (${m.w}x${m.h})`);
    if (ids.has(n.id) && n.kind !== 'present') W(f, 'npc', `duplicate npc id '${n.id}' on '${id}' (${ids.get(n.id)} and ${L.tileOf(n.x, n.y)}) — g.npc('${n.id}') only finds the first`);
    ids.set(n.id, L.tileOf(n.x, n.y));
    if (n.when) evalWhen(n.when, f, lbl);
    if (n.party && !PARTY_IDS.includes(n.party)) E(f, 'art', `${lbl} party sprite '${n.party}' unknown (PARTY_IDS: ${PARTY_IDS.join(',')})`);
    if (n.enemyArt && !artOk(n.enemyArt)) W(f, 'art', `${lbl} enemyArt '${n.enemyArt}' not in ENEMY_ART_IDS (renders "?")${hint(n.enemyArt, ENEMY_ART_IDS)}`);
    if (n.prop && n.kind !== 'phone' && !PROP_NAMES.includes(n.prop)) W(f, 'art', `${lbl} prop sprite '${n.prop}' not in PROP_NAMES (invisible)`);
    if (n.critter && CRITTER_IDS && !CRITTER_IDS.includes(n.critter)) W(f, 'art', `${lbl} critter '${n.critter}' not in CRITTER_IDS${hint(n.critter, CRITTER_IDS)}`);
    if (!n.party && !n.look && !n.enemyArt && !n.critter && !n.prop && !n.canvas && !n.kind) W(f, 'art', `${lbl} has no look/party/enemyArt/prop — invisible NPC`);
    if (n.talk && !L.isGen(n.talk)) E(f, 'script', `${lbl} talk is not a generator function (function*) — will crash runScript`);
    if (!n.talk && !n.text && !n.kind && !(n.when && n.solid === false)) I(f, 'npc', `${lbl} has no talk/text`);
    if (n.text) { const b = L.badText(n.text); if (b) W(f, 'text', `${lbl}: ${b}`); }
    if (n.kind === 'present') {
      if (!ITEMS[n.item]) E(f, 'item', `${lbl}: unknown item '${n.item}'${hint(n.item, Object.keys(ITEMS))}`);
      if (!n.flag || n.flag === 'undefined') E(f, 'present', `${lbl}: present has no flag`);
      else { if (!PRESENT_FLAGS.has(n.flag)) PRESENT_FLAGS.set(n.flag, []); PRESENT_FLAGS.get(n.flag).push({ f, w: where(m, n.x, n.y) }); addLoc(SETS, n.flag, `${f} (present)`); }
    }
    if (inB(n.x, n.y) && solidOpt(n.x, n.y - 2)) issue(n.wander ? 'warn' : 'info', f, 'collision', `${lbl} stands inside solid collision${n.wander ? ' (and wanders — will be stuck)' : ''}`);
  }
  // checks / triggers
  for (const c of m.checks) {
    const f = itemSrc(c, id);
    if (c.when) evalWhen(c.when, f, `check @ ${where(m, c.x, c.y)}`);
    if (c.kind !== 'bench' && c.script && !L.isGen(c.script)) E(f, 'script', `check @ ${where(m, c.x, c.y)} script is not a generator function`);
    if (c.kind !== 'bench' && !c.script) W(f, 'check', `check @ ${where(m, c.x, c.y)} has no script`);
  }
  for (const t of m.triggers) {
    const f = itemSrc(t, id);
    if (t.when) evalWhen(t.when, f, `trigger @ ${where(m, t.x, t.y)}`);
    if (!L.isGen(t.script)) E(f, 'script', `trigger @ ${where(m, t.x, t.y)} script is not a generator function`);
    if (typeof t.once === 'string') addLoc(SETS, t.once, `${f} (trigger once)`);
  }
  for (const s of m.enterScripts) if (!L.isGen(s)) E(itemSrc(s, id), 'script', `onEnter script on '${id}' is not a generator function`);
  // warps
  for (const w of m.warps) {
    const f = itemSrc(w, id);
    const lbl = `${w.door ? 'door' : 'warp'} @ ${where(m, w.x, w.y)} → ${w.to}:${w.spawn ?? `(${w.tx},${w.ty})`}`;
    if (w.when) evalWhen(w.when, f, lbl);
    if (w.blocked && !L.isGen(w.blocked)) E(f, 'script', `${lbl} .blocked is not a generator function (used with yield*)`);
    if (!MAPS[w.to]) { issue(regionPending(w.to) ? 'warn' : 'error', f, 'link', `${lbl}: target map '${w.to}' does not exist${regionPending(w.to) ? ` (${guessRegion(w.to)} not loaded yet)` : hint(w.to, Object.keys(MAPS))}`); continue; }
    const tm = BUILT[w.to];
    if (!tm) continue; // build error reported already
    if (w.spawn) { if (!tm.spawnPoints[w.spawn]) E(f, 'link', `${lbl}: spawn '${w.spawn}' not defined in '${w.to}' (has: ${Object.keys(tm.spawnPoints).join(', ') || 'none'})`); }
    else if (typeof w.tx === 'number') {
      if (!(w.tx >= 0 && w.ty >= 0 && w.tx < tm.w && w.ty < tm.h)) E(f, 'link', `${lbl}: explicit target tile out of bounds of '${w.to}' (${tm.w}x${tm.h})`);
      else if (!boxFree(L.collisionVariant(tm, true), w.tx * 16 + 8, w.ty * 16 + 14)) E(f, 'link', `${lbl}: explicit target tile is solid in '${w.to}'`);
    } else E(f, 'link', `${lbl}: warp has neither spawn name nor coordinates`);
    if (w.x + w.w <= 0 || w.y + w.h <= 0 || w.x >= m.pw || w.y >= m.ph) E(f, 'bounds', `${lbl}: warp rect entirely outside map`);
  }
  // enemies
  for (const e of m.enemies) {
    const f = itemSrc(e, id);
    const lbl = `m.enemy('${e.id}') @ ${where(m, e.x, e.y)}`;
    if (e.when) evalWhen(e.when, f, lbl);
    if (typeof e.once === 'string') addLoc(SETS, e.once, `${f} (enemy once)`);
    if (!ENEMIES[e.id]) {
      if (ENCOUNTERS[e.id]) E(f, 'enemy', `${lbl}: '${e.id}' is an ENCOUNTER id, not an ENEMY id — overworld battle will start enemies:['${e.id}']; use m.enemy(<enemyId>, x, y, {encounter:'${e.id}'})`);
      else E(f, 'enemy', `${lbl}: unknown enemy '${e.id}'${hint(e.id, Object.keys(ENEMIES))}`);
    }
    if (e.encounter && !ENCOUNTERS[e.encounter]) E(f, 'enemy', `${lbl}: encounter '${e.encounter}' not in ENCOUNTERS`);
    if (ENEMIES[e.id] && !artOk(ENEMIES[e.id].art || e.id) && !artOk(ENEMIES[e.id].artFallback)) W(f, 'art', `${lbl}: enemy art '${ENEMIES[e.id].art || e.id}' not drawn and no valid artFallback — the overworld sprite is the "?" blob`);
    if (!inB(e.x, e.y)) E(f, 'bounds', `${lbl} outside map bounds`);
    else if (solidOpt(e.x, e.y - 2)) W(f, 'collision', `${lbl} placed inside solid collision`);
    for (const [sn, s] of spawns) if (Math.hypot(s.x - e.x, s.y - e.y) < 56 && !e.when && !e.once) W(f, 'enemy', `${lbl} is within ${Math.round(Math.hypot(s.x - e.x, s.y - e.y))}px of spawn '${sn}' — battle on arrival`);
  }
  for (const z of m.spawnZones) {
    const f = itemSrc(z, id);
    for (const row of z.table || []) {
      const eid = Array.isArray(row) ? row[0] : row;
      if (!ENEMIES[eid]) E(f, 'enemy', `m.spawns on '${id}': unknown enemy '${eid}'${hint(eid, Object.keys(ENEMIES))}`);
      else if (!artOk(ENEMIES[eid].art || eid) && !artOk(ENEMIES[eid].artFallback)) W(f, 'art', `m.spawns on '${id}': enemy '${eid}' art '${ENEMIES[eid].art || eid}' not drawn and no valid artFallback — overworld shows the "?" blob`);
    }
    for (const zz of z.zones) {
      if (zz.x < 0 || zz.y < 0 || zz.x + zz.w > m.pw || zz.y + zz.h > m.ph) W(f, 'bounds', `m.spawns zone ${L.tileOf(zz.x, zz.y)} ${zz.w / 16}x${zz.h / 16} extends outside '${id}'`);
      let ok = 0; for (let k = 0; k < 40; k++) { const x = zz.x + 8 + Math.random() * Math.max(1, zz.w - 16), y = zz.y + 8 + Math.random() * Math.max(1, zz.h - 16); if (boxFree(optCol, x, y)) ok++; }
      if (!ok) W(f, 'enemy', `m.spawns zone ${L.tileOf(zz.x, zz.y)} ${zz.w / 16}x${zz.h / 16} on '${id}' is fully solid — no enemies will spawn`);
    }
  }

  // ---------------------------------------------------------------- reachability
  const W1 = new L.Walk(m, optCol), W2 = new L.Walk(m, pesCol);
  REACH[id] = { W: W1 };
  const staticNpcs = m.npcs.filter(n => !n.when && !n.wander && n.solid !== false);
  const W3 = new L.Walk(m, optCol, staticNpcs);
  const selfDest = w => w.spawn ? m.spawnPoints[w.spawn] : (typeof w.tx === 'number' ? { x: w.tx * 16 + 8, y: w.ty * 16 + 14 } : null);
  const selfWarps = m.warps.filter(w => w.to === id && selfDest(w));
  const floodFrom = (Wk, seed) => {
    let seeds = [seed], seen = Wk.flood(seeds);
    for (let it = 0; it < 30; it++) {
      let grew = false;
      for (const w of selfWarps) if (Wk.reachWarp(seen, w)) { const s = selfDest(w); const k = Wk.snap(s.x, s.y, 6); if (k >= 0 && !seen[k]) { seeds.push(k); grew = true; } }
      if (!grew) break; seen = Wk.flood(seeds);
    }
    return seen;
  };
  for (const w of selfWarps) { const d = selfDest(w); if (!W1.isFree(d.x, d.y) && W1.snap(d.x, d.y, 6) < 0) E(itemSrc(w, id), 'collision', `in-map warp @ ${where(m, w.x, w.y)} lands at ${L.tileOf(d.x, d.y)} which is inside solid collision`); }
  const exits = m.warps.filter(w => w.to !== id);
  const seeds = spawns.length ? spawns : [['(default start)', m.start]];
  const union = new Uint8Array(W1.nx * W1.ny);
  const unreachFrom = new Map(exits.map(w => [w, []]));
  for (const [sn, s] of seeds) {
    const f = L.fileOf(SPAWNSRC[id]?.[sn]) !== 'unknown' ? L.fileOf(SPAWNSRC[id]?.[sn]) : mf;
    if (inB(s.x, s.y) && !W1.isFree(s.x, s.y)) E(f, 'collision', `spawn '${id}:${sn}' at ${L.tileOf(s.x, s.y)} is INSIDE SOLID collision — player arrives stuck`);
    else if (inB(s.x, s.y) && !W2.isFree(s.x, s.y)) W(f, 'collision', `spawn '${id}:${sn}' at ${L.tileOf(s.x, s.y)} is inside a conditional (when) prop's collision`);
    const k = W1.snap(s.x, s.y, 6);
    if (k < 0) continue;
    const seen = floodFrom(W1, k);
    for (let i = 0; i < union.length; i++) if (seen[i]) union[i] = 1;
    let any = false;
    for (const w of exits) { if (W1.reachWarp(seen, w)) any = true; else unreachFrom.get(w).push(sn); }
    if (exits.length && !any) SOFTLOCK.push({ id, sn, f, seen, k, m, exits, W: W1, msg: `spawn '${id}:${sn}' at ${L.tileOf(s.x, s.y)} cannot reach ANY exit warp (soft-lock unless a script warps out); reachable area ${(seen.count * 4 / 256) | 0} tiles` });
    // NPC blocking (static, non-wandering, unconditional NPCs)
    if (staticNpcs.length) {
      const k3 = W3.snap(s.x, s.y, 6);
      const seen3 = k3 >= 0 ? floodFrom(W3, k3) : new Uint8Array(union.length);
      for (const w of exits) if (W1.reachWarp(seen, w) && !W3.reachWarp(seen3, w)) {
        const blockers = staticNpcs.filter(n => {
          let a = false, b = false;
          for (let dy = -10; dy <= 10; dy += 2) for (const dx of [-14, -12, 12, 14]) { const kk = W1.idx(n.x + dx, n.y + dy); if (kk < 0) continue; if (seen3[kk]) a = true; else if (seen[kk]) b = true; }
          for (let dx = -14; dx <= 14; dx += 2) for (const dy of [-10, -8, 8, 10]) { const kk = W1.idx(n.x + dx, n.y + dy); if (kk < 0) continue; if (seen3[kk]) a = true; else if (seen[kk]) b = true; }
          return a && b;
        }).map(n => `'${n.id}' ${L.tileOf(n.x, n.y)}`);
        W(itemSrc(w, id), 'reach', `static NPC(s) block the route from spawn '${sn}' to ${w.door ? 'door' : 'warp'} → ${w.to}:${w.spawn} @ ${where(m, w.x, w.y)}${blockers.length ? ' — likely ' + blockers.join(', ') : ''}`);
      }
    }
  }
  for (const w of exits) {
    const miss = unreachFrom.get(w); const f = itemSrc(w, id);
    const lbl = `${w.door ? 'door' : 'warp'} → ${w.to}:${w.spawn ?? `(${w.tx},${w.ty})`} @ ${where(m, w.x, w.y)} (rect ${w.w}x${w.h}px)`;
    if (miss.length === seeds.length) {
      const msg = `${lbl} is UNREACHABLE from every spawn (${seeds.map(s => s[0]).join(', ')})`;
      E(f, 'reach', msg); UNREACH.push({ id, w, miss, msg });
    } else if (miss.length) { const msg = `${lbl} unreachable from spawn(s) ${miss.map(s => `'${s}'`).join(', ')} (reachable from others)`; W(f, 'reach', msg); UNREACH.push({ id, w, miss, msg }); }
    else {
      // reachable optimistically; pessimistic?
      let okP = false; for (const [, s] of seeds) { const k = W2.snap(s.x, s.y, 6); if (k >= 0 && W2.reachWarp(W2.flood([k]), w)) { okP = true; break; } }
      if (!okP) I(f, 'reach', `${lbl} reachable only once a conditional (when) prop is hidden`);
    }
  }
  REACH[id].union = union;
  if (!exits.length) I(mf, 'reach', `map '${id}' has no warps out (relies on scripts)`);
  // NPC talk / presents / checks / triggers reachability (union over spawns)
  for (const n of m.npcs) {
    if (!inB(n.x, n.y)) continue;
    const f = itemSrc(n, id);
    const talky = n.talk || n.text || n.kind === 'present' || n.kind === 'phone';
    if (!talky) continue;
    if (!W1.reachTalk(union, n)) {
      if (n.kind === 'present') E(f, 'reach', `present '${n.flag}' (${n.item}) @ ${where(m, n.x, n.y)} cannot be reached/opened from any spawn`);
      else W(f, 'reach', `${n.kind === 'phone' ? 'phone' : `npc '${n.id}'`} @ ${where(m, n.x, n.y)} cannot be talked to from any reachable spot${n.when ? ' (has when — may be cutscene-only)' : ''}`);
    }
  }
  for (const c of m.checks) if (!W1.reachCheck(union, c)) W(itemSrc(c, id), 'reach', `${c.kind === 'bench' ? 'bench' : 'check'} @ ${where(m, c.x, c.y)} cannot be examined from any reachable spot`);
  for (const t of m.triggers) if (!W1.reachRect(union, t)) W(itemSrc(t, id), 'reach', `trigger @ ${where(m, t.x, t.y)} ${t.w / 16}x${t.h / 16} is never stepped on (unreachable)`);
  for (const [sn, s] of spawns) for (const t of m.triggers) if (!t.when && s.x >= t.x && s.x <= t.x + t.w && s.y >= t.y && s.y <= t.y + t.h) I(itemSrc(t, id), 'trigger', `trigger @ ${where(m, t.x, t.y)} fires immediately on arrival at spawn '${sn}'`);

  if (params.get('map') === id) {
    // ASCII debug view: # solid tile, . reachable, ' ' walkable-but-unreached, S spawn, W warp, N npc, P present, E enemy, C check
    const rows = [];
    for (let ty = 0; ty < m.h; ty++) {
      let r = '';
      for (let tx = 0; tx < m.w; tx++) {
        const x0 = tx * 16, y0 = ty * 16;
        let ch = '#';
        if (W1.anyIn(union, x0, y0, x0 + 15, y0 + 15)) ch = '.'; else if (W1.anyIn(new Uint8Array(W1.free), x0, y0, x0 + 15, y0 + 15)) ch = ' ';
        const inT = (o) => o.x >= x0 && o.x < x0 + 16 && o.y - 1 >= y0 && o.y - 1 < y0 + 16;
        if (m.checks.some(c => c.x === x0 && c.y === y0)) ch = 'C';
        if (m.enemies.some(inT)) ch = 'E';
        if (m.npcs.some(n => inT(n) && !n.kind)) ch = 'N';
        if (m.npcs.some(n => inT(n) && n.kind === 'present')) ch = 'P';
        if (m.warps.some(w => x0 + 8 >= w.x && x0 + 8 <= w.x + w.w && y0 + 8 >= w.y && y0 + 8 <= w.y + w.h)) ch = 'W';
        if (Object.values(m.spawnPoints).some(inT)) ch = 'S';
        r += ch;
      }
      rows.push(String(ty).padStart(3) + ' ' + r);
    }
    let hdr = '    '; for (let tx = 0; tx < m.w; tx++) hdr += tx % 10 === 0 ? String(tx / 10 % 10) : ' ';
    window.MAP_ASCII = `${id}  (# solid/unwalkable, . reached, blank = walkable but NOT reached, S spawn, W warp, N npc, P present, E enemy, C check)\n${hdr}\n` + rows.join('\n');
  }
  SUMMARY.push({ id, file: mf, name: m.name, w: m.w, h: m.h, props: m.props.length, npcs: m.npcs.filter(n => !n.kind).length, warps: m.warps.length,
    enemies: m.enemies.length + m.spawnZones.reduce((a, z) => a + (z.count || 0), 0), presents: m.npcs.filter(n => n.kind === 'present').length,
    checks: m.checks.length, triggers: m.triggers.length, spawns: Object.keys(m.spawnPoints).join(' '), music: def.music || '' });
  // liveliness: walkable tiles vs stuff to look at / talk to
  { let walk = 0; for (let ty = 0; ty < m.h; ty++) for (let tx = 0; tx < m.w; tx++) if (W1.anyIn(union, tx * 16, ty * 16, tx * 16 + 15, ty * 16 + 15)) walk++;
    const r = SUMMARY[SUMMARY.length - 1]; r.walk = walk;
    r.dens = walk ? +(100 * (m.props.length + m.checks.length) / walk).toFixed(1) : 0;
    r.npcd = walk ? +(1000 * m.npcs.filter(n => !n.kind).length / walk).toFixed(1) : 0;
    const devMap = /^dev|^test|^_/.test(id);
    if (walk >= 600 && r.dens < 5 && !devMap) W(mf, 'barren', `map '${id}' looks barren: ${m.props.length} props + ${m.checks.length} checks over ${walk} walkable tiles (${r.dens}/100 tiles; aim for 5+)`);
    if (walk >= 600 && r.npcd < 5 && !devMap) W(mf, 'barren', `map '${id}' has few NPCs: ${r.npcs} over ${walk} walkable tiles (${r.npcd}/1000 tiles; aim for 6+)`);
    // big empty stretches: reachable 12x8-tile windows with no prop/npc/check/enemy inside
    const occ = new Uint8Array(m.w * m.h);
    const mark = (px, py) => { const tx = Math.floor(px / 16), ty = Math.floor(py / 16); if (tx >= 0 && ty >= 0 && tx < m.w && ty < m.h) occ[ty * m.w + tx] = 1; };
    for (const p of m.props) mark(p.x, p.y - 1); for (const n of m.npcs) mark(n.x, n.y); for (const c of m.checks) mark(c.x, c.y); for (const e of m.enemies) mark(e.x, e.y);
    const reachT = new Uint8Array(m.w * m.h); for (let ty = 0; ty < m.h; ty++) for (let tx = 0; tx < m.w; tx++) reachT[ty * m.w + tx] = W1.anyIn(union, tx * 16, ty * 16, tx * 16 + 15, ty * 16 + 15) ? 1 : 0;
    const empties = [];
    const WX = 12, WY = 8;
    for (let ty = 0; ty + WY <= m.h; ty += 4) for (let tx = 0; tx + WX <= m.w; tx += 4) {
      let any = 0, rch = 0;
      for (let j = ty; j < ty + WY && !any; j++) for (let i = tx; i < tx + WX; i++) { if (occ[j * m.w + i]) { any = 1; break; } if (reachT[j * m.w + i]) rch++; }
      if (!any && rch >= WX * WY * 0.8 && !empties.some(e => Math.abs(e[0] - tx) < WX && Math.abs(e[1] - ty) < WY)) empties.push([tx, ty]);
    }
    r.empty = empties.length;
    if (empties.length) I(mf, 'barren', `map '${id}' has ${empties.length} empty ${WX}x${WY}-tile walkable stretch(es) with no prop/NPC/check: top-left tiles ${empties.slice(0, 30).map(e => `(${e[0]},${e[1]})`).join(' ')}`);
  }
}
function boxFree(colMap, x, y) {
  for (let yy = y - 5; yy <= y; yy += 2) for (let xx = x - 5; xx <= x + 5; xx += 2) if (solidAt(colMap, xx, yy)) return false;
  return !(solidAt(colMap, x + 5, y) || solidAt(colMap, x - 5, y) || solidAt(colMap, x + 5, y - 5) || solidAt(colMap, x - 5, y - 5));
}
for (const [flag, list] of PRESENT_FLAGS) if (list.length > 1) E(list[0].f, 'present', `present flag '${flag}' used ${list.length}x: ${list.map(x => `${x.w} (${x.f})`).join('; ')} — opening one opens all`);

// ------------------------------------------------------------------ static scan
say('scanning sources…');
const CONTENT_FILES = [...await listDir('src/content/'), ...await listDir('src/game/data/')];
const ENGINE_FILES = ['src/game/boot.js', 'src/game/script.js', 'src/game/state.js', 'src/game/battle.js', 'src/game/menus.js', 'src/game/dialogue.js', 'src/world/overworld.js', 'src/main.js'];
const USES = [];
const SRCTEXT = {};
for (const p of [...CONTENT_FILES, ...ENGINE_FILES]) {
  const t = await text(p); if (t == null) continue;
  SRCTEXT[p] = t;
  const file = p.slice(4);
  const engine = ENGINE_FILES.includes(p);
  for (const u of L.scanSource(file, t)) { u.engine = engine; USES.push(u); }
}
const SFX_NAMES = Object.keys(SFX);
const staticIssue = (sev, u, kind, id, msg) => { STATIC_KEYS.add(`${kind}:${id}:${u.file}`); issue(sev, u.file, 'static', `${u.file}:${u.line} ${msg}`); };
const STATIC_WARPS = new Set();
let skippedStatic = 0;
const NOTLOADED = new Set();
const FETCHED = new Set(performance.getEntriesByType('resource').filter(e => e.initiatorType !== 'fetch' && e.initiatorType !== 'xmlhttprequest').map(e => (e.name.match(/\/src\/([^?#]+\.js)/) || [])[1]).filter(Boolean));
const lineText = (u, d = 0) => (SRCTEXT['src/' + u.file] || '').split('\n').slice(Math.max(0, u.line - 1 - d), u.line).join('\n');
for (const u of USES) {
  if (u.kind === 'set') { addLoc(SETS, u.id, `${u.file}:${u.line}`); continue; }
  if (u.kind === 'setDyn') { const pre = u.id.replace(/^\.set\(\s*`/, '').replace(/\$\{[^}]*$/, ''); if (pre.length >= 3) DYNSET.push({ re: new RegExp('^' + pre.replace(/[.*+?^${}()|[\]\\]/g, '\\$&') + '.+$'), src: `${u.file}:${u.line}` }); else if (!u.engine) I(u.file, 'flag', `${u.file}:${u.line} fully-templated flag name in set() — cannot track`); continue; }
  if (u.kind === 'flag') { addLoc(READS, u.id, `${u.file}:${u.line}`); continue; }
  if (u.kind === 'setPrefix') { if (u.id.length >= 3) DYNSET.push({ re: new RegExp('^' + u.id.replace(/[.*+?^${}()|[\]\\]/g, '\\$&') + '.+$'), src: `${u.file}:${u.line}` }); continue; }
  if (u.engine) continue;
  if (FAILED.has(u.file) || !FETCHED.has(u.file)) { skippedStatic++; NOTLOADED.add(u.file); continue; }
  switch (u.kind) {
    case 'item': if (!ITEMS[u.id]) staticIssue('error', u, 'item', u.id, `${u.verb}('${u.id}'): unknown item${hint(u.id, Object.keys(ITEMS))}`); break;
    case 'battle': if (!ENCOUNTERS[u.id] && !ENEMIES[u.id]) staticIssue('error', u, 'battle', u.id, `battle('${u.id}'): not an ENCOUNTER or ENEMY id${hint(u.id, [...Object.keys(ENCOUNTERS), ...Object.keys(ENEMIES)])}`); break;
    case 'battleArr': for (const e of u.ids) if (!ENEMIES[e]) staticIssue('error', u, 'battle', e, `battle([...'${e}'...]): unknown enemy${hint(e, Object.keys(ENEMIES))}`); break;
    case 'warp':
      STATIC_WARPS.add(`${u.id}:${u.spawn ?? ''}`);
      if (!MAPS[u.id]) staticIssue(regionPending(u.id) ? 'warn' : 'error', u, 'warp', u.id, `warp('${u.id}'): map does not exist${regionPending(u.id) ? ` (${guessRegion(u.id)} not loaded yet)` : hint(u.id, Object.keys(MAPS))}`);
      else if (BUILT[u.id] && u.spawn && !BUILT[u.id].spawnPoints[u.spawn]) staticIssue('error', u, 'warp', u.id + ':' + u.spawn, `warp('${u.id}','${u.spawn}'): spawn not defined (has: ${Object.keys(BUILT[u.id].spawnPoints).join(', ')})`);
      else if (BUILT[u.id] && u.tx !== undefined && !(u.tx >= 0 && u.ty >= 0 && u.tx < BUILT[u.id].w && u.ty < BUILT[u.id].h)) staticIssue('error', u, 'warp', u.id, `warp('${u.id}', ${u.tx}, ${u.ty}): tile out of bounds (${BUILT[u.id].w}x${BUILT[u.id].h})`);
      break;
    case 'shop': if (!SHOPS[u.id]) staticIssue('error', u, 'shop', u.id, `shop('${u.id}'): unknown shop${hint(u.id, Object.keys(SHOPS))}`); break;
    case 'music': if (!MUSIC_OK(u.id)) staticIssue('warn', u, 'music', u.id, `music('${u.id}'): no such track (MUSIC: ${Object.keys(MUSIC).join(',')})`); break;
    case 'mapMusic': if (!MUSIC_OK(u.id)) staticIssue('warn', u, 'music', u.id, `music: '${u.id}' — no such track`); break;
    case 'join': if (!MEMBERS[u.id]) staticIssue('error', u, 'join', u.id, `join('${u.id}'): unknown member${hint(u.id, Object.keys(MEMBERS))}`); break;
    case 'learn': if (!MEMBERS[u.id] || !SKILLS[u.id2]) staticIssue('error', u, 'learn', u.id, `learn('${u.id}','${u.id2}'): unknown ${!MEMBERS[u.id] ? 'member' : 'skill'}`); break;
    case 'sfx': if (!SFX_NAMES.includes(u.id)) staticIssue('info', u, 'sfx', u.id, `sfx('${u.id}'): no such sound (silently ignored)${hint(u.id, SFX_NAMES)}`); break;
    case 'present': if (!ITEMS[u.id]) staticIssue('error', u, 'present', u.id, `present item '${u.id}' unknown${hint(u.id, Object.keys(ITEMS))}`); break;
    case 'enemyArt': if (!artOk(u.id)) staticIssue('warn', u, 'enemyArt', u.id, `enemyArt '${u.id}' not in ENEMY_ART_IDS${hint(u.id, ENEMY_ART_IDS)}`); break;
    case 'party': if (!PARTY_IDS.includes(u.id) && /^[a-z_]+$/.test(u.id)) staticIssue('warn', u, 'party', u.id, `party sprite '${u.id}' unknown (PARTY_IDS: ${PARTY_IDS.join(',')})`); break;
    case 'mEnemy': if (!ENEMIES[u.id]) staticIssue('error', u, 'mEnemy', u.id, `m.enemy('${u.id}'): not an ENEMY id${ENCOUNTERS[u.id] ? ' (it is an ENCOUNTER id — pass {encounter})' : hint(u.id, Object.keys(ENEMIES))}`); break;
    case 'prop': if (!PROP_NAMES.includes(u.id)) { if (u.guarded) staticIssue('info', u, 'prop', u.id, `prop '${u.id}' not in PROP_NAMES (guarded → silently skipped)`); else if (!/hasProp|PROP_NAMES|\bhas\(/.test(lineText(u, 1))) staticIssue('info', u, 'prop', u.id, `m.prop('${u.id}'): not in PROP_NAMES and no guard on the same/previous line — buildMap throws if this line runs`); } break;
    case 'defineMap': if (!MAPS[u.id]) staticIssue('error', u, 'defineMap', u.id, `defineMap('${u.id}') in source but map not registered (file failed to load?)`); break;
  }
}

// ------------------------------------------------------------------ smoke-run every script (mock g, two story states, two answer strategies)
say('smoke-testing scripts…');
PHASE = 'smoke';
const LOOPS = [];
let smokeRuns = 0, smokeFails = 0;
function mockG(st, ctx, variant) {
  const actors = () => ACTOR_IDS(ctx.cur);
  const chkActor = (verb, aid) => { if (ctx.cur && typeof aid === 'string' && !actors().has(aid)) dyn('warn', ctx, 'actor', aid, `${verb}('${aid}'): no such NPC on map '${ctx.cur.id}'${hint(aid, ctx.cur.npcs.map(n => n.id))}`); };
  const sayChk = (sp, tx) => {
    if (sp != null && typeof sp !== 'string') dyn('warn', ctx, 'say', '', `say(): speaker is ${typeof sp}`);
    const arr = Array.isArray(tx) ? tx : [tx];
    if (!arr.length) dyn('warn', ctx, 'say', '', 'say(): empty page array');
    for (const t of arr) { const b = L.badText(t); if (b && !(variant.late && typeof t === 'string')) dyn('warn', ctx, 'text', '', `say(${sp ? `'${sp}'` : 'null'}): ${b}`); }
  };
  const api = {
    get state() { return st; },
    get game() { return { state: st, overworld: L.ABSORB, scenes: [], push() {}, pop() {}, top() {} }; },
    say(sp, tx, o) { if (tx === undefined) { tx = sp; sp = null; } sayChk(sp, tx); audText(ctx, tx); },
    text(t) { sayChk(null, t); audText(ctx, t); },
    ask(a, b, c) {
      let tx, ch; if (Array.isArray(c)) { tx = b; ch = c; } else { tx = a; ch = b; }
      if (!Array.isArray(ch) || !ch.length) { dyn('error', ctx, 'ask', '', `ask(): choices is not a non-empty array (${JSON.stringify(ch)?.slice(0, 60)})`); return 0; }
      sayChk(Array.isArray(c) ? a : null, tx); audText(ctx, tx);
      for (const x of ch) if (typeof x !== 'string') dyn('warn', ctx, 'ask', '', `ask(): non-string choice ${String(x)}`);
      return variant.askLast ? ch.length - 1 : Math.min(variant.askIdx || 0, ch.length - 1);
    },
    wait() {}, fade() {}, flash() {}, shake() {},
    walk(aid, path) {
      chkActor('walk', aid);
      if (!Array.isArray(path)) { dyn('error', ctx, 'walk', '', `walk('${aid}'): path is not an array`); return; }
      for (const p of path) if (!Array.isArray(p) || typeof p[0] !== 'number' || typeof p[1] !== 'number') { dyn('error', ctx, 'walk', '', `walk('${aid}'): bad point ${JSON.stringify(p)} (want [tx,ty])`); break; }
        else if (ctx.cur && (p[0] < 0 || p[1] < 0 || p[0] >= ctx.cur.w || p[1] >= ctx.cur.h)) { dyn('warn', ctx, 'walk', '', `walk('${aid}'): point [${p}] outside map '${ctx.cur.id}' (${ctx.cur.w}x${ctx.cur.h})`); break; }
    },
    face(aid, d) { chkActor('face', aid); if (!['up', 'down', 'left', 'right'].includes(d)) dyn('warn', ctx, 'face', '', `face('${aid}', ${JSON.stringify(d)}): bad direction`); },
    emote(aid) { chkActor('emote', aid); },
    battle(spec, o) {
      if (typeof spec === 'string') { if (!ENCOUNTERS[spec] && !ENEMIES[spec]) dyn('error', ctx, 'battle', spec, `battle('${spec}'): not an ENCOUNTER or ENEMY${hint(spec, [...Object.keys(ENCOUNTERS), ...Object.keys(ENEMIES)])}`); }
      else if (Array.isArray(spec)) { for (const e of spec) if (!ENEMIES[e]) dyn('error', ctx, 'battle', e, `battle([...'${e}'...]): unknown enemy${hint(e, Object.keys(ENEMIES))}`); }
      else if (spec && typeof spec === 'object') { if (spec.encounter && !ENCOUNTERS[spec.encounter]) dyn('error', ctx, 'battle', spec.encounter, `battle({encounter:'${spec.encounter}'}): unknown`); for (const e of spec.enemies || []) if (!ENEMIES[e]) dyn('error', ctx, 'battle', e, `battle({enemies}): unknown enemy '${e}'`); }
      else dyn('error', ctx, 'battle', '', `battle(${String(spec)}): bad spec`);
      if (o?.music && !MUSIC_OK(o.music)) dyn('warn', ctx, 'music', o.music, `battle(..., {music:'${o.music}'}): no such track`);
      { const enc = typeof spec === 'string' ? spec : spec?.encounter;
        const ens = typeof spec === 'string' ? (ENCOUNTERS[spec]?.enemies || [spec]) : Array.isArray(spec) ? spec : (spec?.enemies || ENCOUNTERS[spec?.encounter]?.enemies || []);
        audRec(AUD.battles, { enemies: ens, enc, map: ctx.cur?.id }); }
      return variant.battle || 'win';
    },
    give(id, n = 1) { checkItem(id, ctx, 'give'); audRec(AUD.gives, { id, map: ctx.cur?.id }); try { st.give(id, n); } catch {} return true; },
    join(id, lv) { AUD.cur?.run?.ev.push(['join', id]); if (!MEMBERS[id]) dyn('error', ctx, 'join', id, `join('${id}'): unknown member${hint(id, Object.keys(MEMBERS))}`); else { try { st.addMember(id, lv || 1); } catch (e) { dyn('error', ctx, 'join', id, `join('${id}', ${lv}) throws in addMember: ${e.message}`); } } },
    leave(id) { AUD.cur?.run?.ev.push(['leave', id]); if (Array.isArray(st.party)) st.party = st.party.filter(x => x !== id); },
    learn(mid, sk) { if (!MEMBERS[mid]) dyn('error', ctx, 'learn', mid, `learn('${mid}'): unknown member`); if (!SKILLS[sk]) dyn('error', ctx, 'learn', sk, `learn(..,'${sk}'): unknown skill${hint(sk, Object.keys(SKILLS))}`); },
    warp(map, a, b) {
      if (!MAPS[map]) { dyn(regionPending(map) ? 'warn' : 'error', ctx, 'warp', map, `warp('${map}'): map does not exist${regionPending(map) ? ` (${guessRegion(map)} not loaded yet)` : hint(map, Object.keys(MAPS))}`); return; }
      (SCRIPTWARPS[ctx.home] ||= new Set()).add(`${map}:${typeof a === 'string' ? a : ''}`);
      if (ctx.cur?.id === ctx.home) audRec(AUD.warps, { to: map, spawn: typeof a === 'string' ? a : `(${a},${b})`, tx: typeof a === 'number' ? a : undefined, ty: typeof a === 'number' ? b : undefined });
      const tm = BUILT[map];
      if (tm && typeof a === 'string' && !tm.spawnPoints[a]) dyn('error', ctx, 'warp', map + ':' + a, `warp('${map}','${a}'): spawn not defined (has: ${Object.keys(tm.spawnPoints).join(', ')})`);
      if (tm && typeof a === 'number' && !(a >= 0 && b >= 0 && a < tm.w && b < tm.h)) dyn('error', ctx, 'warp', map, `warp('${map}', ${a}, ${b}): out of bounds (${tm.w}x${tm.h})`);
      if (tm) ctx.cur = tm;
    },
    shop(id) { audRec(AUD.shops, { id, map: ctx.cur?.id }); if (!SHOPS[id]) dyn('error', ctx, 'shop', id, `shop('${id}'): unknown shop${hint(id, Object.keys(SHOPS))}`); },
    chapter(n, t) { if (typeof n !== 'number' && !(typeof n === 'string' && n.trim())) dyn('warn', ctx, 'chapter', '', `chapter(${JSON.stringify(n)}): n must be a number or a heading string (menus.js chapterCard)`); if (typeof t !== 'string') dyn('warn', ctx, 'chapter', '', `chapter(${n}): missing title`); st.chapter = n; },
    objective(t) { const b = L.badText(t); if (b) dyn('warn', ctx, 'objective', '', `objective(): ${b}`); st.objective = t; },
    toast(t) { const b = L.badText(t); if (b) dyn('warn', ctx, 'toast', '', `toast(): ${b}`); },
    music(n) { audRec(AUD.music, { id: n, map: ctx.cur?.id }); if (!MUSIC_OK(n)) dyn('warn', ctx, 'music', n, `music('${n}'): no such track (MUSIC: ${Object.keys(MUSIC).join(',')})`); },
    sfx(n) { if (!SFX_NAMES.includes(n)) dyn('warn', ctx, 'sfx', n, `sfx('${n}'): no such sound${hint(n, SFX_NAMES)}`); },
    flag: n => st.flag(n),
    set: (n, v = true) => { if (typeof n !== 'string' || !n) dyn('error', ctx, 'set', '', `set(${String(n)}): bad flag name`); st.set(n, v); },
    unset: n => { delete st.flags[n]; },
    has: id => st.has(id), count: id => st.count(id),
    take: (id, n) => { checkItem(id, ctx, 'take'); try { st.take(id, n); } catch {} return true; },
    coins(n = 0) { st.coins = Math.max(0, st.coins + n); return st.coins; },
    heal() {}, inParty: id => st.party.includes(id), lv: () => (variant.late ? 30 : 1),
    name: id => MEMBERS[id]?.name || id,
    npc(id) { chkActor('npc', id); return L.ABSORB; },
    player: () => L.ABSORB, refresh() {}, callMom() {}, end() {},
    random: arr => (Array.isArray(arr) ? arr[0] : arr), chance: () => !!variant.late,
  };
  return new Proxy(api, {
    get(t, k) {
      if (k in t) return t[k];
      if (typeof k === 'symbol') return undefined;
      if (REAL_API.has(k)) return L.ABSORB;
      dyn('error', ctx, 'api', k, `g.${String(k)} is not part of the script API (would be undefined at runtime)`);
      return L.ABSORB;
    },
  });
}
// every key of the real script API (src/game/script.js `export const api = {`), read from source so new engine
// calls (camera, cameraFollow, …) are accepted without editing this stub; they get an absorbing no-op here.
const REAL_API = new Set();
{ const t = SRCTEXT['src/game/script.js'] || ''; const a = t.indexOf('export const api = {');
  if (a >= 0) for (const line of t.slice(a).split('\n').slice(1)) { if (/^\};?/.test(line)) break; const m = line.match(/^  (?:async\s+|get\s+)?\*?\s*([A-Za-z_$][\w$]*)\s*(\(|:)/); if (m && !/^(if|for|while|switch|return|const|let|var|try|catch|else|do|ow|game)$/.test(m[1]) && !/;\s*$/.test(line)) REAL_API.add(m[1]); } }
const VARIANTS = [];
for (const late of [false, true]) for (const k of [0, 1, 2, 3, 4, 5, 'last']) VARIANTS.push({ late, askLast: k === 'last', askIdx: k === 'last' ? 0 : k });
function audText(ctx, tx) {
  const c = AUD.cur; if (!c || c.okind !== 'npc' || ctx.cur?.id !== c.home) return;
  for (const t of Array.isArray(tx) ? tx : [tx]) {
    if (typeof t !== 'string') continue;
    const k = t.replace(/\s+/g, ' ').trim(); if (k.length < 24) continue;
    if (!AUD.text.has(k)) AUD.text.set(k, new Map());
    AUD.text.get(k).set(`${c.home}|${c.obj?.id}`, { map: c.home, npc: c.obj?.id, file: c.file, tile: c.obj ? L.tileOf(c.obj.x, c.obj.y) : '', cond: !!c.obj?.when, phone: c.obj?.kind === 'phone' || /phone/i.test(c.obj?.id || '') });
  }
}
function smoke(fn, mapObj, file, label, obj, okind) {
  if (!L.isGen(fn)) return;
  for (const v of VARIANTS) {
    AUD.cur = { home: mapObj?.id, file, label, obj, okind, late: v.late, run: { reads: new Set(), sets: new Set(), ev: [] } };
    const st = v.late ? STATE_B : makeState(false, CTX);
    const vtag = (v.late ? ' [late-game flags]' : ' [new game]') + (v.askLast ? ' [last choice]' : v.askIdx ? ` [choice ${v.askIdx}]` : '');
    const ctx = { cur: mapObj, home: mapObj?.id, file: () => file, label: () => label, vlabel: () => label + vtag };
    CTX.file = () => file; CTX.loc = () => file; CTX.label = ctx.label;
    const g = mockG(st, ctx, v);
    smokeRuns++;
    let it;
    try {
      it = fn(g);
      let val, steps = 0;
      while (true) {
        if (++steps > 4000) { LOOPS.push({ file, label }); break; }
        const r = it.next(val);
        if (r.done) break;
        val = r.value && typeof r.value.then === 'function' ? undefined : r.value;
      }
    } catch (e) {
      smokeFails++;
      const s = L.srcFromStack(e.stack);
      const where = s && !s.startsWith('../tools') ? s : null;
      const f = where ? L.fileOf(where) : file;
      const hard = /ReferenceError|is not a function|is not defined|Cannot read prop/.test(e.message);
      issue(hard && !v.late ? 'error' : 'warn', f, 'script', `script THROWS: ${e.name}: ${e.message} at ${where || '?'} — in ${ctx.vlabel()}${v.late ? ' (only with every flag forced true — check counter/indexed flags)' : ''}`);
      break;
    } finally {
      const r = AUD.cur?.run;
      if (r && (r.reads.size || r.sets.size || r.ev.length)) AUD.runs.push({ label, file, home: mapObj?.id, okind: AUD.cur.okind, obj: AUD.cur.obj, late: v.late, vtag, ...r });
    }
  }
}
for (const [id, m] of Object.entries(BUILT)) {
  for (const s of m.enterScripts) smoke(s, m, itemSrc(s, id), `onEnter of '${id}'`, null, 'enter');
  for (const n of m.npcs) if (n.talk) smoke(n.talk, m, itemSrc(n, id), `npc '${n.id}' talk @ ${where(m, n.x, n.y)}`, n, 'npc');
  for (const c of m.checks) if (c.script) smoke(c.script, m, itemSrc(c, id), `check @ ${where(m, c.x, c.y)}`, c, 'check');
  for (const t of m.triggers) smoke(t.script, m, itemSrc(t, id), `trigger @ ${where(m, t.x, t.y)}`, t, 'trigger');
  for (const w of m.warps) if (w.blocked) smoke(w.blocked, m, itemSrc(w, id), `blocked-script of warp → ${w.to} @ ${where(m, w.x, w.y)}`, w, 'blocked');
}
for (const l of LOG) if (l.phase === 'smoke') W(L.fileOf(l.src), 'script', `console ${l.lvl} during smoke test: ${l.text.split('\n')[0].slice(0, 200)}`);
if (LOOPS.length) I('various', 'script', `${LOOPS.length} script runs did not finish within 4000 yields with mocked answers (waiting loops?): ${LOOPS.slice(0, 8).map(x => x.label).join('; ')}`);
AUD.cur = null;
PHASE = 'post';
// soft-lock spawns: fine if something reachable from the spawn runs a g.warp to another map
// (in-map script warps, e.g. a crawl pipe or a kite ride to another spot, extend the walkable area first)
const objReachIn = (Wk, seen, r) => r.obj && (r.okind === 'npc' ? Wk.reachTalk(seen, r.obj) : r.okind === 'check' ? Wk.reachCheck(seen, r.obj) : r.okind === 'trigger' ? Wk.reachRect(seen, r.obj) : false);
const objName = r => `${r.okind}${r.obj?.id ? ` '${r.obj.id}'` : ''} @ ${L.tileOf(r.obj.x, r.obj.y)}`;
function scriptFlood(id, k0, seen0) {
  const m = BUILT[id], Wk = REACH[id].W;
  const seeds = [k0], via = [];
  let seen = seen0 || Wk.flood(seeds);
  const dest = w => w.spawn ? m.spawnPoints[w.spawn] : (typeof w.tx === 'number' ? { x: w.tx * 16 + 8, y: w.ty * 16 + 14 } : null);
  for (let it = 0; it < 12; it++) {
    let grew = false;
    const hop = (d, why) => { if (!d) return; const k2 = Wk.snap(d.x, d.y, 6); if (k2 >= 0 && !seen[k2]) { seeds.push(k2); if (why) via.push(why); grew = true; } };
    for (const w of m.warps) if (w.to === id && Wk.reachWarp(seen, w)) hop(dest(w));
    for (const r of AUD.warps) if (r.home === id && r.to === id && objReachIn(Wk, seen, r)) hop(dest(r), `${objName(r)} → ${r.spawn}`);
    if (!grew) break; seen = Wk.flood(seeds);
  }
  return { seen, via: [...new Set(via)] };
}
for (const sl of SOFTLOCK) {
  const { seen, via } = scriptFlood(sl.id, sl.k, sl.seen);
  const walkOut = sl.exits.find(w => sl.W.reachWarp(seen, w));
  const out = AUD.warps.find(r => r.home === sl.id && r.to !== sl.id && objReachIn(sl.W, seen, r));
  if (walkOut || out) {
    I(sl.f, 'reach', `spawn '${sl.id}:${sl.sn}' has no walkable exit, but leaves by script: ${via.length ? via.join(', ') + (walkOut ? ` then walks to ${walkOut.to}:${walkOut.spawn}` : '') : ''}${out && !walkOut ? `${via.length ? ', then ' : ''}${objName(out)} warps to ${out.to}:${out.spawn}` : ''}`);
  } else E(sl.f, 'reach', sl.msg);
}
// warps unreachable from some spawns: reachable once scripted in-map warps are followed?
for (const u of UNREACH) {
  const m = BUILT[u.id], Wk = REACH[u.id].W;
  const vias = [];
  const ok = u.miss.every(sn => { const sp = m.spawnPoints[sn] || m.start; const k = sp ? Wk.snap(sp.x, sp.y, 6) : -1; if (k < 0) return false; const r = scriptFlood(u.id, k); vias.push(...r.via); return Wk.reachWarp(r.seen, u.w); });
  if (!ok) continue;
  const iss = ISSUES.find(i => i.msg === u.msg && i.cat === 'reach');
  if (iss) { iss.sev = 'info'; iss.msg += ` — fine: reachable via scripted warp (${[...new Set(vias)].join(', ') || 'in-map warp'})`; }
}

// ------------------------------------------------------------------ world links (ARCHITECTURE.md table)
say('checking world links…');
const REQ = { park: ['newgame', 'fromSuburb', 'fromCity'], suburb: ['fromPark'], city: ['fromPark', 'fromConstruction', 'fromLumen'], construction: ['fromCity', 'fromUnder'], lumen_lobby: ['entrance'], under_entry: ['fromDrill'], parade: ['start'] };
for (const [mid, sps] of Object.entries(REQ)) {
  if (!MAPS[mid]) { E(guessRegion(mid), 'world', `required map '${mid}' is not defined (world links table)`); continue; }
  const bm = BUILT[mid]; if (!bm) continue;
  for (const s of sps) if (!bm.spawnPoints[s]) E(mapFile(mid), 'world', `required spawn '${mid}:${s}' missing (has: ${Object.keys(bm.spawnPoints).join(', ') || 'none'})`);
}
const LINKS = [
  ['park', 'suburb', 'fromPark'], ['park', 'city', 'fromPark', 'ch3.done'], ['suburb', 'park', 'fromSuburb'], ['city', 'park', 'fromCity'],
  ['city', 'construction', 'fromCity', 'ch5.done'], ['city', 'lumen_lobby', 'entrance', 'ch6.done'], ['construction', 'city', 'fromConstruction'],
  ['construction', 'under_entry', 'fromDrill', 'ch7.done'], ['lumen_*', 'city', 'fromLumen'], ['under_*', 'construction', 'fromUnder'], ['*', 'parade', 'start'],
];
const matchMap = (pat, id) => pat === '*' || (pat.endsWith('*') ? id.startsWith(pat.slice(0, -1)) : id === pat);
for (const [from, to, sp, gate] of LINKS) {
  const srcMaps = Object.keys(BUILT).filter(id => matchMap(from, id));
  if (!srcMaps.length) continue; // missing map already reported
  const warps = srcMaps.flatMap(id => BUILT[id].warps.filter(w => w.to === to && w.spawn === sp).map(w => [id, w]));
  const viaScript = srcMaps.some(id => SCRIPTWARPS[id]?.has(`${to}:${sp}`)) || STATIC_WARPS.has(`${to}:${sp}`);
  const owner = from === '*' ? 'content/underground.js' : mapFile(srcMaps[0]);
  if (!warps.length && !viaScript) { E(owner, 'world', `world link ${from} → ${to}:${sp} is missing (no warp/door or g.warp found)`); continue; }
  if (gate && warps.length) {
    for (const [mid, w] of warps) {
      const f = itemSrc(w, mid);
      if (!w.when) { W(f, 'gate', `link ${mid} → ${to}:${sp} should be gated until ${gate} but the warp has no .when`); continue; }
      const s0 = new GameState(); const s1 = new GameState();
      const n = +gate.match(/\d+/)[0];
      s1.set('prologue.started'); s1.set('prologue.done'); for (let i = 1; i <= n; i++) s1.set(`ch${i}.done`);
      s1.chapter = n + 1; try { s0.addMember('shelly', 1); s1.addMember('shelly', 20); } catch {}
      let a, b; try { a = w.when(s0); b = w.when(s1); } catch (e) { continue; }
      if (a) W(f, 'gate', `link ${mid} → ${to}:${sp} is OPEN at new game (when() true with no flags; expected gate on ${gate})`);
      if (!b) I(f, 'gate', `link ${mid} → ${to}:${sp} still closed with prologue+ch1..${n}.done set (gate uses other flags/items?)`);
    }
  }
}
// orphan maps: nothing leads there
const targeted = new Set(['park']);
for (const m of Object.values(BUILT)) for (const w of m.warps) targeted.add(w.to);
for (const s of Object.values(SCRIPTWARPS)) for (const k of s) targeted.add(k.split(':')[0]);
for (const k of STATIC_WARPS) targeted.add(k.split(':')[0]);
for (const id of Object.keys(MAPS)) if (!targeted.has(id) && !/^dev|^test|^_/.test(id)) W(mapFile(id), 'world', `map '${id}' is orphaned — no warp, door or g.warp leads to it`);
// unused spawns
const usedSpawns = new Set();
for (const m of Object.values(BUILT)) for (const w of m.warps) if (w.spawn) usedSpawns.add(`${w.to}:${w.spawn}`);
for (const s of Object.values(SCRIPTWARPS)) for (const k of s) usedSpawns.add(k);
for (const k of STATIC_WARPS) usedSpawns.add(k);
for (const [mid, sps] of Object.entries(REQ)) for (const s of sps) usedSpawns.add(`${mid}:${s}`);
for (const [id, m] of Object.entries(BUILT)) for (const s of Object.keys(m.spawnPoints)) if (s !== 'start' && !usedSpawns.has(`${id}:${s}`)) I(mapFile(id), 'spawn', `spawn '${id}:${s}' is never targeted by any warp/door/g.warp`);

// ------------------------------------------------------------------ flags: read but never set
const isSet = f => SETS.has(f) || DYNSET.some(d => d.re.test(f));
const setNames = [...SETS.keys()];
const unsetReads = [];
const CANON = /^(prologue\.(started|done)|ch\d\.done|epilogue\.done)$/;
const canonMissing = [];
for (const [f, locs] of READS) {
  if (typeof f !== 'string') continue;
  if (isSet(f)) continue;
  unsetReads.push(f);
  const L2 = [...locs].map(l => l ? l.replace(/ \(.*\)$/, '') : 'unknown');
  if (CANON.test(f)) { canonMissing.push(`${f} (read in ${[...new Set(L2.map(L.fileOf))].join(', ')})`); continue; }
  const fileList = [...new Set(L2.map(L.fileOf))];
  // literal appears somewhere other than a flag() read (array/const/helper arg)? then it is probably set via a variable
  const lit = new RegExp(`['"\`]${f.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}['"\`]`, 'g');
  const litRead = new RegExp(`\\.flag\\(\\s*['"\`]${f.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}['"\`]`, 'g');
  let total = 0, reads = 0; for (const t of Object.values(SRCTEXT)) { total += (t.match(lit) || []).length; reads += (t.match(litRead) || []).length; }
  let indirect = total > reads;
  // 'prefix.' + n built names, set through a variable (g.set(f)) in the same file
  if (!indirect) for (const t of Object.values(SRCTEXT)) {
    if (!/\.set\(\s*[A-Za-z_$][\w$]*\s*[,)]/.test(t)) continue;
    for (const m of t.matchAll(/['"`]([a-z][\w.]{3,})['"`]\s*\+/g)) if (f.startsWith(m[1]) && f.length > m[1].length) { indirect = true; break; }
    if (indirect) break;
  }
  for (const file of fileList) issue(indirect ? 'info' : 'warn', file, 'flag', `flag '${f}' is READ but never SET anywhere${indirect ? ' (literal also appears elsewhere — maybe set via a variable)' : ''} (${[...new Set(L2.filter(l => L.fileOf(l) === file))].slice(0, 3).join(', ')})${hint(f, setNames.filter(x => !CANON.test(x)))}`);
}
for (const c of canonMissing) W('(canonical chapter flags)', 'flag', `canonical flag never set by any loaded file: ${c}`);
const neverRead = setNames.filter(f => !READS.has(f) && !/^_trig\./.test(f) && !PRESENT_FLAGS.has(f));
if (neverRead.length) I('various', 'flag', `${neverRead.length} flags are set but never read (fine for bookkeeping): ${neverRead.slice(0, 40).join(', ')}${neverRead.length > 40 ? ' …' : ''}`);
for (const d of DYNSET) I(L.fileOf(d.src), 'flag', `templated flag set at ${d.src} (pattern ${d.re.source}) — counted as setting any matching flag`);
for (const f of new Set([...SETS.keys(), ...READS.keys()])) if (typeof f === 'string' && !f.includes('.') && !/^_/.test(f)) I([...(SETS.get(f) || READS.get(f) || [])].map(l => L.fileOf(l?.replace(/ \(.*\)$/, '') || ''))[0] || 'unknown', 'flag', `flag '${f}' doesn't follow '<region>.<thing>' naming`);

// ------------------------------------------------------------------ story checks (docs/STORY.md "The Bellwether Heights deal")
let STORY = { lines: [], issues: [] };
try {
  const { runStory } = await import('./validate_story.js');
  STORY = await runStory({ BUILT, ENEMIES, ENEMY_ART_IDS, PROP_NAMES, CRITTER_IDS, PARTY_IDS, SETS, READS, GATEREADS, USES, SRCTEXT, AUD, L, itemSrc });
  for (const i of STORY.issues) issue(i.sev, i.file, 'story', i.msg);
} catch (e) { E('tools/validate_story.js', 'story', `story checks crashed: ${e.message} (${L.srcFromStack(e.stack) || ''})`); }

// ------------------------------------------------------------------ known / intentional (confirmed by the owner or the lead): shown as info
const KNOWN = [
  [/npc 'cell_(pigeon|raccoon|gnome|mime)' @ city_police tile/, 'jail-cell NPCs are behind bars by design (city_ch5)'],
  [/@ under_pond tile .*unreachable from/, 'the pond is crossed by the kite script (underground)'],
  [/spawn 'city_drain:pipeIn'|@ city_drain tile .*unreachable from spawn\(s\) 'pipeIn'/, 'the crawl pipe exits by script warp (city)'],
];
let knownCount = 0;
for (const i of ISSUES) if (i.sev !== 'info') { const k = KNOWN.find(([re]) => re.test(i.msg)); if (k) { i.sev = 'info'; i.msg += ` — known/intentional: ${k[1]}`; knownCount++; } }

// ------------------------------------------------------------------ report
const SEV = ['error', 'warn', 'info'];
const counts = Object.fromEntries(SEV.map(s => [s, ISSUES.filter(i => i.sev === s).length]));
const stamp = new Date().toLocaleTimeString();
const elapsed = ((performance.now() - T0) / 1000).toFixed(1);
const byFile = sev => { const o = {}; for (const i of ISSUES.filter(i => i.sev === sev)) (o[i.file] ||= []).push(i); return Object.entries(o).sort((a, b) => a[0].localeCompare(b[0])); };
const counts2 = { maps: Object.keys(MAPS).length, built: Object.keys(BUILT).length, members: Object.keys(MEMBERS).length, skills: Object.keys(SKILLS).length, items: Object.keys(ITEMS).length, enemies: Object.keys(ENEMIES).length, pals: Object.keys(PALS).length, shops: Object.keys(SHOPS).length, encounters: Object.keys(ENCOUNTERS).length, music: Object.keys(MUSIC).length, flagsSet: SETS.size, flagsRead: READS.size, smokeRuns, smokeFails, apiKeys: REAL_API.size, files: Object.entries(loaded).map(([f, ok]) => `${f}:${ok ? 'ok' : 'NO'}`).join(' ') };

let txt = `PARK FRIENDS VALIDATION @ ${stamp} (${elapsed}s)\n`;
txt += `errors ${counts.error}  warnings ${counts.warn}  info ${counts.info}\n`;
if (knownCount) txt += `(${knownCount} known/intentional issues moved to info: see KNOWN in tools/validate.js)\n`;
if (skippedStatic) txt += `(static id checks skipped for ${skippedStatic} uses in files not loaded: ${[...NOTLOADED].join(', ')})\n`;
txt += Object.entries(counts2).map(([k, v]) => `${k}=${v}`).join('  ') + '\n';
for (const s of SEV) {
  if (s === 'info' && !params.has('info')) { txt += `\n== INFO (${counts.info}) — add ?info to include in text ==\n`; continue; }
  txt += `\n== ${s.toUpperCase()} (${counts[s]}) ==\n`;
  for (const [f, list] of byFile(s)) { txt += `-- ${f} (${list.length})\n`; for (const i of list) txt += `  [${i.cat}] ${i.msg}\n`; }
}
txt += '\n== MAPS ==\nid | file | size | walkable | props | npcs | warps | enemies | presents | checks | triggers | (props+checks)/100t | npcs/1000t | empty 12x8 | spawns\n';
for (const r of SUMMARY.sort((a, b) => a.file.localeCompare(b.file) || a.id.localeCompare(b.id))) txt += `${r.id} | ${r.file} | ${r.w}x${r.h} | ${r.walk} | ${r.props} | ${r.npcs} | ${r.warps} | ${r.enemies} | ${r.presents} | ${r.checks} | ${r.triggers} | ${r.dens} | ${r.npcd} | ${r.empty} | ${r.spawns}\n`;
// owner digest (docs/OWNERS.md)
const OWNERS = [[/^content\/park/, 'aa8bfff733de5efe7 (park)'], [/^content\/suburb/, 'a45bf300959c5a094 (suburb)'], [/^content\/city_ch5/, 'a73adc5d37e7a8507 (city_ch5)'], [/^content\/city/, 'af139dd5faf2da5fe (city)'],
  [/^content\/construction/, 'ab62e1af964c350ee (construction)'], [/^content\/lumen/, 'aafb44c78d2480a35 (lumen)'], [/^content\/underground/, 'a2bcc145b8a1fb965 (underground)'], [/^content\/sidequests/, 'a605d730de6d70fdc (sidequests)'],
  [/^content\/bonus/, 'a8536bc2059dd92f3 (bonus)'], [/^game\/data|^game\/battle|^art\/battlebg/, 'a502af911377cef60 (battle/data)'], [/^art\/enemies/, 'acb1c8746c41a88c3 (enemy art)'], [/^art\/(characters|critters)/, 'a14cf04bbc24840aa (cast art)'],
  [/^game\/(menus|worldmap)/, 'a5afff1152df3ae08 (menus)'], [/^art\/(props|_props)/, 'a248114148f633983 (props)'], [/^core\/music/, 'ad5cd41e001c8f0a9 (music)'], [/^core\/audio/, 'ac79758e4144c261f (audio)'],
  [/^content\/(dev|index)|^world|^game\/(script|boot|dialogue)|^art\/(terrain|ui)|^core\/(screen|input|font)|^main/, 'a2c042b93e91ac69a (engine)'], [/^tools\/validate/, 'ab56d773d9a773124 (QA validator)'], [/./, 'main (lead)']];
const ownerOf = f => OWNERS.find(([r]) => r.test(f))[1];
// ------------------------------------------------------------------ audits (pals, items, shops, music, duplicate lines)
let AUDIT = null;
PHASE = 'audit';
const logBefore = LOG.length;
try {
  const { runAudit } = await import('./validate_audit.js');
  AUDIT = await runAudit({ BUILT, ITEMS, ENEMIES, PALS, SHOPS, ENCOUNTERS, MEMBERS, MUSIC, USES, SRCTEXT, AUD, REACH, SCRIPTWARPS, STATIC_WARPS, mapFile, itemSrc, regFile, ownerOf, L, GameState, lateState: STATE_B });
} catch (e) { AUDIT = { summary: `== AUDIT SUMMARY ==\naudit crashed: ${e.message} (${L.srcFromStack(e.stack) || ''})\n`, full: '', own: {} }; }
await new Promise(r => setTimeout(r, 30));
const auditLog = LOG.slice(logBefore).filter(l => l.lvl !== 'warn').map(l => `console ${l.lvl} during audit: ${l.text.split('\n')[0].slice(0, 160)}`);
if (auditLog.length) AUDIT.summary += uniqStr(auditLog).slice(0, 8).join('\n') + '\n';
function uniqStr(a) { return [...new Set(a)]; }
txt += '\n== STORY CHECKS (Bellwether Heights deal) ==\n' + STORY.lines.join('\n') + '\n';
txt += '\n' + AUDIT.summary + (params.has('audit') ? AUDIT.full : '(add ?audit for the full audit tables and per-owner lists)\n');
window.AUDIT = AUDIT;
const own = {}; for (const i of ISSUES) if (i.sev !== 'info') { const o = ownerOf(i.file); own[o] ||= { error: 0, warn: 0 }; own[o][i.sev]++; }
txt += '\n== BY OWNER (errors/warnings) ==\n' + Object.entries(own).sort((a, b) => b[1].error - a[1].error).map(([o, c]) => `${o}: ${c.error}E ${c.warn}W`).join('\n') + '\n';
window.OWNER_OF = ownerOf;
if (window.MAP_ASCII) txt = window.MAP_ASCII + '\n\n' + txt;
window.REPORT_TEXT = txt;
window.VALIDATION = { issues: ISSUES, summary: SUMMARY, counts, counts2, log: LOG, built: BUILT, sets: SETS, reads: READS };
console.log(txt);

const esc = s => String(s).replace(/[&<>]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;' }[c]));
const out = document.getElementById('out');
let html = `<div class="banner ${counts.error ? 'bad' : counts.warn ? 'meh' : 'good'}">${counts.error ? 'FAIL' : 'PASS'} — <b>${counts.error}</b> errors · <b>${counts.warn}</b> warnings · <b>${counts.info}</b> info <span class="dim">· ${stamp} · ${elapsed}s</span></div>`;
html += `<div class="dim small">${Object.entries(counts2).map(([k, v]) => `${k}: <b>${esc(v)}</b>`).join(' · ')}</div>`;
for (const s of SEV) {
  html += `<details ${s !== 'info' ? 'open' : ''}><summary class="sev ${s}">${s.toUpperCase()} (${counts[s]})</summary>`;
  for (const [f, list] of byFile(s)) {
    html += `<details open class="file"><summary><b>${esc(f)}</b> <span class="dim">(${list.length})</span></summary><ul>`;
    for (const i of list) html += `<li><span class="cat">${esc(i.cat)}</span> ${esc(i.msg)}</li>`;
    html += '</ul></details>';
  }
  html += '</details>';
}
html += '<h2>Maps</h2><table><tr><th>map</th><th>file</th><th>size</th><th>walk</th><th>dens</th><th>npc/1k</th><th>empty</th><th>props</th><th>npcs</th><th>warps</th><th>enemies</th><th>presents</th><th>checks</th><th>triggers</th><th>music</th><th>spawns</th></tr>';
for (const r of SUMMARY) {
  const bad = ISSUES.some(i => i.sev === 'error' && (i.msg.includes(`'${r.id}`) || i.msg.includes(` ${r.id} tile`)));
  html += `<tr class="${bad ? 'rowbad' : ''}"><td><a href="../index.html?map=${r.id}" target="_blank">${esc(r.id)}</a></td><td>${esc(r.file)}</td><td>${r.w}×${r.h}</td><td>${r.walk}</td><td>${r.dens}</td><td>${r.npcd}</td><td>${r.empty}</td><td>${r.props}</td><td>${r.npcs}</td><td>${r.warps}</td><td>${r.enemies}</td><td>${r.presents}</td><td>${r.checks}</td><td>${r.triggers}</td><td>${esc(r.music)}</td><td class="small">${esc(r.spawns)}</td></tr>`;
}
for (const [id, e] of Object.entries(BUILD_ERR)) html += `<tr class="rowbad"><td>${esc(id)}</td><td colspan="15">BUILD FAILED: ${esc(e.message)}</td></tr>`;
html += '</table>';
if (window.MAP_ASCII) html += `<h2>Reach map</h2><pre id="ascii">${esc(window.MAP_ASCII)}</pre>`;
html += `<h2>Text report</h2><pre>${esc(txt)}</pre>`;
out.innerHTML = html;
say('');
document.title = `${counts.error ? '✗' : '✓'} ${counts.error}E ${counts.warn}W — validate`;

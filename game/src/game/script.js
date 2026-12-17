// Script runner: story scripts are generator functions `function*(g){ ... }`.
// Every g.* command returns a Promise (or a plain value); `yield` waits for it.
// (Swift port: each script becomes an `async` function and `yield` becomes `await`.)
import { game, transition } from '../main.js';
import { DialogueScene, Toast } from './dialogue.js';
import { MEMBERS, ITEMS, ENCOUNTERS, ENEMIES, SKILLS } from './data/registry.js';
import { sfx, playMusic, stopMusic, audio } from '../core/audio.js';

let MUSIC = {};
import('../core/music.js').then(m => { MUSIC = m.MUSIC || {}; }).catch(() => {});
export const music = () => MUSIC;

const ow = () => game.overworld;
const lazy = {};
async function mod(name) {
  if (!lazy[name]) lazy[name] = import(name);
  return lazy[name];
}

// Blocking scripts hold the overworld's `busy` lease (player input + foes frozen) until they finish,
// throw, or are abandoned. The lease is released on the SAME overworld instance even if the script
// warps mid-way (the script keeps running on the new map and keeps the world frozen until it ends).
// A rejected command is thrown back INTO the generator, so scripts may try/catch around it.
export function runScript(fn, opts = {}) {
  const o = ow();
  const blocking = opts.blocking !== false;
  if (blocking && o) { o.busy++; o.scriptsRunning = (o.scriptsRunning || 0) + 1; }
  let gen;
  try { gen = fn(api); } catch (e) { console.error('script error', e); }
  return (async () => {
    let v, err = null, threw = false;
    try {
      while (gen) {
        const r = threw ? gen.throw(err) : gen.next(v);
        threw = false;
        if (r.done) { v = r.value; break; }
        try { v = await r.value; }
        catch (e) { console.warn('script command failed:', e); err = e; threw = true; }
      }
    } catch (e) { console.error('script error', e); }
    finally {
      if (blocking && o) { o.busy = Math.max(0, o.busy - 1); o.scriptsRunning = Math.max(0, (o.scriptsRunning || 1) - 1); }
    }
    return v;
  })();
}

// English plural for item names: ITEMS[id].plural wins; "Cup of Coffee" -> "Cups of Coffee";
// names already ending in s ("Bread Crumbs") stay as they are.
export function plural(name, it) {
  if (it?.plural) return it.plural;
  const m = /^(.*?)(\b\w+)(\s+of\s+.*)$/i.exec(name);
  if (m) return m[1] + plural(m[2]) + m[3];
  if (/s$/i.test(name)) return name;
  if (/(sh|ch|x|z)$/i.test(name)) return name + 'es';
  if (/[^aeiou]y$/i.test(name)) return name.slice(0, -1) + 'ies';
  return name + 's';
}
function nameOf(id) { return game.state.members[id]?.name || MEMBERS[id]?.name || id; }
function voiceFor(speaker) {
  if (!speaker) return 1;
  const m = Object.values(MEMBERS).find(m => m.name === speaker || m.id === speaker);
  if (m && m.voice) return m.voice;
  let h = 0; for (const c of speaker) h = (h * 31 + c.charCodeAt(0)) >>> 0;
  return 0.75 + (h % 50) / 100;
}

function say(speaker, text, opts = {}) {
  if (text === undefined) { text = speaker; speaker = null; }
  return new Promise(res => {
    game.push(new DialogueScene(text, {
      speaker, voice: opts.voice ?? voiceFor(speaker), textSpeed: game.state.settings.textSpeed,
      top: opts.top, onDone: () => { if (speaker === 'Mom') game._momSpokeAt = game.time; res(); },
    }));
  });
}
function ask(a, b, c, opts = {}) {
  let speaker = null, text, choices;
  if (Array.isArray(c)) { speaker = a; text = b; choices = c; } else { text = a; choices = b; if (c && typeof c === 'object') opts = c; }
  return new Promise(res => {
    game.push(new DialogueScene(text, {
      speaker, voice: voiceFor(speaker), textSpeed: game.state.settings.textSpeed, choices,
      cancelIndex: opts.cancelIndex, onDone: r => res(r ?? 0),
    }));
  });
}

function wait(sec) {
  return new Promise(res => {
    const sc = { name: 'wait', drawBelow: true, t: 0, update(dt) { this.t += dt; ow()?.tickWorld?.(dt); if (this.t >= sec) { game.pop(this); res(); } }, draw() {} };
    game.push(sc);
  });
}

function animateFade(to, dur = 0.3, color = '#000') {
  return new Promise(res => {
    const from = game.fade;
    game.fadeColor = color;
    const sc = {
      name: 'fade', drawBelow: true, t: 0,
      update(dt) { this.t += dt; game.fade = from + (to - from) * Math.min(1, this.t / dur); if (this.t >= dur) { game.pop(this); res(); } },
      draw() {},
    };
    game.push(sc);
  });
}

async function battle(spec, opts = {}) {
  let startBattle;
  try { ({ startBattle } = await mod('./battle.js')); }
  catch (e) {
    console.warn('battle module unavailable; treating battle as won', e?.message || e);
    ow()?.toast('(battle skipped: battle.js not ready)');
    return 'win';
  }
  const s = { ...opts };   // opts may carry canRun, music, bg, canLose, firstStrike:'party'|'enemy'
  if (typeof spec === 'string') {
    if (ENCOUNTERS[spec]) s.encounter = spec; else s.enemies = [spec];
  } else if (Array.isArray(spec)) s.enemies = spec;
  else Object.assign(s, spec);
  const prevMusic = audio.current;
  const r = await startBattle(game, s);
  if (r === 'lose' && !opts.canLose) {
    await ow()?.gameOver();
    return new Promise(() => {}); // script abandoned; the world reloads
  }
  if (prevMusic && !opts.keepMusic) playMusic(prevMusic);
  return r;
}

export const api = {
  get game() { return game; },
  get state() { return game.state; },
  say, ask, wait,
  text: (t) => say(null, t),
  fade(dir = 'out', dur = 0.3, color = '#000') { return animateFade(dir === 'out' ? 1 : 0, dur, color); },
  flash(color = '#fff') { return animateFade(0.85, 0.06, color).then(() => animateFade(0, 0.25, color)); },
  shake(sec = 0.4, amt = 3) { ow()?.shake(sec, amt); return Promise.resolve(); },
  walk(id, path, opts) { return ow()?.scriptWalk(id, path, opts) ?? Promise.resolve(); },
  face(id, dir) { ow()?.actor(id)?.faceDir(dir); return Promise.resolve(); },
  emote(id, kind = '!', dur = 0.9) { const a = ow()?.actor(id); if (a) { a.emote = { kind, t: dur }; if (kind === '!') sfx.blip?.(1.6); } return wait(Math.min(dur, 0.7)); },
  battle,
  // Scripted rewards are NEVER lost to a full bag (content often sets its flag before giving): if the bag
  // is at BAG_MAX the item goes in anyway (over the cap; key items say nothing, others nag to tidy up).
  // Pass {force:false} for the old behaviour (refuse and return false when full).
  async give(id, n = 1, opts = {}) {
    const it = ITEMS[id];
    let ok = game.state.give(id, n), over = false;
    if (!ok && opts.force !== false) { game.state.bag.push({ id, n }); ok = true; over = it?.kind !== 'key'; }
    const who = nameOf(game.state.party[0]);
    const itemName = it ? it.name : id;
    sfx.item?.();
    if (!opts.silent) {
      if (ok) await say(null, `${who} got ${n > 1 ? n + ' ' + plural(itemName, it) : 'the ' + itemName}!` + (over ? ' (The bag is overstuffed. Eat or sell something soon.)' : ''));
      else await say(null, `${who} found the ${itemName}... but the bag is full. (Make some room and come back.)`);
    }
    return ok;
  },
  async join(id, lv = 1) {
    game.state.addMember(id, lv);
    const npc = ow()?.npcById(id); if (npc) npc.hidden = true;
    ow()?.rebuildParty();
    if (MUSIC.friend) playMusic(MUSIC.friend, true); else sfx.friend?.();
    await say(null, `${nameOf(id)} joined the party!`);
    if (ow()?.map?.music && MUSIC[ow().map.music]) playMusic(MUSIC[ow().map.music], true);
  },
  async leave(id) {
    const s = game.state; s.party = s.party.filter(p => p !== id); ow()?.rebuildParty();
  },
  // g.learn('hazel', 'acorn_toss')            silent (content prints its own line)
  // yield g.learn('hazel', 'acorn_toss', {announce: true})   -> "Hazel learned Acorn Toss!"
  learn(memberId, skillId, opts = {}) {
    const m = game.state.member(memberId);
    const isNew = !!m && !m.skills.includes(skillId);
    if (isNew) m.skills.push(skillId);
    if (opts.announce && m) { sfx.item?.(); return say(null, `${m.name} learned ${SKILLS[skillId]?.name || skillId}!`); }
    return Promise.resolve(isNew);
  },
  // Opaque backdrop between the world and dialogue: g.black(true) -> say(...) on black -> g.black(false).
  // (Same layer as g.fade(): instant, not animated. Dialogue always draws above it.)
  black(on = true, color = '#000') { game.fadeColor = color; game.fade = on ? 1 : 0; return Promise.resolve(); },
  async warp(map, a, b, dir) { await ow()?.warpTo(map, a, b, dir); },
  async shop(id) { const m = await mod('./menus.js'); await m.openShop(game, id); },
  async chapter(n, title) {
    game.state.chapter = n; game.state.chapterTitle = title;
    try { const m = await mod('./menus.js'); if (m.chapterCard) await m.chapterCard(game, n, title); else await say(null, `Chapter ${n}: ${title}`); }
    catch { await say(null, `Chapter ${n}: ${title}`); }
  },
  objective(text) { game.state.objective = text; ow()?.toast('★ ' + text); return Promise.resolve(); },
  toast(text) { ow()?.toast(text); return Promise.resolve(); },
  music(name, force) { if (name === null || name === 'none') stopMusic(0.5); else if (MUSIC[name]) playMusic(MUSIC[name], force); return Promise.resolve(); },
  sfx(name, ...a) { sfx[name]?.(...a); },
  flag: (n) => game.state.flag(n),
  set: (n, v = true) => { game.state.set(n, v); ow()?.refresh(); },
  unset: (n) => { delete game.state.flags[n]; ow()?.refresh(); },
  has: (id) => game.state.has(id),
  count: (id) => game.state.count(id),
  take: (id, n = 1) => game.state.take(id, n),
  coins(n = 0) { game.state.coins = Math.max(0, game.state.coins + n); if (n > 0) sfx.coin?.(); return game.state.coins; },
  heal() { game.state.healAll(); sfx.heal?.(); },
  inParty: (id) => game.state.party.includes(id),
  lv: () => game.state.leader()?.lv || 1,
  name: nameOf,
  npc: (id) => ow()?.npcHandle(id),
  player: () => ow()?.leader,
  refresh: () => ow()?.refresh(),
  async callMom() { await ow()?.callMom(); },
  async end() {
    await animateFade(1, 1.2);
    game.state.save();
    const b = await mod('./boot.js');
    b.toTitle();
  },
  // ---- cutscene camera: pan to tile (x,y) centre; resolves on arrival. cameraFollow() pans back to the leader.
  camera(tx, ty, opts = {}) { return ow()?.panCamera(tx * 16 + 8, ty * 16 + 8, opts) ?? Promise.resolve(); },
  cameraFollow(opts = {}) { return ow()?.cameraFollow(opts) ?? Promise.resolve(); },
  // ---- runtime NPCs (not saved; gone on map reload). opts = same as m.npc options. Returns g.npc(id) handle.
  spawnNpc(id, tx, ty, opts = {}) { return ow()?.spawnNpc(id, tx, ty, opts) ?? api.npc(id); },
  removeNpc(id) { ow()?.removeNpc(id); },
  banner(text) { ow()?.showBanner(text); return Promise.resolve(); },
  random: (arr) => arr[Math.floor(Math.random() * arr.length)],
  chance: (p) => Math.random() < p,
};

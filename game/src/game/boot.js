// Game flow: title, new game, load, respawn, debug boot.
import { game, transition } from '../main.js';
import { GameState } from './state.js';
import { Overworld } from '../world/overworld.js';
import { MAPS } from '../world/map.js';
import { ITEMS, MEMBERS } from './data/registry.js';
import { stopMusic } from '../core/audio.js';

// Fallback stats so the engine runs before data/members.js lands.
function ensureMembers() {
  const stub = (name) => ({ name, base: { hp: 30, pp: 10, off: 6, def: 5, spd: 5, guts: 3, luck: 3 }, grow: { hp: 6, pp: 2, off: 2, def: 2, spd: 1, guts: 1, luck: 1 }, skills: [] });
  for (const [id, n] of [['shelly', 'Shelly'], ['hazel', 'Hazel'], ['spike', 'Spike'], ['pip', 'Pip'], ['quack', 'Quack']])
    if (!MEMBERS[id]) MEMBERS[id] = { id, ...stub(n) };
}

// in party from this chapter on (debug boot). Insertion order = marching order: Shelly, Hazel, Pip, Spike, Quack.
// Pip is rescued in Ch2 (Chief Thorne's house, flags pip.rescued + conspiracy.handshake); a ?ch=2 boot gets him
// only if those flags are passed (&flags=pip.rescued).
const JOIN_CH = { hazel: 2, pip: 3, spike: 3, quack: 7 };
const JOIN_LV = { hazel: 3, pip: 5, spike: 6, quack: 17 };
const JOIN_FLAGS = { pip: ['pip.rescued', 'conspiracy.handshake'] };
const CH_LV = [1, 3, 6, 9, 11, 14, 17, 21, 25, 30];

function enterWorld(mapId, a, b, dir) {
  const ow = new Overworld();
  game.replace(ow);
  game.applySettings();
  ow.load(mapId, a, b, dir);
  return ow;
}

export async function startTitle() {
  stopMusic(0.3);
  game.fade = 0;
  try {
    const m = await import('./menus.js');
    if (m.TitleScene) { game.replace(new m.TitleScene()); return; }
  } catch (e) { console.warn('menus not ready', e); }
  startNewGame(1);
}

export function startNewGame(slot = 1) {
  ensureMembers();
  const st = new GameState();
  st.slot = slot;
  st.settings = { ...game.state.settings };
  game.state = st;
  if (MEMBERS.shelly) st.addMember('shelly', 1);
  else st.party = [];
  if (!st.party.length) { st.party = ['shelly']; st.members.shelly = { id: 'shelly', name: 'Shelly', lv: 1, exp: 0, hp: 30, maxhp: 30, pp: 10, maxpp: 10, off: 5, def: 6, spd: 3, guts: 3, luck: 3, status: {}, equip: {}, skills: [] }; }
  // park.js owns the opening; until it exists, fall back to the engine test lawn (never a random map)
  if (MAPS.park) enterWorld('park', 'newgame');
  else { console.warn('startNewGame: park map not present; using dev'); enterWorld(MAPS.dev ? 'dev' : Object.keys(MAPS)[0]); }
}

export function loadGame(slot) {
  const st = GameState.load(slot);
  if (!st) return startNewGame(slot);
  game.state = st;
  enterWorld(st.map, st.x, st.y, st.dir);
}

export async function respawn() {
  const st = game.state;
  st.healAll();
  st.coins = Math.floor(st.coins / 2);
  await transition(() => {
    const p = st.lastPhone;
    if (p && MAPS[p.map]) enterWorld(p.map, p.x, p.y, 'down');
    else if (MAPS.park) enterWorld('park', 'newgame');
    else enterWorld(st.map || 'dev', st.x, st.y, 'down');
  }, { out: 0.01, inn: 0.6 });
  game.overworld?.toast('You woke up feeling a little embarrassed. (Lost half your coins.)');
}

export function toTitle() { startTitle(); }

// ?map=park&spawn=newgame&ch=3&lv=10&flags=a,b&pal=pigeon
export function startDebug(p) {
  ensureMembers();
  const st = new GameState();
  game.state = st;
  const ch = +(p.get('ch') || 0);
  const lv = +(p.get('lv') || CH_LV[ch] || 1);
  st.chapter = ch;
  if (ch >= 1) { st.set('prologue.started'); st.set('prologue.done'); }
  for (let i = 1; i < ch; i++) st.set(`ch${i}.done`);
  for (const f of (p.get('flags') || '').split(',').filter(Boolean)) st.set(f);
  st.addMember('shelly', lv);
  for (const [id, c] of Object.entries(JOIN_CH)) {
    const joined = ch >= c || (JOIN_FLAGS[id] && st.flag(JOIN_FLAGS[id][0]));   // e.g. ?ch=2&flags=pip.rescued
    if (!joined || !MEMBERS[id]) continue;
    st.addMember(id, Math.max(JOIN_LV[id], lv - 1));
    for (const f of JOIN_FLAGS[id] || []) st.set(f);
  }
  st.coins = 50 + ch * 120;
  const give = (id, n = 1) => { if (ITEMS[id]) st.give(id, n); };
  give('cookie', 3); give('pbj', 2); give('crumbs', 3); give('juice', 1);
  if (ch >= 2) give('steven');
  if (ch >= 3) {   // Ch2's visit to Professor Plumb (suburb_rooms.js): password, Rootphone, hand cream
    give('rootphone'); give('suburb_handcream');
    for (const f of ['suburb.spikePassword', 'ch2.rootphone', 'suburb.handcream']) st.set(f);
  }
  if (ch >= 5) give('quack_tag');
  if (ch >= 6) give('permit');
  // Ch5 part 2 (the Test Kitchen under Thorne's garage, docs/TEST_KITCHEN.md) is done by Ch6
  if (ch >= 6) {
    for (const f of ['ch5.grumbleBeaten', 'ch5.tip', 'thorne.hatchSeen', 'lab.key', 'lab.hatchOpen', 'lab.entered', 'lab.log', 'conspiracy.lab', 'lab.brineMet', 'boss.brine', 'lab.grumble']) st.set(f);
    give('thorne_hatchkey'); give('k7_jar');
  }
  if (ch >= 7) give('splinter');
  if (p.get('pal')) { st.pals[p.get('pal')] = true; st.pal = p.get('pal'); }
  const map = p.get('map');
  const spawn = p.get('spawn');
  const x = p.get('x'), y = p.get('y');
  if (x && y) enterWorld(map, +x * 16 + 8, +y * 16 + 14, 'down');
  else enterWorld(map, spawn || undefined);
}

game.startNewGame = startNewGame;
game.loadGame = loadGame;
game.respawn = respawn;
game.toTitle = toTitle;

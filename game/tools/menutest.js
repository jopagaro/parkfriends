// Standalone harness for src/game/menus.js (does NOT import main.js, which boots the game).
// ?screen=title|pause|shop|gameover|chapter   &w=320&h=200 (force internal size)
// &seed=1 (write two fake save files)   &flavor=mint   &n=2&title=Gnome%20Rights (chapter)
import { initScreen, screen, present } from '../src/core/screen.js';
import { input, updateInput, pressed } from '../src/core/input.js';
import { initAudio, setVolumes } from '../src/core/audio.js';
import { drawText } from '../src/core/font.js';
import { GameState } from '../src/game/state.js';
import { UI } from '../src/art/ui.js';
import { MEMBERS, ITEMS, SKILLS, PALS, SHOPS, register } from '../src/game/data/registry.js';
import * as chars from '../src/art/characters.js';

const params = new URLSearchParams(location.search);
const tryImport = async p => { try { await import(p); return true; } catch (e) { console.info('harness: no', p, e.message); return false; } };

// ---- data: real data if present, test fallbacks otherwise
if (!(await tryImport('../src/game/data/index.js')))
  for (const f of ['members', 'skills', 'items', 'pals', 'enemies', 'shops']) await tryImport(`../src/game/data/${f}.js`);

if (!MEMBERS.shelly) register(MEMBERS, Object.fromEntries(['shelly', 'hazel', 'spike', 'pip', 'quack'].map(id => [id, {
  name: id[0].toUpperCase() + id.slice(1), species: 'Test critter',
  base: { hp: 30, pp: 10, off: 6, def: 6, spd: 6, guts: 5, luck: 5 }, grow: { hp: 5, pp: 2, off: 1.5, def: 1.5, spd: 1.5, guts: 0.6, luck: 0.6 },
  skills: [[1, 't_bonk'], [3, 't_snack']],
}])));
if (!Object.keys(SKILLS).length) register(SKILLS, {
  t_bonk: { name: 'Shell Slam', pp: 0, target: 'enemy', kind: 'damage', power: 10, desc: 'Lean on them. Firmly.' },
  t_snack: { name: 'Snack Run', pp: 3, target: 'ally', kind: 'heal', power: 20, desc: 'Fetch a snack from somewhere. Heals one friend a little.' },
});
if (!Object.keys(ITEMS).length) register(ITEMS, {
  hotdog: { name: 'Hot Dog', desc: 'Found it. Still warm. Do not ask. Restores 40 HP.', price: 16, kind: 'food', heal: 40 },
  cookie: { name: 'Cookie', desc: 'A soft cookie. Restores 20 HP.', price: 6, kind: 'food', heal: 20 },
  lemonade: { name: 'Lemonade', desc: 'A big paper cup of it. Restores 15 PP.', price: 18, kind: 'food', pp: 15 },
  picnic: { name: 'Picnic Basket', desc: 'Everyone shares. Restores 30 HP for the whole party.', price: 60, kind: 'food', heal: 30, target: 'allAllies' },
  smellingsalts: { name: 'Smelling Salts', desc: 'Wakes up a tuckered-out friend.', price: 40, kind: 'food', revive: 0.5 },
  bottlecap: { name: 'Bottle Cap Shield', desc: 'A very confident bottle cap.', price: 30, kind: 'gear', stats: { def: 3 }, who: ['shelly', 'spike'] },
  acornhelm: { name: 'Acorn Helmet', desc: 'Fits squirrels only.', price: 24, kind: 'gear', stats: { def: 2, spd: 1 }, who: ['hazel'] },
  luckypenny: { name: 'Lucky Penny', desc: 'Heads up. Of course.', price: 20, kind: 'charm', stats: { luck: 4 } },
  firecracker: { name: 'Party Popper', desc: 'Startles everyone. Battle only.', price: 12, kind: 'battle', power: 20 },
  trailmix: { name: 'Trail Mix', desc: 'Offer it to make a friend.', price: 8, kind: 'snack', snackPower: 1 },
  steven: { name: 'Steven', desc: "Hazel's reserve acorn. He has a name. Do not eat Steven.", price: 0, kind: 'key' },
  rootphone: { name: 'Rootphone', desc: 'Translates soil vibration. Mostly says "ow".', price: 0, kind: 'key' },
});
if (!Object.keys(SHOPS).length) register(SHOPS, {
  cornerstore: { name: 'Corner Store', greeting: "Hey! Welcome to the Corner Store. We've got snacks, we've got shields, we've got a pigeon problem.", items: Object.keys(ITEMS).filter(k => ITEMS[k].kind !== 'key') },
});
if (!Object.keys(PALS).length) register(PALS, {
  pigeon: { name: 'Pigeon', art: 'pigeon', desc: 'Former Pigeon Crew.', assist: { name: 'Peck Flurry', text: '{pal} pecked politely!' } },
});

// ---- state
function makeState() {
  const st = new GameState();
  const lv = { shelly: 7, hazel: 6, spike: 5, pip: 4, quack: 3 };
  for (const id of ['shelly', 'hazel', 'spike', 'pip', 'quack']) if (MEMBERS[id]) st.addMember(id, lv[id]);
  const ms = st.partyMembers();
  if (ms[1]) ms[1].hp = Math.floor(ms[1].maxhp / 3);
  if (ms[3]) { ms[3].hp = 0; }
  if (ms[2]) ms[2].status = { sleepy: 2 };
  const ids = Object.keys(ITEMS);
  ids.slice(0, 10).forEach((id, i) => st.give(id, 1 + (i % 3 === 0 ? 2 : 0)));
  for (const id of ids) if (ITEMS[id].kind === 'key') { st.give(id); break; }
  ids.filter(id => ITEMS[id].kind === 'gear').slice(0, 4).forEach(id => st.give(id));
  ids.filter(id => ITEMS[id].kind === 'charm').slice(0, 2).forEach(id => st.give(id));
  ids.filter(id => ITEMS[id].revive).slice(0, 1).forEach(id => st.give(id));
  st.coins = 247;
  const palIds = Object.keys(PALS);
  palIds.slice(0, 4).forEach(id => { st.pals[id] = true; st.friendsSeen[id] = true; });
  palIds.slice(4, 7).forEach(id => { st.friendsSeen[id] = true; });
  st.pal = palIds[0] || null;
  st.objective = 'Find Professor Plumb. Hazel says she smells like lavender hand cream.';
  st.chapter = 2; st.chapterTitle = 'Gnome Rights'; st.playTime = 3725;
  st.settings.flavor = params.get('flavor') || 'plain';
  st.map = params.get('map') || 'suburb';
  if (params.get('ch') != null) st.chapter = +params.get('ch');
  for (const f of (params.get('flags') || '').split(',').filter(Boolean)) st.flags[f] = true;
  return st;
}

// ---- minimal game object (mirrors main.js)
const game = {
  scenes: [], state: makeState(), overworld: null, time: 0, fade: 0, fadeColor: '#000',
  push(s) { this.scenes.push(s); s.onEnter?.(); return s; },
  pop(s) {
    const i = s ? this.scenes.lastIndexOf(s) : this.scenes.length - 1;
    if (i < 0) return;
    const [r] = this.scenes.splice(i, 1); r.onExit?.(); this.top()?.onResume?.(); return r;
  },
  replace(s) { while (this.scenes.length) this.pop(); return this.push(s); },
  top() { return this.scenes[this.scenes.length - 1]; },
  applySettings() { UI.flavor = this.state.settings.flavor; setVolumes(this.state.settings.music, this.state.settings.sfx); },
  startNewGame(slot) { banner(`startNewGame(${slot})`); },
  loadGame(slot) { banner(`loadGame(${slot})`); },
  respawn() { banner('respawn()'); },
  toTitle() { menus.then(m => game.replace(new m.TitleScene(game))); },
};
window.game = game;
const menus = import('../src/game/menus.js');
window.menus = menus;

function banner(text) {
  console.log('harness:', text);
  game.replace({ name: 'banner', update() { if (pressed('a')) start(); }, draw(g) {
    g.fillStyle = '#203040'; g.fillRect(0, 0, screen.W, screen.H);
    drawText(g, 'called ' + text, 10, 10, '#fff'); drawText(g, 'Z: restart screen', 10, 24, '#aaa');
  } });
}

// fake overworld to sit under pause/shop
class FakeWorld {
  constructor(open) { this.open = open; this.name = 'fakeworld'; this.t = 0; }
  update(dt) { this.t += dt; if (pressed('menu') || pressed('a')) this.open(); }
  draw(g) {
    for (let y = 0; y < screen.H; y += 16) for (let x = 0; x < screen.W; x += 16) { g.fillStyle = ((x + y) / 16) % 2 ? '#74c25a' : '#6cb852'; g.fillRect(x, y, 16, 16); }
    g.fillStyle = '#ecc485'; g.fillRect(0, (screen.H / 2) | 0, screen.W, 24);
    game.state.party.forEach((id, k) => { const s = chars.partySprite(id); g.drawImage(s.down.idle, screen.W / 2 - 50 + k * 20, screen.H / 2 - 4); });
  }
}

async function start() {
  const m = await menus;
  game.applySettings();
  const which = params.get('screen') || 'title';
  game.scenes = [];
  // stub SQ_LOG (importing the real sidequests.js pulls in main.js and boots the game); &errands=0 -> no log
  if (which === 'pause') m.setErrandLog?.(params.get('errands') === '0' ? null : [
    { id: 'bread', title: 'Bread', region: 'park', started: () => true, done: () => false, hint: () => 'Ask the park pigeons for the fountain pigeon\'s name. Walt, the retired one, likes to talk.' },
    { id: 'union', title: 'Local 212', region: 'city', started: () => true, done: () => false, hint: () => 'Get the union form signed by Walt (park), Beverly (suburb) and Hank (job site).' },
    { id: 'trade', title: 'The Long Way Home', region: 'park', started: () => false, done: () => false, hint: () => 'spoiler' },
    { id: 'gnome', title: 'Gnome Sweet Gnome', region: 'suburb', started: () => true, done: () => true, hint: () => '' },
    { id: 'hotdog', title: 'Hot Dog Diplomacy', region: 'city', started: s => !s.flag('t.noerr'), done: () => false, hint: () => { throw new Error('bad hint'); } },
  ]);
  if (which === 'title') game.replace(new m.TitleScene(game));
  else if (which === 'pause') { const w = new FakeWorld(() => m.openPauseMenu(game).then(() => console.log('harness: pause closed'))); game.replace(w); w.open(); }
  else if (which === 'shop') { const id = params.get('shop') || Object.keys(SHOPS)[0]; const w = new FakeWorld(() => m.openShop(game, id).then(() => console.log('harness: shop closed'))); game.replace(w); w.open(); }
  else if (which === 'gameover') game.replace(new m.GameOverScene(game));
  else if (which === 'worldmap') {
    const wm = await import('../src/game/worldmap.js');
    const w = new FakeWorld(() => wm.openWorldMap(game).then(() => console.log('harness: map closed')));
    game.replace(w); w.open();
  }
  else if (which === 'chapter') {
    const w = new FakeWorld(() => m.chapterCard(game, +(params.get('n') ?? 2), params.get('title') || 'Gnome Rights').then(() => console.log('harness: card done')));
    game.replace(w); w.open();
  }
}

// ---- boot
initScreen();
function forceSize() {
  const w = +params.get('w'), h = +params.get('h');
  if (!w || !h) return;
  const sc = Math.max(1, Math.floor(Math.min(innerWidth / w, innerHeight / h)));
  Object.assign(screen, { W: w, H: h, scale: sc });
  screen.fb.width = w; screen.fb.height = h; screen.g.imageSmoothingEnabled = false;
  screen.canvas.width = w * sc; screen.canvas.height = h * sc;
  screen.canvas.style.width = w * sc + 'px'; screen.canvas.style.height = h * sc + 'px';
  screen.canvas.style.left = '0px'; screen.canvas.style.top = '0px';
}
forceSize(); addEventListener('resize', () => setTimeout(forceSize));
input.firstGesture = () => { initAudio(); game.applySettings(); };
if (params.get('seed')) {
  const a = makeState(); a.save(1);
  const b = makeState(); b.party = ['shelly']; b.chapter = 0; b.chapterTitle = 'A Normal Tuesday'; b.playTime = 300; b.save(3);
}
await start();
function stepOnce() { updateInput(1 / 60); game.time += 1 / 60; game.top()?.update(1 / 60); }
function render() {
  const g = screen.g;
  g.fillStyle = '#000'; g.fillRect(0, 0, screen.W, screen.H);
  let s = game.scenes.length - 1;
  while (s > 0 && game.scenes[s].drawBelow) s--;
  for (let i = Math.max(0, s); i < game.scenes.length; i++) game.scenes[i].draw(g);
  present();
}
// Deterministic driving for automated tests (background tabs don't get rAF):
//   step(n) runs n 1/60 s updates;  await press('KeyZ') taps a key between steps.
window.step = (n = 1) => { for (let i = 0; i < n; i++) stepOnce(); render(); };
window.press = async (code, n = 1) => {
  for (let k = 0; k < n; k++) {
    dispatchEvent(new KeyboardEvent('keydown', { code, key: code }));
    window.step(2);
    dispatchEvent(new KeyboardEvent('keyup', { code, key: code }));
    window.step(2);
    await Promise.resolve(); await new Promise(r => setTimeout(r, 0)); window.step(1);
  }
};
let acc = 0, last = 0;
function frame(ts) {
  requestAnimationFrame(frame);
  const now = ts / 1000; acc += Math.min(0.1, now - (last || now)); last = now;
  let steps = 0;
  while (acc >= 1 / 60 && steps < 5) { stepOnce(); acc -= 1 / 60; steps++; }
  render();
}
requestAnimationFrame(frame);

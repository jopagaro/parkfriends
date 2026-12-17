// Battle harness: ?enc=<encounterId> | ?enemies=pigeon,goose  &lv=5 &party=shelly,hazel &pal=pigeon
//   &first=party|enemy  &auto=1 (start in auto mode)  &hp=0.3 (start party at 30% HP)
// Press Z after a battle to fight again. window.game.result holds the last result.
import { initScreen, screen, present } from '../src/core/screen.js';
import { input, updateInput } from '../src/core/input.js';
import { initAudio } from '../src/core/audio.js';
import { drawText } from '../src/core/font.js';
import { pressed } from '../src/core/input.js';
import { GameState } from '../src/game/state.js';
import '../src/game/data/index.js';
import { ENCOUNTERS, ENEMIES } from '../src/game/data/registry.js';
import { startBattle } from '../src/game/battle.js';

const q = new URLSearchParams(location.search);
const STEP = 1 / 60;
const game = {
  scenes: [], state: new GameState(), time: 0, fade: 0, result: null, battles: 0,
  push(s) { this.scenes.push(s); s.onEnter?.(); return s; },
  pop(s) {
    const i = s ? this.scenes.lastIndexOf(s) : this.scenes.length - 1;
    if (i < 0) return;
    const [r] = this.scenes.splice(i, 1); r.onExit?.(); this.top()?.onResume?.(); return r;
  },
  top() { return this.scenes[this.scenes.length - 1]; },
};
window.game = game;
window.__battleLog = [];

function setup() {
  const s = game.state = new GameState();
  const lv = +(q.get('lv') || 5);
  for (const id of (q.get('party') || 'shelly,hazel,spike,pip,quack').split(',')) s.addMember(id, lv);
  const hp = q.get('hp');
  if (hp) for (const m of s.partyMembers()) m.hp = Math.max(1, Math.round(m.maxhp * +hp));
  for (const [id, n] of [['cookie', 3], ['pbj', 2], ['waterballoon', 3], ['stinkbomb', 1], ['crumbs', 5], ['gourmet', 2], ['pep', 1], ['juice', 2], ['lettuce', 2], ['bandaid', 2], ['popper', 1], ['whistle', 1], ['feast', 1]]) s.give(id, n);
  s.coins = 50;
  const pal = q.get('pal') ?? 'goose';
  if (pal) { s.pals[pal] = true; s.pal = pal; }
}

const menuScene = {
  name: 'harness',
  update() {
    if (pressed('a')) go();
  },
  draw(g) {
    g.fillStyle = '#203040'; g.fillRect(0, 0, screen.W, screen.H);
    drawText(g, 'Battle harness', 8, 8, '#fff');
    drawText(g, `Last result: ${game.result ?? '-'}   (battles: ${game.battles})`, 8, 24, '#fff');
    drawText(g, 'Z: fight again', 8, 40, '#fff');
    let y = 60;
    for (const m of game.state.partyMembers()) { drawText(g, `${m.name} Lv${m.lv} HP ${m.hp}/${m.maxhp} PP ${m.pp}/${m.maxpp} EXP ${m.exp}`, 8, y, '#cde'); y += 12; }
    drawText(g, `coins ${game.state.coins}  pals ${Object.keys(game.state.pals).join(',')}  bag ${game.state.bag.map(b => b.id + 'x' + b.n).join(' ')}`.slice(0, 90), 8, y + 6, '#cde');
  },
};

async function go() {
  const spec = {};
  if (q.get('enc')) spec.encounter = q.get('enc');
  else spec.enemies = (q.get('enemies') || 'pigeon,pigeon').split(',');
  if (q.get('first')) spec.firstStrike = q.get('first');
  if (q.get('bg')) spec.bg = q.get('bg');
  if (q.get('norun')) spec.canRun = false;
  game.battles++;
  const p = startBattle(game, spec);
  if (q.get('auto')) setTimeout(() => { const b = game.scenes.find(s => s.name === 'battle'); if (b) b.auto = true; }, 1600);
  game.result = await p;
  console.log('battle result:', game.result);
}

let acc = 0, last = 0;
function frame(ts) {
  requestAnimationFrame(frame);
  const now = ts / 1000;
  const dt = Math.min(0.1, now - (last || now)); last = now; acc += dt;
  let steps = 0;
  while (acc >= STEP && steps < 5) { updateInput(STEP); game.time += STEP; game.top()?.update(STEP); acc -= STEP; steps++; }
  if (steps === 5) acc = 0;
  const g = screen.g;
  g.fillStyle = '#000'; g.fillRect(0, 0, screen.W, screen.H);
  let start = game.scenes.length - 1;
  while (start > 0 && game.scenes[start].drawBelow) start--;
  for (let i = Math.max(0, start); i < game.scenes.length; i++) game.scenes[i].draw(g);
  present();
}

initScreen();
input.firstGesture = () => initAudio();
setup();
game.push(menuScene);
// draw one frame of the harness so the swirl has something to capture
requestAnimationFrame(frame);
setTimeout(go, 300);

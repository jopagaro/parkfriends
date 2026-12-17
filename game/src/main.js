// Boot + fixed-timestep loop + scene stack.
import { initScreen, screen, present } from './core/screen.js';
import { input, updateInput } from './core/input.js';
import { initAudio, setVolumes } from './core/audio.js';
import { drawText } from './core/font.js';
import { GameState } from './game/state.js';
import { UI } from './art/ui.js';

const STEP = 1 / 60;

export const game = {
  scenes: [],
  state: new GameState(),
  overworld: null,
  time: 0,
  fade: 0,            // 0..1 black overlay owned by transitions
  fadeColor: '#000',
  debug: false,
  push(s) { this.scenes.push(s); s.onEnter?.(); return s; },
  pop(s) {
    const i = s ? this.scenes.lastIndexOf(s) : this.scenes.length - 1;
    if (i < 0) return;
    const [r] = this.scenes.splice(i, 1);
    r.onExit?.();
    this.top()?.onResume?.();
    return r;
  },
  // Replace the whole stack. Scenes flagged `keep` (in-flight fade transitions) survive on top,
  // so e.g. respawn() -> transition -> enterWorld() still fades back in.
  replace(s) {
    const kept = this.scenes.filter(x => x.keep);
    while (this.scenes.length) { const r = this.scenes.pop(); if (!r.keep) r.onExit?.(); }
    this.push(s);
    for (const k of kept) this.scenes.push(k);
    return s;
  },
  top() { return this.scenes[this.scenes.length - 1]; },
  applySettings() {
    UI.flavor = this.state.settings.flavor;
    setVolumes(this.state.settings.music, this.state.settings.sfx);
  },
};
window.game = game; // debug access

// A blocking fade transition: fade out, run mid(), fade in.
export function transition(mid, { out = 0.25, inn = 0.25, color = '#000', hold = 0.05 } = {}) {
  return new Promise(resolve => {
    const sc = {
      name: 'transition', drawBelow: true, keep: true, t: 0, phase: 0,
      update(dt) {
        this.t += dt;
        if (this.phase === 0) { game.fade = Math.min(1, this.t / out); if (this.t >= out) { this.phase = 1; this.t = 0; } }
        else if (this.phase === 1) {
          if (!this.ran) {
            this.ran = true; game.fadeColor = color;
            let r; try { r = mid?.(); } catch (e) { console.error('transition mid failed', e); }
            Promise.resolve(r).catch(e => console.error('transition mid failed', e)).then(() => { this.ready = true; });
          }
          if (this.ready && this.t >= hold) { this.phase = 2; this.t = 0; }
        } else if (this.phase === 2) { game.fade = Math.max(0, 1 - this.t / inn); if (this.t >= inn) { game.fade = 0; this.phase = 3; } }
        // phase 3: faded in. If mid() started a script that pushed scenes (a map's enter script saying
        // something), wait under them without touching game.fade, and resolve once they're gone, so the
        // caller of transition() still runs after the enter script, as before.
        if (this.phase === 3 && game.top() === this) { game.pop(this); resolve(); }
      },
      draw() {},
    };
    game.fadeColor = color;
    game.push(sc);
  });
}

function drawFade(g) {
  if (game.fade > 0) { g.globalAlpha = game.fade; g.fillStyle = game.fadeColor; g.fillRect(0, 0, screen.W, screen.H); g.globalAlpha = 1; }
}
// The fade layer normally covers everything. Scenes flagged `aboveFade` (dialogue boxes) draw ON TOP of
// it, so `yield g.fade('out'); yield g.say(null, '...')` shows narration on a black screen.
function drawScenes(g) {
  // find lowest scene that needs drawing
  let start = game.scenes.length - 1;
  while (start > 0 && game.scenes[start].drawBelow) start--;
  let faded = false;
  for (let i = Math.max(0, start); i < game.scenes.length; i++) {
    const sc = game.scenes[i];
    if (!faded && sc.aboveFade) { drawFade(g); faded = true; }
    sc.draw(g);
  }
  if (!faded) drawFade(g);
}

// A throwing scene must never kill the loop (rAF would stop re-arming). Log each distinct error once.
const seenErrors = new Set();
function reportLoopError(e, scene) {
  const key = (scene?.name || '?') + ':' + (e?.message || e);
  if (seenErrors.has(key)) return;
  seenErrors.add(key);
  console.error(`scene "${scene?.name || '?'}" threw:`, e);
}

let acc = 0, last = 0, lastFrameAt = 0, drawnOnce = false;
function frame(maxSteps = 5) {
  const now = performance.now() / 1000;
  lastFrameAt = now;
  let dt = Math.min(maxSteps > 5 ? 1.2 : 0.1, now - (last || now));
  last = now;
  acc += dt;
  let steps = 0;
  while (acc >= STEP && steps < maxSteps) {
    updateInput(STEP);
    game.time += STEP;
    const top = game.top();
    // A transition buried under scenes that its own mid() started (an enter script's g.say / g.wait)
    // keeps fading in, so that dialogue shows over the new map, not over black. Ticked before the top
    // scene so a script's own g.fade() wins.
    for (let i = game.scenes.length - 2; i >= 0; i--) {
      const s = game.scenes[i];
      if (s.name === 'transition' && s.ran && s.phase < 3) { try { s.update(STEP); } catch (e) { reportLoopError(e, s); } }
    }
    // transitions sit on top and drive themselves; the scene below them does not update
    try { top?.update(STEP); }
    catch (e) { reportLoopError(e, top); }
    if (game.overworld && game.state?.map && game.scenes.includes(game.overworld)) game.state.playTime += STEP;
    acc -= STEP; steps++;
  }
  if (steps === maxSteps) acc = 0;
  // Nothing simulated -> nothing changed: skip the redraw. On 120Hz (ProMotion) displays rAF fires twice
  // per 60Hz step, so this halves the GPU work.
  if (steps === 0 && drawnOnce) return;
  drawnOnce = true;
  const g = screen.g;
  g.fillStyle = '#000'; g.fillRect(0, 0, screen.W, screen.H);
  try { drawScenes(g); } catch (e) { reportLoopError(e, game.top()); g.globalAlpha = 1; }
  if (game.debug && game.overworld) {
    const p = game.overworld.leader;
    if (p) drawText(g, `${game.state.map} ${Math.floor(p.x / 16)},${Math.floor(p.y / 16)}`, 2, 2, '#fff', { shadow: '#000' });
  }
  present();
}

async function boot() {
  initScreen();
  input.firstGesture = () => { initAudio(); game.applySettings(); };
  const g = screen.g;
  g.fillStyle = '#000'; g.fillRect(0, 0, screen.W, screen.H);
  drawText(g, 'Loading...', 8, 8, '#fff'); present();
  await import('./content/index.js');
  const params = new URLSearchParams(location.search);
  const { startTitle, startNewGame, startDebug } = await import('./game/boot.js');
  if (params.get('map')) startDebug(params);
  else if (params.get('new') !== null) startNewGame(1);
  else startTitle();
  const raf = () => { frame(); requestAnimationFrame(raf); };
  requestAnimationFrame(raf);
  // background tabs pause rAF; keep simulating (agents test in hidden tabs)
  setInterval(() => { if (performance.now() / 1000 - lastFrameAt > 0.1) frame(72); }, 50);
}
boot();

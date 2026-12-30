// Battle scene (EarthBound-style, front view).
//
//   startBattle(game, spec) -> Promise<'win'|'lose'|'run'>
//   spec = { enemies:[ids] | encounter:id, bg?, music?, canRun=true, boss=false, noRewards? }
//
// Structure: the battle FLOW is an async function (run) that awaits small promises
// resolved by the scene's update(): typed messages, waits, menus and target pickers.
// (Swift port: same shape with async/await.) Party HP/PP are rolling odometers: the
// member's real value (state.members[id].hp) is the target and the displayed value rolls
// toward it; a member only faints when the DISPLAY reaches 0, and rolling freezes the
// moment the last enemy goes down.
import { screen } from '../core/screen.js';
import { drawText, wrapText, textWidth, LINE_H } from '../core/font.js';
import { pressed, btn, repeat } from '../core/input.js';
import { sfx, playMusic, stopMusic } from '../core/audio.js';
import { makeCanvas, tintCanvas } from '../core/gfx.js';
import { drawWindow, drawCursor, F, Menu } from '../art/ui.js';
import { makeBattleBG } from '../art/battlebg.js';
import { partySprite } from '../art/characters.js';
import { SKILLS, ITEMS, ENEMIES, PALS, ENCOUNTERS } from './data/registry.js';
import { PAL_MILESTONES } from './data/pals.js';

// Optional modules owned by other agents: load defensively.
let ART = null, MUSIC = {};
const artReady = import('../art/enemies.js').then(m => { ART = m; }).catch(() => {});
const musReady = import('../core/music.js').then(m => { MUSIC = m.MUSIC || {}; }).catch(() => {});
// Optional battle FX library: drawFx(g, name, t, x, y, opts), fxFor(anim) -> name | {name, dur}
let FX = null;
const fxReady = import('../art/fx.js').then(m => { FX = m; }).catch(() => {});
let CRIT = null; // critter art, for Friend Book entries flagged critter: true (quest friends)
import('../art/critters.js').then(m => { CRIT = m; }).catch(() => {});

const rand = (a, b) => a + Math.random() * (b - a);
const rint = (a, b) => a + Math.floor(Math.random() * (b - a + 1));
const pick = arr => arr[Math.floor(Math.random() * arr.length)];
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));

const STATUS = {
  stung: { name: 'Stung', tag: 'S', color: '#a050c8', turns: 99, persist: true, on: '{target} got stung!', off: '{target} isn\'t stung anymore.' },
  dozing: { name: 'Dozing', tag: 'Z', color: '#4a64c8', turns: 4, on: '{target} dozed off!', off: '{target} woke up!' },
  weird: { name: 'Weird', tag: '?', color: '#34a0a0', turns: 3, on: '{target} started feeling weird!', off: '{target} feels normal again.' },
  embarrassed: { name: 'Embarrassed', tag: 'E', color: '#ec7aa8', turns: 3, on: '{target} got embarrassed! (OFF down)', off: '{target} got over it.' },
  distracted: { name: 'Distracted', tag: '!', color: '#e88838', turns: 2, on: '{target} got distracted!', off: '{target} is paying attention again.' },
  homesick: { name: 'Homesick', tag: 'H', color: '#7a58a4', turns: 99, persist: true, on: '{target} got homesick!', off: '{target} feels better about things.' },
  pinned: { name: 'Pinned', tag: 'P', color: '#b07848', turns: 2, on: '{target} got pinned!', off: '{target} wriggled free!' },
  sealed: { name: 'Under Review', tag: 'R', color: '#5a6a7a', turns: 2, on: '{target}\'s skills are Closed For Review!', off: '{target}\'s skills reopened to the public.' },
  agreeable: { name: 'Agreeable', tag: 'A', color: '#d8b040', turns: 2, on: '{target} feels very agreeable.', off: '{target} has opinions again.' },
};
const STAT_NAME = { off: 'OFF', def: 'DEF', spd: 'SPD' };
const TEXT_SPEED = [0, 45, 75, 130];

// ------------------------------------------------------------------ text helpers
function nameOf(f, cap) {
  if (!f) return '';
  if (typeof f === 'string') return f;
  if (f.side === 'party') return f.name;
  if (f.side === 'pal') return f.name;
  if (f.def && f.def.the === false) return f.name;
  return (cap ? 'The ' : 'the ') + f.name;
}
const SELF = { shelly: 'herself', hazel: 'herself', quack: 'herself', spike: 'himself', pip: 'himself' };
function fill(text, map) {
  return String(text).replace(/\{(\w+)\}/g, (m, k, off, s) => {
    const v = map[k];
    if (v == null) return m;
    if (k === 'target' && v === map.user && v.side === 'party') return SELF[v.id] || 'themself';
    const before = s.slice(0, off);
    const cap = off === 0 || /[.!?]["')]?\s+$/.test(before) || /^["(]$/.test(before);
    return nameOf(v, cap);
  });
}

// ------------------------------------------------------------------ public entry
export async function startBattle(game, spec = {}) {
  await Promise.race([Promise.all([artReady, musReady, fxReady]), new Promise(r => setTimeout(r, 1500))]);
  const enc = spec.encounter ? ENCOUNTERS[spec.encounter] : null;
  const s = { canRun: true, ...(enc || {}), ...spec };
  if (enc && spec.canRun === undefined && enc.canRun !== undefined) s.canRun = enc.canRun;
  if (spec.encounter && !enc) console.error('battle: unknown encounter', spec.encounter, '(did data/enemies.js fail to load?)');
  s.enemies = (spec.enemies || enc?.enemies || ['pigeon']).filter(id => ENEMIES[id] || console.error('battle: unknown enemy', id, '(did data/enemies.js fail to load?)') || false);
  if (!s.enemies.length) s.enemies = ENEMIES.pigeon ? ['pigeon'] : Object.keys(ENEMIES).slice(0, 1);
  if (s.boss === undefined) s.boss = s.enemies.some(id => ENEMIES[id]?.boss);
  if (!s.bg) s.bg = s.enemies.map(id => ENEMIES[id]?.bg).find(Boolean) || 'park';
  if (s.boss && s.canRun === true && spec.canRun === undefined && enc?.canRun === undefined) s.canRun = false;

  const battle = new BattleScene(game, s);
  await swirl(game, battle.threatColor(), s.boss);
  return new Promise(resolve => {
    battle.onEnd = async (result) => {
      stopMusic(0.3);
      game.pop(battle);
      if (game.state) for (const m of game.state.partyMembers()) if (m.hp > 0) { /* keep */ }
      await fadeIn(game, 0.3);
      resolve(result);
    };
    game.push(battle);
  });
}

// EarthBound swirl: the current frame wobbles while spiral arms of the threat color
// sweep over it, then everything goes to black.
function swirl(game, color, boss) {
  const snap = makeCanvas(screen.W, screen.H);
  try { snap.getContext('2d').drawImage(screen.fb, 0, 0); } catch { /* no fb yet */ }
  const D = boss ? 1.35 : 1.0;
  return new Promise(resolve => {
    const sc = {
      name: 'swirl', t: 0,
      onEnter() { (boss ? sfx.boss : sfx.encounter)?.(); },
      update(dt) { this.t += dt; if (this.t >= D) { game.pop(sc); resolve(); } },
      draw(g) {
        const W = screen.W, H = screen.H, p = Math.min(1, this.t / D);
        g.fillStyle = '#000'; g.fillRect(0, 0, W, H);
        // wobbling snapshot
        const amp = 2 + p * 26;
        for (let y = 0; y < H; y += 1) {
          const dx = Math.sin(y * 0.09 + this.t * 14) * amp * ((y & 1) ? 1 : -1);
          g.drawImage(snap, 0, y, W, 1, dx, y, W, 1);
        }
        // spiral arms
        const cx = W / 2, cy = H / 2, R = Math.hypot(W, H) / 2 + 20;
        const rot = this.t * (boss ? 9 : 7);
        const arms = boss ? 4 : 3;
        g.fillStyle = color;
        const thick = 2 + p * p * 30;
        const extent = p * 1.25;
        for (let a = 0; a < arms; a++) {
          for (let i = 0; i < 260; i++) {
            const u = i / 260;
            if (u > extent) break;
            const r = u * R;
            const th = rot + a * Math.PI * 2 / arms + u * 7.5;
            const x = cx + Math.cos(th) * r, y = cy + Math.sin(th) * r;
            const sz = thick * (0.4 + u);
            g.fillRect(Math.round(x - sz / 2), Math.round(y - sz / 2), Math.ceil(sz), Math.ceil(sz));
          }
        }
        if (p > 0.72) { g.globalAlpha = (p - 0.72) / 0.28; g.fillStyle = '#000'; g.fillRect(0, 0, W, H); g.globalAlpha = 1; }
      },
    };
    game.push(sc);
  });
}

function fadeIn(game, dur) {
  return new Promise(resolve => {
    const sc = {
      name: 'battle-fadein', drawBelow: true, t: 0,
      update(dt) { this.t += dt; if (this.t >= dur) { game.pop(sc); resolve(); } },
      draw(g) { g.globalAlpha = clamp(1 - this.t / dur, 0, 1); g.fillStyle = '#000'; g.fillRect(0, 0, screen.W, screen.H); g.globalAlpha = 1; },
    };
    game.push(sc);
  });
}

// Menu whose right-aligned text sits at each COLUMN's right edge (ui.js Menu puts it at
// the window's right edge, which collides in 2-column lists).
class ColMenu extends Menu {
  draw(g, active = true) {
    const { w, h, cw } = this.size();
    const f = F();
    if (this.window) drawWindow(g, this.x, this.y, w, h, { title: this.title });
    for (let k = 0; k < this.items.length; k++) {
      const r = Math.floor(k / this.cols), c = k % this.cols;
      if (r < this.scroll || r >= this.scroll + this.maxRows) continue;
      const it = this.items[k];
      const tx = this.x + 14 + c * cw, ty = this.y + 7 + (r - this.scroll) * this.rowH;
      drawText(g, it.label, tx, ty, it.disabled ? f.dim : (it.color || f.text));
      if (it.right) drawText(g, it.right, this.x + 6 + (c + 1) * cw - 4, ty, f.dim, { align: 'right' });
      if (k === this.i && active) drawCursor(g, tx - 10, ty);
      else if (k === this.i) drawText(g, '▶', tx - 10, ty, f.dim);
    }
    if (this.scroll > 0) drawText(g, '↑', this.x + w - 10, this.y + 3, f.dim);
    if (this.scroll + this.maxRows < this.rows) drawText(g, '↓', this.x + w - 10, this.y + h - 12, f.dim);
  }
}

// ------------------------------------------------------------------ fighters
function placeholderSprite(id) {
  const c = makeCanvas(40, 40), g = c.getContext('2d');
  g.fillStyle = '#2b1d3a'; g.beginPath(); g.arc(20, 22, 17, 0, Math.PI * 2); g.fill();
  g.fillStyle = '#c8b8e8'; g.beginPath(); g.arc(20, 22, 15, 0, Math.PI * 2); g.fill();
  drawText(g, '?', 18, 17, '#2b1d3a');
  return { canvas: c, w: 40, h: 40 };
}
function enemySprite(id, fallback) {
  // art not drawn yet? use the fallback art id (e.g. royalguard -> goose) before the "?" blob
  if (fallback && ART?.ENEMY_ART_IDS && !ART.ENEMY_ART_IDS.includes(id)) id = fallback;
  try { if (ART?.battleSprite) return ART.battleSprite(id); } catch (e) { console.warn(e); }
  return placeholderSprite(id);
}

class BattleScene {
  constructor(game, spec) {
    this.name = 'battle';
    this.game = game; this.state = game.state; this.spec = spec;
    this.t = 0; this.fade = 1;
    this.waits = []; this.box = { lines: [], resolve: null };
    this.ui = null; this.windows = [];
    this.particles = []; this.pops = [];
    this.shakeT = 0; this.shakeAmt = 0;
    this.banner = null; this.smash = 0;
    this.frozen = false; this.over = false;
    this.auto = false; this.runTries = 0; this.palCD = 0;
    this.pool = { exp: 0, coins: 0, drops: [], friends: [] };
    this.feelingHits = 0; this.listens = 0;
    this.palShow = null;
    this.log = [];

    this.party = this.state.party.map((id, i) => {
      const m = this.state.members[id];
      const st = {};
      for (const k of Object.keys(m.status || {})) if (m.status[k] && STATUS[k]) st[k] = STATUS[k].turns;
      return {
        side: 'party', id, m, name: m.name, idx: i,
        hpD: m.hp, ppD: m.pp, out: m.hp <= 0,
        buffs: { off: 0, def: 0, spd: 0 }, st,
        raise: 0, raiseT: 0, shake: 0, defending: false, guardBy: null, guardT: 0, counter: 0, taunt: 0,
        spr: partySprite(id),
      };
    });
    this.enemies = [];
    for (const id of spec.enemies) this.addEnemy(id, false);
    this.layoutEnemies(true);
    for (const e of this.enemies) if (this.state.friendsSeen) this.state.friendsSeen[e.id] = true;

    // the final boss needs Shelly's Listen
    if (this.enemies.some(e => e.fear != null)) {
      const sh = this.state.members.shelly;
      if (sh && !sh.skills.includes('listen')) sh.skills.push('listen');
    }

    const pLv = this.avgPartyLv(), eLv = Math.max(...this.enemies.map(e => e.def.lv || 1));
    this.diff = eLv - pLv;
    let I = clamp(0.22 + this.diff * 0.06, 0.12, 0.55);
    if (spec.boss) I = 0.8;
    if (spec.bg === 'final') I = 1;
    this.bg = makeBattleBG(spec.bg, { intensity: I });
  }

  threatColor() {
    if (this.spec.bg === 'final') return '#fffdf4';
    if (this.spec.boss) return '#e8484e';
    if (this.diff <= -3) return '#6ad4c8';
    if (this.diff <= 1) return '#f2d24a';
    return '#f07a3a';
  }
  avgPartyLv() { const ms = this.party.map(f => f.m.lv); return ms.reduce((a, b) => a + b, 0) / Math.max(1, ms.length); }

  addEnemy(id, appear = true) {
    const d = ENEMIES[id];
    const spr = enemySprite(d.art || id, d.artFallback);
    const e = {
      side: 'enemy', id, def: d, name: d.name,
      hp: d.hp, maxhp: d.hp, pp: d.pp || 0, off: d.off, defn: d.def, spd: d.spd, guts: d.guts || 3, luck: d.luck || 3,
      buffs: { off: 0, def: 0, spd: 0 }, st: {}, fear: d.fear,
      spr, flashT: 0, shake: 0, alpha: appear ? 0 : 1, appear: appear ? 0.5 : 0,
      gone: false, dying: 0, friend: 0, x: 0, y: 0, tx: 0, phase: Math.random() * 6, counter: 0, taunt: 0,
    };
    // order-independent bosses (the Ch5 stamp trio) scale to the party: tuned for an average party level of
    // d.scaleFrom; +7% HP / +5% OFF per level above it, less below it (clamped)
    if (d.scaleFrom && this.state?.partyMembers) {
      const ms = this.state.partyMembers();
      const dl = ms.reduce((a, m) => a + m.lv, 0) / Math.max(1, ms.length) - d.scaleFrom;
      e.hp = e.maxhp = Math.round(d.hp * clamp(1 + 0.07 * dl, 0.8, 1.4));
      e.off = Math.round(d.off * clamp(1 + 0.05 * dl, 0.85, 1.25));
    }
    e.white = tintCanvas(spr.canvas, '#ffffff');
    this.enemies.push(e);
    return e;
  }
  liveEnemies() { return this.enemies.filter(e => !e.gone && e.hp > 0 && !e.befriended); }
  // could this enemy become a NEW Friend Book entry? (pal-able, not a boss, not already a friend)
  newFriend(e) { const d = e.def; return !!(d.pal && !d.boss && e.fear == null && !e.befriended && !this.state.pals?.[d.pal]); }
  tuckered(e) { return this.newFriend(e) && e.hp > 0 && e.hp < e.maxhp * 0.5; }
  liveParty() { return this.party.filter(f => !f.out); }

  layoutEnemies(snap) {
    const list = this.enemies.filter(e => !e.gone);
    const W = screen.W;
    const top = 56, bottom = screen.H - 62;
    const midY = (top + bottom) / 2;
    let sc = 1;
    const maxH = Math.max(...list.map(e => e.spr.h), 1);
    const totalW1 = list.reduce((a, e) => a + e.spr.w, 0) + (list.length - 1) * 8;
    if (maxH * 2 <= bottom - top + 10 && totalW1 * 2 <= W - 24) sc = 2;
    this.escale = sc;
    const totalW = list.reduce((a, e) => a + e.spr.w * sc, 0) + (list.length - 1) * 10;
    let x = Math.round((W - totalW) / 2);
    for (const e of list) {
      e.sc = sc;
      e.tx = x;
      e.ty = Math.round(midY - (e.spr.h * sc) / 2 + (list.length > 2 && list.indexOf(e) % 2 ? 6 : 0));
      // never let feet disappear behind the party cards (tall bosses grow upward instead)
      const floor = screen.H - 58;
      if (e.ty + e.spr.h * sc > floor) e.ty = Math.round(floor - e.spr.h * sc);
      if (snap || !e.x) { e.x = e.tx; e.y = e.ty; }
      x += e.spr.w * sc + 10;
    }
  }
  enemyCenter(e) { return { x: e.x + e.spr.w * e.sc / 2, y: e.y + e.spr.h * e.sc / 2 }; }

  // ------------------------------------------------------------------ cards
  cardRect(f) {
    const n = this.party.length, W = screen.W, H = screen.H;
    const gap = 3;
    const cw = Math.min(76, Math.floor((W - 8 - (n - 1) * gap) / n));
    const ch = 50;
    const total = n * cw + (n - 1) * gap;
    const x = Math.round((W - total) / 2) + f.idx * (cw + gap);
    const y = H - ch - 4 - Math.round(f.raise);
    return { x, y, w: cw, h: ch };
  }
  cardCenter(f) { const r = this.cardRect(f); return { x: r.x + r.w / 2, y: r.y + 14 }; }

  // ------------------------------------------------------------------ stats
  stat(f, k) {
    let v;
    if (f.side === 'party') v = this.state.stat(f.m, k);
    else v = k === 'def' ? f.defn : f[k];
    v = v || 0;
    const stage = f.buffs?.[k] || 0;
    if (stage) v *= Math.max(0.4, 1 + 0.25 * stage);
    if (k === 'off' && f.st.embarrassed) v *= 0.7;
    return v;
  }
  calcDamage(att, tgt, power = 1, opts = {}) {
    const off = this.stat(att, 'off'), def = this.stat(tgt, 'def');
    let base = Math.max(2 * off - def, off * 0.4);
    if (opts.smash) base = Math.max(base * 2, 4 * off - def);
    let dmg = base * power * rand(0.82, 1.18);
    if (tgt.defending && !opts.smash) dmg *= 0.5;
    if (att.side === 'enemy') dmg *= 0.88; // global ease: EarthBound-tough, not punishing
    if (att.side === 'enemy' && att.fear != null) dmg *= 0.4 + 0.1 * Math.max(0, att.fear);
    return Math.max(1, Math.round(dmg));
  }
  missChance(att, tgt) {
    if (tgt.st.dozing) return 0;
    const a = this.stat(att, 'spd'), b = this.stat(tgt, 'spd');
    return clamp(0.05 + (b - a) / (a + b + 12) * 0.2, 0.03, 0.16);
  }
  smashChance(att) {
    const g = att.side === 'party' ? this.state.stat(att.m, 'guts') : att.guts;
    return clamp(Math.max(1 / 22, g / (att.side === 'party' ? 480 : 700)), 0, 0.3);
  }

  // ------------------------------------------------------------------ async primitives
  wait(sec) { return new Promise(r => this.waits.push({ t: sec, r })); }
  // Typed message. opts: {append, waitA, hold}
  say(text, opts = {}) {
    if (!text) return Promise.resolve();
    this.log.push(text);
    if (window.__battleLog) window.__battleLog.push(text);
    const maxW = screen.W - 16 - 22;
    const lines = wrapText(text, maxW).map(s => ({ s, n: 0 }));
    if (!opts.append) this.box.lines = [];
    this.box.lines.push(...lines);
    this.box.waitA = !!opts.waitA;
    this.box.hold = opts.hold ?? 0.55;
    this.box.after = 0;
    this.box.visible = true;
    return new Promise(r => { this.box.resolve = r; });
  }
  menu(m, extra) {
    return new Promise(r => { this.ui = { kind: 'menu', menu: m, extra, resolve: r }; });
  }
  // side: 'enemy'|'ally'|'allyOut'|'allEnemies'|'allAllies'
  pickTarget(side, actor) {
    if (side === 'allEnemies' || side === 'allAllies' || side === 'self' || side === 'randomEnemies') return Promise.resolve(side === 'self' ? actor : side);
    let cands;
    if (side === 'enemy') cands = this.liveEnemies();
    else if (side === 'allyOut') cands = this.party.filter(f => f.out);
    else if (side === 'allyAny') cands = this.party.slice();
    else cands = this.liveParty();
    if (!cands.length) return Promise.resolve(null);
    if (cands.length === 1 && side === 'enemy') return Promise.resolve(cands[0]);
    let i = 0;
    if (actor && cands.includes(actor) && side !== 'enemy') i = cands.indexOf(actor);
    return new Promise(r => { this.ui = { kind: 'target', side, cands, i, resolve: r }; });
  }
  abortUI() {
    if (this.ui && !this.ui.done) { this.ui.done = true; const r = this.ui.resolve; this.ui = null; r({ abort: true }); }
  }

  // ------------------------------------------------------------------ effects
  fx(kind, x, y) {
    const P = this.particles;
    const add = (o) => P.push({ x, y, vx: 0, vy: 0, g: 0, life: 0.6, max: 0.6, col: '#fff', size: 2, ...o });
    switch (kind) {
      case 'hit': case 'slam': case 'acorn':
        for (let i = 0; i < 10; i++) { const a = Math.random() * Math.PI * 2, s = rand(30, 90); add({ vx: Math.cos(a) * s, vy: Math.sin(a) * s, col: pick(['#fffdf4', '#f2d24a', '#f8b860']), size: rint(1, 3), life: 0.35, max: 0.35 }); }
        if (kind === 'acorn') for (let i = 0; i < 3; i++) add({ vx: rand(-40, 40), vy: rand(-80, -30), g: 220, col: '#94603e', size: 3, life: 0.6 });
        break;
      case 'smash':
        for (let i = 0; i < 22; i++) { const a = Math.random() * Math.PI * 2, s = rand(60, 160); add({ vx: Math.cos(a) * s, vy: Math.sin(a) * s, col: pick(['#fffdf4', '#f2d24a', '#e8484e']), size: rint(2, 4), life: 0.5, max: 0.5 }); }
        break;
      case 'multi':
        for (let i = 0; i < 6; i++) add({ x: x + rand(-14, 14), y: y + rand(-12, 12), vx: rand(-30, 30), vy: rand(-30, 30), col: '#fffdf4', size: 2, life: 0.25 });
        break;
      case 'heal':
        for (let i = 0; i < 12; i++) add({ x: x + rand(-14, 14), y: y + rand(-4, 10), vy: rand(-40, -20), col: pick(['#9bdc6e', '#c4ef8c', '#fffdf4']), size: rint(1, 2), life: 0.8, max: 0.8, ch: i % 4 === 0 ? '+' : null });
        break;
      case 'buff':
        for (let i = 0; i < 5; i++) add({ x: x + rand(-14, 14), y: y + rand(0, 10), vy: -35, col: '#f2d24a', ch: '↑', life: 0.8, max: 0.8 });
        break;
      case 'debuff':
        for (let i = 0; i < 5; i++) add({ x: x + rand(-14, 14), y: y - rand(4, 14), vy: 30, col: '#7a98ee', ch: '↓', life: 0.8, max: 0.8 });
        break;
      case 'status': case 'zap': case 'wave':
        for (let i = 0; i < 6; i++) add({ x: x + rand(-16, 16), y: y + rand(-14, 6), vy: -18, vx: rand(-10, 10), col: pick(['#6ad4c8', '#ec7aa8', '#f2d24a']), ch: pick(['?', '!', '♪', '~']), life: 0.9, max: 0.9 });
        break;
      case 'star':
        for (let i = 0; i < 12; i++) { const a = i / 12 * Math.PI * 2; add({ vx: Math.cos(a) * 80, vy: Math.sin(a) * 80, col: '#f2d24a', ch: '★', life: 0.6, max: 0.6 }); }
        break;
      case 'chaos': case 'sparkle':
        for (let i = 0; i < 16; i++) add({ vx: rand(-70, 70), vy: rand(-110, -20), g: 200, col: pick(['#e8484e', '#f2d24a', '#9bdc6e', '#7a98ee', '#ec7aa8']), size: rint(1, 3), life: 0.9, max: 0.9 });
        break;
      case 'heart':
        for (let i = 0; i < 6; i++) add({ x: x + rand(-12, 12), y: y + rand(-8, 8), vy: rand(-40, -20), col: '#ec7aa8', ch: '♥', life: 1.1, max: 1.1 });
        break;
      case 'poof':
        for (let i = 0; i < 18; i++) { const a = Math.random() * Math.PI * 2, s = rand(15, 55); add({ x: x + rand(-10, 10), y: y + rand(-10, 10), vx: Math.cos(a) * s, vy: Math.sin(a) * s - 15, col: pick(['#fffdf4', '#dcdae6', '#f2d24a', '#b8ccff']), size: rint(1, 3), life: 0.9, max: 0.9, ch: i % 6 === 0 ? '★' : null }); }
        break;
      case 'listen':
        for (let i = 0; i < 4; i++) P.push({ ring: true, x, y, r: 4 + i * 10, vr: 40, life: 1.4, max: 1.4, col: '#fffdf4' });
        break;
    }
  }
  // Library effect (src/art/fx.js) if available. Returns true if one was started.
  bigFx(anim, x, y, opts = {}) {
    if (!FX?.drawFx || !anim) return false;
    let spec = null;
    try { spec = FX.fxFor ? FX.fxFor(anim, opts.src) : anim; } catch { spec = null; }
    if (!spec) return false;
    const name = typeof spec === 'string' ? spec : spec.name;
    const dur = (typeof spec === 'object' && spec.dur) || opts.dur || 0.6;
    if (!name) return false;
    (this.fxList || (this.fxList = [])).push({ name, t: 0, dur, x, y, opts });
    return true;
  }
  pop(x, y, text, col = '#fffdf4') { this.pops.push({ x, y, text: String(text), col, t: 0 }); }
  shake(amt = 2, t = 0.25) { this.shakeAmt = Math.max(this.shakeAmt, amt); this.shakeT = Math.max(this.shakeT, t); }
  boxOf(f) {
    if (f && f.side === 'enemy') return { w: Math.round(f.spr.w * (f.sc || 1)), h: Math.round(f.spr.h * (f.sc || 1)) };
    return { w: 40, h: 28 };
  }
  posOf(f) {
    if (f.side === 'enemy') return this.enemyCenter(f);
    return this.cardCenter(f);
  }

  // ------------------------------------------------------------------ main flow
  onEnter() {
    const mid = this.spec.music || (this.spec.bg === 'final' ? 'final' : this.spec.boss ? 'boss' : 'battle');
    const tr = typeof mid === 'string' ? MUSIC[mid] : mid;
    if (tr) playMusic(tr, true); else stopMusic();
    this.run().catch(e => { console.error(e); this.finish('win'); });
  }

  async run() {
    await this.wait(0.35);
    const first = this.enemies.find(e => e.def.boss) || this.enemies[0];
    let intro = first.def.intro;
    if (!intro) {
      const others = this.enemies.length - 1;
      intro = others === 0 ? `You ran into ${nameOf(first)}!`
        : `${nameOf(first, true)} and ${others === 1 ? 'a friend' : 'its cohort'} ${this.spec.boss ? 'block the way!' : 'showed up!'}`;
    }
    if (this.spec.boss) { const c = this.enemyCenter(first); this.bigFx('bossRoar', c.x, c.y, { side: 'enemy', ...this.boxOf(first), text: '' }); }
    await this.say(intro, this.spec.boss ? { hold: 0.9 } : {});
    if (!this.spec.boss && this.enemies.some(e => this.newFriend(e))) await this.say('(♥ Could be a new friend!)', { append: true, hold: 0.4 });
    // first strike (overworld touched the enemy from behind / got ambushed)
    if (this.spec.firstStrike === 'party') {
      this.freeRound = true;
      await this.say('You got the jump on them!', { hold: 0.5 });
    } else if (this.spec.firstStrike === 'enemy') {
      await this.say(`${nameOf(this.enemies[0], true)} snuck up on you!`, { hold: 0.5 });
      for (const e of this.liveEnemies().sort((a, b) => b.spd - a.spd)) {
        if (this.allOut()) break;
        await this.enemyAct(e);
        await this.flushFaints();
        await this.wait(0.12);
      }
      if (this.allOut()) return this.end('lose');
    }
    for (;;) {
      const r = await this.round();
      if (r) return this.end(r);
    }
  }

  async round() {
    this.roundNo = (this.roundNo || 0) + 1;
    this.box.visible = false;
    if (this.allOut()) return 'lose';
    const choice = await this.chooseCommands();
    this.windows = []; this.ui = null;
    if (this.allOut()) return 'lose';
    this.box.visible = true;
    let acts = choice.acts || [];
    if (choice.run) {
      const r = await this.tryRun();
      if (r) return 'run';
      acts = [];
    }
    for (const a of acts) if (a.type === 'defend') a.actor.defending = true;
    if (!this.freeRound) for (const e of this.liveEnemies()) acts.push({ type: 'enemy', actor: e });
    this.freeRound = false;
    // speed order (Wheel Dash and friends go first)
    for (const a of acts) {
      const pri = a.skill && SKILLS[a.skill]?.priority ? 1000 : a.type === 'defend' ? 2000 : 0;
      a.order = pri + this.stat(a.actor, 'spd') * rand(0.75, 1.25);
    }
    acts.sort((a, b) => b.order - a.order);
    for (const a of acts) {
      if (this.liveEnemies().length === 0) break;
      if (this.allOut()) break;
      const f = a.actor;
      if (f.side === 'party' && f.out) continue;
      if (f.side === 'enemy' && (f.gone || f.hp <= 0 || f.befriended || f.lingering)) continue;
      if (f.side === 'party') {
        f.raiseT = 1;
        await this.partyAct(a);
        f.raiseT = 0;
      } else await this.enemyAct(f);
      await this.flushFaints();
      const res = await this.checkEnemies();
      if (res) return res;
      await this.wait(0.12);
    }
    if (this.liveEnemies().length === 0) return 'win';
    await this.endOfRound();
    await this.flushFaints();
    const res = await this.checkEnemies();
    if (res) return res;
    if (this.allOut()) return 'lose';
    return null;
  }

  allOut() { return this.party.every(f => f.out); }
  // the fight is decided: nobody left, or the boss is down and its backup is about to go home.
  // Freezing the HP odometers here gives photo-finish wins the usual mercy (finalizeHP keeps whatever is left).
  wonNow() { const live = this.liveEnemies(); return !live.length || (this.enemies.some(e => e.def.boss) && !live.some(e => e.def.boss)); }

  async flushFaints() {
    // the roll might still be going; faints are announced as they happen
    for (const f of this.party) if (f.out && !f.announced) {
      f.announced = true;
      await this.say(`${f.name} got all tuckered out and had to sit down.`);
    }
  }

  async checkEnemies() {
    for (const e of this.enemies) {
      if (e.gone) continue;
      if (e.befriended) {
        e.leaveT = 0.001;
        this.fx('heart', this.enemyCenter(e).x, this.enemyCenter(e).y);
        await this.wait(0.7);
        e.gone = true;
        this.pool.exp += e.def.exp || 0;
        continue;
      }
      if (e.hp <= 0) {
        e.dying = 0.001; sfx.defeat?.();
        const c = this.enemyCenter(e);
        this.fx('poof', c.x, c.y);
        this.bigFx('poof', c.x, c.y, { side: 'enemy', ...this.boxOf(e) });
        await this.say(fill(e.def.defeat || '{user} calmed down and wandered off.', { user: e }));
        e.gone = true;
        this.pool.exp += e.def.exp || 0;
        this.pool.coins += e.def.coins || 0;
        for (const d of e.def.drops || []) if (Math.random() < d.chance) { this.pool.drops.push({ item: d.item, from: e }); break; }
      }
    }
    // a boss's backup doesn't stick around once the boss has calmed down (or made friends)
    if (this.enemies.some(e => e.def.boss) && !this.liveEnemies().some(e => e.def.boss)) {
      const rest = this.liveEnemies();
      if (rest.length) {
        this.frozen = true;
        for (const e of rest) { e.dying = 0.001; const c = this.enemyCenter(e); this.bigFx('calm', c.x, c.y, { side: 'enemy', ...this.boxOf(e) }); }
        await this.say(rest.length === 1 ? `${nameOf(rest[0], true)} lost interest and went home.` : 'Everyone else lost interest and went home.');
        for (const e of rest) { e.gone = true; this.pool.exp += e.def.exp || 0; this.pool.coins += e.def.coins || 0; }
      }
    }
    this.layoutEnemies(false);
    if (this.liveEnemies().length === 0) return 'win';
    return null;
  }

  // ------------------------------------------------------------------ command phase
  async chooseCommands() {
    const acts = [];
    const fs = this.party;
    let i = 0;
    while (i < fs.length) {
      if (this.allOut()) return { abort: true };
      const f = fs[i];
      if (f.out || this.cantAct(f)) { acts[i] = null; i++; continue; }
      if (this.auto) { acts[i] = this.autoAct(f, acts); i++; continue; }
      f.raiseT = 1;
      const r = await this.pickFor(f, acts);
      f.raiseT = 0;
      if (r?.abort) return { abort: true };
      if (r === 'back') {
        let j = i - 1;
        while (j >= 0 && (fs[j].out || this.cantAct(fs[j]))) j--;
        if (j >= 0) { i = j; acts[i] = null; }
        continue;
      }
      if (r === 'auto') { this.auto = true; continue; }
      if (r.type === 'run') return { run: true };
      acts[i] = r; i++;
    }
    return { acts: acts.filter(Boolean) };
  }
  cantAct(f) { return !!f.st.dozing; }

  async pickFor(f, acts) {
    const palUsed = acts.some(a => a && a.type === 'pal');
    const palId = this.state.pal;
    const palReady = palId && PALS[palId] && this.palCD <= 0 && !palUsed;
    const cmds = [
      { label: 'Bash' }, { label: 'Skills', disabled: !f.m.skills.length || !!f.st.sealed }, { label: 'Goods' },
      { label: palId && this.palCD > 0 ? `Pal(${this.palCD})` : 'Pal', disabled: !palReady },
      { label: 'Defend' }, { label: 'Check' }, { label: 'Run', disabled: !this.spec.canRun }, { label: 'Auto' },
    ];
    const W = screen.W;
    const colW = Math.min(70, Math.floor((W - 30) / 4));
    const cm = new Menu(cmds, { cols: 4, x: 8, y: 8, colW, w: Math.min(W - 16, colW * 4 + 16), start: f.lastCmd || 0 });
    for (;;) {
      this.windows = [cm];
      const c = await this.menu(cm);
      if (c?.abort) return c;
      if (c === -1) { this.windows = []; return 'back'; }
      f.lastCmd = c;
      const label = cmds[c].label;
      if (label === 'Bash') {
        this.windows = [];
        const t = await this.pickTarget('enemy', f);
        if (t?.abort) return t;
        if (!t) continue;
        return { type: 'bash', actor: f, target: t };
      }
      if (label === 'Skills') {
        const r = await this.pickSkill(f, cm);
        if (r?.abort) return r;
        if (r) return r;
        continue;
      }
      if (label === 'Goods') {
        const r = await this.pickItem(f, cm);
        if (r?.abort) return r;
        if (r) return r;
        continue;
      }
      if (label.startsWith('Pal')) return { type: 'pal', actor: f };
      if (label === 'Defend') return { type: 'defend', actor: f };
      if (label === 'Check') {
        this.windows = [];
        const t = await this.pickTarget('enemy', f);
        if (t?.abort) return t;
        if (!t) continue;
        this.windows = [];
        this.box.visible = true;
        const d = t.def;
        await this.say(`${nameOf(t, true)}  Lv${d.lv}  OFF ${Math.round(this.stat(t, 'off'))}  DEF ${Math.round(this.stat(t, 'def'))}`, { hold: 0.1 });
        await this.say(d.flavor || 'It looks like it has a lot going on.', { append: true, waitA: true });
        if (d.pal && !d.boss) {
          const hp = t.hp / t.maxhp;
          await this.say(this.state.pals[d.pal] ? 'It\'s already in your Friend Book.'
            : hp >= 0.7 ? '♥ It could be a friend. Right now it\'s full of beans. (Tire it out, then try a snack.)'
            : hp >= 0.4 ? '♥ It could be a friend. It\'s getting tired. (A snack might work.)'
            : '♥ It could be a friend. It\'s worn out. Snack time!', { waitA: true });
        }
        this.box.visible = false;
        continue;
      }
      if (label === 'Run') return { type: 'run', actor: f };
      if (label === 'Auto') { this.windows = []; return 'auto'; }
    }
  }

  async pickSkill(f, cm) {
    const hasFear = this.liveEnemies().some(e => e.fear != null);
    const ids = f.m.skills.filter(id => SKILLS[id]);
    const items = ids.map(id => {
      const s = SKILLS[id];
      const dis = f.m.pp < s.pp || (s.id === 'listen' && !hasFear);
      return { label: s.name, right: s.pp ? String(s.pp) : '-', disabled: dis };
    });
    const W = screen.W;
    const colW = Math.floor((W - 30) / 2);
    // the list takes the command menu's place up top, so the enemies stay visible while browsing
    const sm = new ColMenu(items, { cols: 2, x: 8, y: 8, colW, w: colW * 2 + 14, maxRows: screen.H < 200 ? 3 : 4 });
    sm.onMove = () => {};
    for (;;) {
      this.windows = [sm, { draw: g => this.drawHelp(g, `${SKILLS[ids[sm.i]]?.desc || ''}  (${f.name}: ${f.m.pp} PP)`, sm) }];
      const c = await this.menu(sm);
      if (c?.abort) return c;
      if (c === -1) return null;
      const sk = SKILLS[ids[c]];
      const side = sk.target === 'enemy' ? 'enemy' : sk.target === 'ally' ? (sk.kind === 'revive' ? 'allyOut' : 'ally') : sk.target;
      if (side === 'allyOut' && !this.party.some(p => p.out)) { sfx.buzz?.(); await this.flashNote('Nobody needs that right now.'); continue; }
      this.windows = side === 'enemy' ? [] : [cm];
      const t = await this.pickTarget(side, f);
      if (t?.abort) return t;
      if (!t) continue;
      return { type: 'skill', actor: f, skill: sk.id, target: t };
    }
  }

  async pickItem(f, cm) {
    const entries = this.state.bag.filter(b => ITEMS[b.id] && ['food', 'battle', 'snack'].includes(ITEMS[b.id].kind));
    if (!entries.length) { sfx.buzz?.(); await this.flashNote('There\'s nothing useful in the bag.'); return null; }
    const items = entries.map(b => ({ label: ITEMS[b.id].name, right: 'x' + b.n }));
    const W = screen.W;
    const colW = Math.floor((W - 30) / 2);
    const im = new ColMenu(items, { cols: 2, x: 8, y: 8, colW, w: colW * 2 + 14, maxRows: screen.H < 200 ? 3 : 4 });
    for (;;) {
      this.windows = [im, { draw: g => this.drawHelp(g, ITEMS[entries[im.i]?.id]?.desc, im) }];
      const c = await this.menu(im);
      if (c?.abort) return c;
      if (c === -1) return null;
      const it = ITEMS[entries[c].id];
      let side = it.target || (it.kind === 'food' ? 'ally' : 'enemy');
      if (it.revive) side = 'allyOut';
      if (side === 'allyOut' && !this.party.some(p => p.out)) { sfx.buzz?.(); await this.flashNote('Nobody needs that right now.'); continue; }
      this.windows = side === 'enemy' ? [] : [cm];
      const t = await this.pickTarget(side, f);
      if (t?.abort) return t;
      if (!t) continue;
      return { type: 'item', actor: f, item: it.id, target: t };
    }
  }

  async flashNote(text) {
    const keep = this.windows;
    this.windows = [];
    this.box.visible = true;
    await this.say(text, { hold: 0.7 });
    this.box.visible = false;
    this.windows = keep;
  }

  autoAct(f) {
    // heal a hurting friend if we can; else the strongest affordable damage skill; else bash
    const hurt = this.liveParty().filter(p => p.m.hp < p.m.maxhp * 0.35).sort((a, b) => a.m.hp - b.m.hp)[0];
    if (hurt && !f.st.sealed) {
      const heal = f.m.skills.map(id => SKILLS[id]).find(s => s && s.kind === 'heal' && s.pp <= f.m.pp && (s.target !== 'self' || hurt === f));
      if (heal) return { type: 'skill', actor: f, skill: heal.id, target: heal.target === 'allAllies' ? 'allAllies' : heal.target === 'self' ? f : hurt };
    }
    const es = this.liveEnemies();
    const fear = es.find(e => e.fear != null);
    if (fear && f.id === 'shelly' && !f.st.sealed && f.m.skills.includes('listen')) return { type: 'skill', actor: f, skill: 'listen', target: fear };
    // focus the boss once it's below half (its backup goes home when it calms down), else pick off the weakest
    const boss = es.find(e => e.def.boss);
    const t = boss && (boss.hp < boss.maxhp * 0.5 || es.length === 1) ? boss : es.slice().sort((a, b) => a.hp - b.hp)[0];
    // damage skills: always keep PP for this member's cheapest heal/revive; in ordinary fights only spend the top half of the PP bar
    const sks = f.m.skills.map(id => SKILLS[id]).filter(Boolean);
    const reserve = Math.min(Infinity, ...sks.filter(s => s.kind === 'heal' || s.kind === 'revive').map(s => s.pp || 0));
    const spare = f.m.pp - (reserve === Infinity ? 0 : reserve) - (this.spec.boss ? 0 : f.m.maxpp * 0.5);
    let best = null, bestScore = 1.15; // a skill has to beat a Bash by a bit to be worth the PP
    const feelings = es.every(e => e.fear != null) || !!f.st.sealed; // can't be hurt (don't burn PP on it), or skills are sealed
    for (const s of sks) {
      if (feelings || s.kind !== 'damage' || !(s.pp <= spare)) continue;
      const hits = Array.isArray(s.hits) ? (s.hits[0] + s.hits[1]) / 2 : 1;
      const n = s.target === 'allEnemies' ? es.length : s.target === 'randomEnemies' ? hits : s.target === 'enemy' ? 1 : 0;
      const score = (s.power || 1) * n;
      if (score > bestScore) { best = s; bestScore = score; }
    }
    if (best) return { type: 'skill', actor: f, skill: best.id, target: best.target === 'enemy' ? t : best.target };
    return { type: 'bash', actor: f, target: t };
  }

  async tryRun() {
    this.runTries++;
    const ps = this.liveParty().reduce((a, f) => a + this.stat(f, 'spd'), 0) / Math.max(1, this.liveParty().length);
    const es = this.liveEnemies().reduce((a, e) => a + this.stat(e, 'spd'), 0) / Math.max(1, this.liveEnemies().length);
    const p = this.runTries >= 4 ? 1 : clamp(0.45 + (ps - es) / (ps + es + 1) * 0.9, 0.15, 0.95);
    await this.say('The party tried to run away...');
    await this.wait(0.25);
    if (Math.random() < p) {
      sfx.run?.();
      await this.say('...and got away!', { append: true, hold: 0.5 });
      return true;
    }
    sfx.buzz?.();
    await this.say(pick(['...but couldn\'t get away!', '...but tripped over a root!', '...but everyone ran in different directions!']), { append: true });
    return false;
  }

  // ------------------------------------------------------------------ party actions
  async partyAct(a) {
    const f = a.actor;
    if (await this.statusBlocks(f)) return;
    if (a.type === 'defend') { await this.say(`${f.name} braced for whatever this is.`, { hold: 0.35 }); return; }
    if (a.type === 'bash') return this.doBash(f, a.target);
    if (a.type === 'skill') return this.doSkill(f, SKILLS[a.skill], a.target);
    if (a.type === 'item') return this.doItem(f, ITEMS[a.item], a.target);
    if (a.type === 'pal') return this.doPal(f);
  }

  // returns true if the actor loses its turn
  async statusBlocks(f) {
    if (f.st.dozing) {
      if (Math.random() < 0.35) { delete f.st.dozing; await this.say(`${nameOf(f, true)} woke up!`); return false; }
      await this.say(`${nameOf(f, true)} is dozing. ${pick(['Zzz...', 'Muttering "five more minutes."', 'Mumbling about acorns.'])}`, { hold: 0.4 });
      return true;
    }
    if (f.st.distracted && Math.random() < 0.5) {
      const what = f.side === 'party' ? pick(['a butterfly', 'a very interesting leaf', 'a smell', 'a cloud shaped like a sandwich', 'their own reflection'])
        : pick(['a butterfly', 'its phone', 'a bottle cap of possible value', 'a noise it decided was about it']);
      await this.say(`${nameOf(f, true)} got distracted by ${what}.`);
      return true;
    }
    if (f.st.agreeable) { // Korvac Krisps: goes along with it for one turn
      delete f.st.agreeable;
      await this.say(`${nameOf(f, true)} said "Sounds good!" and went along with whatever was happening.`);
      return true;
    }
    if (f.st.pinned && Math.random() < 0.6) {
      await this.say(`${nameOf(f, true)} is pinned under something warm and heavy. ${pick(['It is breathing.', 'It sighed contentedly.', 'It smells like a couch.'])}`);
      return true;
    }
    if (f.st.homesick && Math.random() < 0.25) {
      await this.say(`${nameOf(f, true)} thought about home for a while...`);
      return true;
    }
    return false;
  }

  // an enemy that just started lingering (new-friend linger) is left alone for the rest of that round
  resting(e) { return !!(e && e.lingering && e.lingerRound === this.roundNo); }
  retarget(t, side = 'enemy', allowResting = false) {
    if (side === 'enemy') {
      const others = () => this.liveEnemies().filter(e => !this.resting(e));
      if (t && t.side === 'enemy' && !t.gone && t.hp > 0 && !t.befriended) {
        if (!allowResting && this.resting(t)) { const o = others(); if (o.length) return pick(o); }
        return t;
      }
      const o = allowResting ? this.liveEnemies() : others();
      return pick(o.length ? o : this.liveEnemies()) || null;
    }
    if (t && t.side === 'party' && !t.out) return t;
    return pick(this.liveParty()) || null;
  }

  async doBash(f, target) {
    let t = this.retarget(target);
    if (!t) return;
    if (this.resting(t)) { await this.say(`${f.name} let ${nameOf(t)} catch its breath.`, { hold: 0.3 }); return; }
    const verb = (f.side === 'party' && { shelly: 'bonked', hazel: 'swatted at', spike: 'booped', pip: 'nibbled', quack: 'flapped at' }[f.id]) || 'went after';
    if (f.st.weird && Math.random() < 0.4) {
      t = pick(this.liveParty()) || t;
      await this.say(`${f.name} is feeling weird... and ${verb} ${t === f ? (SELF[f.id] || 'themself') : t.name}!`);
      return this.dealToParty(f, t, Math.max(1, Math.round(this.calcDamage(f, t, 0.5))));
    }
    await this.say(`${f.name} ${verb} ${nameOf(t)}!`, { hold: 0.2 });
    f.raise = 8;
    await this.wait(0.1);
    if (t.fear != null) return this.cantHitFeeling(t);
    if (Math.random() < this.missChance(f, t)) {
      sfx.miss?.();
      await this.say(pick(['Just missed!', 'Whiff! Missed!', `${nameOf(t, true)} dodged!`]), { append: true });
      return;
    }
    const smash = Math.random() < this.smashChance(f);
    const dmg = this.calcDamage(f, t, 1, { smash });
    if (smash) await this.doSmash(t);
    { const c = this.enemyCenter(t); this.bigFx(smash ? 'smash' : 'bash', c.x, c.y, { from: this.cardCenter(f), side: 'enemy', ...this.boxOf(t), ...(smash ? { text: '' } : {}) }); }
    await this.dealToEnemy(t, dmg, { anim: smash ? 'smash' : 'hit' });
  }

  async doSmash(t) {
    sfx.smash?.();
    this.banner = { text: 'SMAAAASH!!', t: 0, dur: 0.8, col: '#f2d24a' };
    this.shake(4, 0.4);
    await this.say('SMAAAASH!!', { append: true, hold: 0.15 });
  }

  async cantHitFeeling(t) {
    this.feelingHits++;
    const c = this.enemyCenter(t);
    this.fx('listen', c.x, c.y);
    await this.say('...it passed right through. You can\'t hit a feeling.', { append: true });
    if (this.feelingHits === 2 && this.state.party.includes('hazel')) await this.say('Hazel: "Shelly. That\'s not working. What does it actually WANT?"', { waitA: true });
    if (this.feelingHits === 4) await this.say('(Shelly has a skill for this. It doesn\'t cost anything but patience.)', { waitA: true });
  }

  // apply damage to an enemy; returns damage dealt
  async dealToEnemy(t, dmg, opts = {}) {
    if (t.fear != null) { await this.cantHitFeeling(t); return 0; }
    if (t.gone || t.befriended) return 0;
    if (this.resting(t)) return 0; // already lingering this round: the rest of the turn's damage doesn't land
    // new-friend linger: a not-yet-collected critter (outside boss fights) that would be calmed stays
    // at 1 HP instead, once per battle, so there's a beat to offer it a snack. Auto just finishes it.
    let linger = false;
    if (dmg >= t.hp && !this.spec.boss && !this.lingerUsed && this.newFriend(t)) {
      linger = true; this.lingerUsed = true;
      t.lingering = true; t.lingerRound = this.roundNo; t.tiredSaid = true;
    }
    t.hp = linger ? 1 : Math.max(0, t.hp - dmg);
    t.flashT = 0.18; t.shake = 0.3;
    t.hitT = 0.001; t.hitAmt = opts.anim === 'smash' ? 6 : 3;
    const c = this.enemyCenter(t);
    this.fx(opts.anim || 'hit', c.x, c.y);
    this.pop(c.x, t.y - 2, dmg);
    if (opts.anim !== 'smash') sfx.hit?.();
    if (t.st.dozing && Math.random() < 0.5) delete t.st.dozing;
    if (this.wonNow()) this.frozen = true;
    if (!opts.quiet) await this.say(`${nameOf(t, true)} took ${dmg} damage!`, { append: true, hold: 0.35 });
    if (linger) await this.say(`${nameOf(t, true)} is tuckered out... and is eyeing your snacks.`, { append: true, hold: 0.6 });
    else if (!t.tiredSaid && this.tuckered(t)) {
      t.tiredSaid = true;
      await this.say(`${nameOf(t, true)} looks tuckered out. (A snack might work now!)`, { append: true, hold: 0.5 });
    }
    // prickle counter on party members doesn't apply here; enemies with counter:
    return dmg;
  }

  // damage to a party member (rolling HP)
  async dealToParty(src, f, dmg, opts = {}) {
    if (f.out) return 0;
    // Withdraw: Shelly takes the hit instead
    if (f.guardBy && f.guardBy !== f && !f.guardBy.out && f.guardT > 0 && !opts.noGuard) {
      const gd = f.guardBy;
      await this.say(`${gd.name} stepped in front of ${f.name}!`, { append: true, hold: 0.2 });
      f = gd;
      dmg = Math.max(1, Math.round(dmg * 0.75));
    }
    f.m.hp = Math.max(0, f.m.hp - dmg);
    f.shake = 0.4;
    const c = this.cardCenter(f);
    this.pop(c.x, c.y - 18, dmg, '#ffb4cc');
    sfx.hurt?.();
    this.shake(opts.smash ? 4 : 1.5, opts.smash ? 0.4 : 0.18);
    if (f.st.dozing && Math.random() < 0.5) delete f.st.dozing;
    if (!opts.quiet) {
      if (f.m.hp === 0 && f.hpD > 0) await this.say(dmg >= f.m.maxhp * 0.25 ? `${f.name} took a LOT of damage! HANG IN THERE! (${dmg})` : `${f.name} took ${dmg} damage! HANG IN THERE!`, { append: true, hold: 0.45 });
      else await this.say(`${f.name} took ${dmg} damage!`, { append: true, hold: 0.35 });
    }
    // Prickle Guard counterattack
    if (f.counter > 0 && src && src.side === 'enemy' && !src.gone && src.hp > 0 && src.fear == null) {
      const cd = Math.max(1, Math.round(this.calcDamage(f, src, 0.8)));
      await this.say(`${nameOf(src, true)} got prickled!`, { append: true, hold: 0.15 });
      await this.dealToEnemy(src, cd, { anim: 'multi' });
    }
    return dmg;
  }

  healParty(f, amt) {
    if (f.out) return 0;
    const before = f.m.hp;
    f.m.hp = Math.min(f.m.maxhp, f.m.hp + Math.round(amt));
    const got = f.m.hp - before;
    const c = this.cardCenter(f);
    this.fx('heal', c.x, c.y);
    if (got > 0) this.pop(c.x, c.y - 18, '+' + got, '#9bdc6e');
    return got;
  }

  applyStatus(t, status, chance = 1) {
    if (!STATUS[status] || t.fear != null) return false;
    if (t.side === 'enemy' && t.def.boss && ['dozing', 'weird', 'distracted'].includes(status)) chance *= 0.4;
    if (t.side === 'party') chance *= 1 - clamp(this.state.stat(t.m, 'luck') / 250, 0, 0.3);
    if (t.st[status] || Math.random() >= chance) return false;
    t.st[status] = STATUS[status].turns;
    return true;
  }

  async changeStage(t, stat, amount, cap = 3) {
    if (t.fear != null) return this.say(`${nameOf(t, true)} didn't even notice.`, { append: true });
    const before = t.buffs[stat] || 0;
    let nv = clamp(before + amount, -3, 3);
    if (amount > 0 && nv > cap) nv = Math.max(before, cap);
    if (amount < 0 && nv < -cap) nv = Math.min(before, -cap);
    t.buffs[stat] = nv;
    const c = this.posOf(t);
    this.fx(amount > 0 ? 'buff' : 'debuff', c.x, c.y);
    if (t.buffs[stat] === before) return this.say(`${nameOf(t, true)}'s ${STAT_NAME[stat]} can't go any ${amount > 0 ? 'higher' : 'lower'}.`, { append: true, hold: 0.3 });
    return this.say(`${nameOf(t, true)}'s ${STAT_NAME[stat]} went ${amount > 0 ? 'up' : 'down'}${Math.abs(amount) > 1 ? ' a lot' : ''}!`, { append: true, hold: 0.3 });
  }

  targetsFor(f, kind, target) {
    if (target === 'allEnemies') return this.liveEnemies();
    if (target === 'allAllies') return this.liveParty();
    if (target === 'self') return [f];
    if (target && target.side === 'enemy') { const t = this.retarget(target); return t ? [t] : []; }
    if (target && target.side === 'party') {
      if (kind === 'revive') return target.out ? [target] : [];
      return target.out ? [] : [target];
    }
    return [];
  }

  async doSkill(f, sk, target) {
    if (!sk) return;
    if (f.st?.sealed) { await this.say(`${f.name} tried ${sk.name}, but it's Closed For Review. A form was attached.`); return; }
    if (f.m.pp < sk.pp) { await this.say(`${f.name} tried ${sk.name}, but didn't have enough PP!`); return; }
    f.m.pp -= sk.pp;
    if (sk.pp) sfx.psi?.();
    let tt = target;
    if (sk.target === 'enemy') tt = this.retarget(target);
    if (sk.target === 'enemy' && sk.kind === 'damage' && this.resting(tt)) {
      f.m.pp += sk.pp;
      await this.say(`${f.name} let ${nameOf(tt)} catch its breath.`, { hold: 0.3 });
      return;
    }
    // weird: single-target offense may land on a friend
    if (f.st.weird && sk.target === 'enemy' && sk.kind === 'damage' && Math.random() < 0.35) {
      const ally = pick(this.liveParty());
      await this.say(`${f.name} is feeling weird...`);
      await this.say(fill(sk.text, { user: f, target: ally }));
      return this.dealToParty(f, ally, Math.round(this.calcDamage(f, ally, sk.power * 0.5)));
    }
    await this.say(fill(sk.text, { user: f, target: tt }), { hold: 0.25 });
    f.raise = 8;
    {
      const tgts = sk.target === 'allEnemies' || sk.target === 'randomEnemies' ? this.liveEnemies() : sk.target === 'allAllies' ? this.liveParty() : sk.target === 'self' ? [f] : [tt].filter(x => x && x.side);
      let any = false;
      for (const x of tgts) { const c = this.posOf(x); any = this.bigFx(sk.anim || sk.kind, c.x, c.y, { kind: sk.kind, src: sk, from: this.cardCenter(f), side: x.side, ...this.boxOf(x) }) || any; }
      if (any) await this.wait(0.35);
    }
    const ts = sk.target === 'randomEnemies' ? null : this.targetsFor(f, sk.kind, tt);
    switch (sk.kind) {
      case 'damage': {
        if (sk.target === 'randomEnemies') {
          const n = rint(sk.hits[0], sk.hits[1]);
          for (let i = 0; i < n; i++) {
            const t = pick(this.liveEnemies());
            if (!t) break;
            await this.dealToEnemy(t, this.calcDamage(f, t, sk.power), { anim: 'multi', quiet: true });
            await this.wait(0.12);
          }
          await this.say(`${n} hits!`, { append: true, hold: 0.3 });
          break;
        }
        for (const t of ts) { await this.dealToEnemy(t, this.calcDamage(f, t, sk.power), { anim: sk.anim === 'star' ? 'star' : sk.anim === 'acorn' ? 'acorn' : 'hit' }); }
        break;
      }
      case 'heal': {
        for (const t of ts) {
          const amt = sk.pct ? t.m.maxhp * sk.power : sk.power;
          const got = this.healParty(t, amt * rand(0.95, 1.05));
          sfx.heal?.();
          await this.say(got > 0 ? `${t.name} recovered ${got} HP!` : `${t.name}'s HP is already full.`, { append: true, hold: 0.3 });
        }
        break;
      }
      case 'status': {
        for (const t of ts) {
          const c = this.posOf(t); this.fx('status', c.x, c.y);
          if (this.applyStatus(t, sk.status, sk.chance ?? 0.7)) { sfx.status?.(); await this.say(fill(STATUS[sk.status].on, { target: t }), { append: true }); }
          else await this.say(t.fear != null ? 'It didn\'t even notice.' : 'It didn\'t work!', { append: true });
        }
        break;
      }
      case 'buff': case 'debuff': {
        const amt = sk.kind === 'buff' ? sk.amount || 1 : -(sk.amount || 1);
        if (sk.target === 'allAllies') {
          for (const t of ts) { t.buffs[sk.stat] = clamp((t.buffs[sk.stat] || 0) + amt, -3, 3); const c = this.posOf(t); this.fx('buff', c.x, c.y); }
          sfx.status?.();
          await this.say(`Everyone's ${STAT_NAME[sk.stat]} went up!`, { append: true, hold: 0.3 });
        } else for (const t of ts) await this.changeStage(t, sk.stat, amt);
        if (sk.status) for (const t of ts) if (this.applyStatus(t, sk.status, sk.chance ?? 0.5)) await this.say(fill(STATUS[sk.status].on, { target: t }), { append: true, hold: 0.3 });
        if (sk.id === 'monologue') { f.taunt = 2; await this.say('Everyone is looking at Spike now. He loves this.', { append: true, hold: 0.3 }); }
        break;
      }
      case 'guard': {
        await this.changeStage(f, sk.stat || 'def', sk.amount || 2);
        const t = ts[0];
        if (t && t !== f) { t.guardBy = f; t.guardT = 2; await this.say(`${f.name} will take hits for ${t.name}.`, { append: true, hold: 0.3 }); }
        break;
      }
      case 'counter': {
        f.counter = 3;
        this.fx('buff', this.posOf(f).x, this.posOf(f).y);
        break;
      }
      case 'revive': {
        const t = ts[0];
        if (!t) { await this.say('...but nobody needed it.', { append: true }); break; }
        this.revive(t, sk.power || 0.5);
        await this.say(`${t.name} got back up!`, { append: true });
        break;
      }
      case 'cure': {
        let any = false;
        for (const t of ts) { if (Object.keys(t.st).length) any = true; t.st = {}; const c = this.posOf(t); this.fx('heal', c.x, c.y); }
        sfx.heal?.();
        await this.say(any ? 'Everyone feels like themselves again.' : 'Everyone was already fine, but it was nice.', { append: true });
        break;
      }
      case 'special': await this.special(f, sk, tt); break;
    }
  }

  revive(t, frac) {
    t.out = false; t.announced = false;
    t.m.hp = Math.max(1, Math.round(t.m.maxhp * frac));
    t.hpD = 0; t.st = {};
    const c = this.cardCenter(t); this.fx('heal', c.x, c.y);
    sfx.heal?.();
  }

  async special(f, sk, t) {
    if (sk.id === 'listen') return this.doListen(f, t);
    if (sk.id === 'chaostoss') {
      if (!t) return;
      const luck = this.state.stat(f.m, 'luck');
      const good = Math.random() < clamp(0.55 + luck / 200, 0.55, 0.85);
      const c = this.enemyCenter(t);
      this.fx('chaos', c.x, c.y);
      if (good) {
        const r = Math.random();
        if (r < 0.4) { await this.say('It was a doorknob! A solid one!', { append: true }); await this.dealToEnemy(t, this.calcDamage(f, t, 2.3), { anim: 'slam' }); }
        else if (r < 0.7) {
          await this.say('It was a bag of marbles! They went everywhere!', { append: true });
          for (const e of this.liveEnemies()) await this.dealToEnemy(e, this.calcDamage(f, e, 0.9), { anim: 'multi' });
        } else {
          await this.say('It was a whoopee cushion.', { append: true });
          if (this.applyStatus(t, 'weird', 0.9)) await this.say(fill(STATUS.weird.on, { target: t }), { append: true });
          else await this.say(`${nameOf(t, true)} refused to acknowledge it.`, { append: true });
        }
      } else {
        const r = Math.random();
        if (r < 0.3) {
          await this.say(`It was a sandwich. ${nameOf(t, true)} ate it. Thanks?`, { append: true });
          if (t.fear == null) t.hp = Math.min(t.maxhp, t.hp + Math.round(t.maxhp * 0.08));
        } else if (r < 0.55) {
          await this.say('It was a boomerang. It came back.', { append: true });
          await this.dealToParty(null, f, Math.max(1, Math.round(f.m.maxhp * 0.08)), { noGuard: true });
        } else if (r < 0.8) {
          const n = rint(2, 8);
          await this.say(`It was a coin! Pip immediately went and got it back. (+${n}¢)`, { append: true });
          this.state.coins += n; sfx.coin?.();
        } else await this.say('It was a single grape. Nobody knows what to do with this information.', { append: true });
      }
      return;
    }
    if (sk.id === 'cheekpouch') {
      const lv = f.m.lv, luck = this.state.stat(f.m, 'luck');
      let pool = ['cookie', 'pbj', 'bandaid', 'waterballoon', 'crumbs', 'juice', 'lettuce'];
      if (lv >= 8) pool = pool.concat(['hotdog', 'birdseed', 'stinkbomb', 'coffee', 'trailmix', 'mint']);
      if (lv >= 16) pool = pool.concat(['burrito', 'pizza', 'crackers', 'superballoon', 'energy', 'pep', 'popper']);
      if (Math.random() < 0.04 + luck / 600) pool = ['gourmet', 'sundae', 'momsoup', 'feast'];
      const id = pick(pool.filter(i => ITEMS[i]));
      const it = ITEMS[id];
      this.fx('sparkle', this.cardCenter(f).x, this.cardCenter(f).y);
      if (this.state.give(id, 1)) { sfx.item?.(); await this.say(`...and pulled out ${/^[aeiou]/i.test(it.name) ? 'an' : 'a'} ${it.name}! (It's a little damp.)`, { append: true }); }
      else {
        await this.say(`...and pulled out ${it.name}, but the bag was full. So Pip ate it.`, { append: true });
        const got = this.healParty(f, 20 + lv * 3);
        if (got) await this.say(`Pip recovered ${got} HP.`, { append: true });
      }
      return;
    }
    if (sk.id === 'jackpot') {
      const SYM = ['★', '♥', '♦', '♪', 'Ω'];
      const luck = this.state.stat(f.m, 'luck');
      let reels = [pick(SYM), pick(SYM), pick(SYM)];
      if (Math.random() < luck / 300) reels[2] = reels[1] = reels[0];
      else if (Math.random() < 0.25 + luck / 400) reels[1] = reels[0];
      const shown = [];
      for (let i = 0; i < 3; i++) { shown.push(reels[i]); sfx.cursor?.(); await this.say(`[ ${shown.join(' ')}${' ...'.repeat(3 - shown.length)} ]`, { hold: 0.25 }); }
      const same = reels[0] === reels[1] && reels[1] === reels[2];
      const pair = reels[0] === reels[1] || reels[1] === reels[2] || reels[0] === reels[2];
      if (same) {
        sfx.levelup?.();
        this.banner = { text: 'JACKPOT!!', t: 0, dur: 1, col: '#f2d24a' };
        this.bigFx('jackpot', screen.W / 2, screen.H / 2, { text: '' });
        this.shake(3, 0.4);
        for (const e of this.liveEnemies()) await this.dealToEnemy(e, this.calcDamage(f, e, sk.power), { anim: 'star' });
      } else if (pair) {
        if (Math.random() < 0.5) {
          await this.say('Two of a kind! Not bad!', { append: true });
          for (const e of this.liveEnemies()) await this.dealToEnemy(e, this.calcDamage(f, e, 1.6), { anim: 'chaos' });
        } else {
          await this.say('Two of a kind! Free snacks for everyone!', { append: true });
          for (const p of this.liveParty()) this.healParty(p, p.m.maxhp * 0.3);
          sfx.heal?.();
        }
      } else await this.say('Nothing. The house always wins. (There is no house.)', { append: true });
      return;
    }
  }

  async doListen(f, t) {
    t = (t && t.fear != null) ? t : this.liveEnemies().find(e => e.fear != null);
    if (!t) { await this.say('...there was only the sound of traffic.', { append: true }); return; }
    this.fx('listen', this.cardCenter(f).x, this.cardCenter(f).y);
    this.fx('listen', this.enemyCenter(t).x, this.enemyCenter(t).y);
    await this.wait(0.6);
    const lines = t.def.listenLines || ['ow.'];
    const line = lines[Math.min(this.listens, lines.length - 1)];
    this.listens++;
    t.fear = Math.max(0, (t.fear ?? 4) - 1);
    this.bg.setIntensity?.(0.25 + 0.75 * (t.fear / (t.def.fear || 4)));
    await this.say(`Under everything, very quietly, the ground said: "${line}"`, { waitA: true });
    if (t.fear <= 0 || this.listens >= 4) {
      this.frozen = true;
      await this.say(t.def.calmText || `${nameOf(t, true)} calmed down.`, { waitA: true });
      t.dying = 0.001; t.calm = true;
      this.fx('heart', this.enemyCenter(t).x, this.enemyCenter(t).y);
      this.bigFx('calm', this.enemyCenter(t).x, this.enemyCenter(t).y, { side: 'enemy', ...this.boxOf(t) });
      sfx.friend?.();
      await this.wait(1.2);
      t.gone = true; t.hp = 0;
    } else {
      await this.say(pick([`${nameOf(t, true)} wavered.`, `${nameOf(t, true)} got a little quieter.`, `${nameOf(t, true)} looked at Shelly for a long time.`]), { append: true });
    }
  }

  async doItem(f, it, target) {
    if (!it) return;
    if (!this.state.has(it.id)) { await this.say(`${f.name} reached for the ${it.name}, but there wasn't any left!`); return; }
    this.state.take(it.id, 1);
    if (it.kind === 'snack') return this.offerSnack(f, it, target);
    if (it.kind === 'food') {
      const ts = it.target === 'allAllies' ? this.liveParty() : [target];
      const verb = it.target === 'allAllies' ? `${f.name} spread out the ${it.name}!` : target === f ? `${f.name} ate the ${it.name}.` : `${f.name} gave ${target.name} the ${it.name}.`;
      await this.say(verb, { hold: 0.2 });
      for (const t of ts) { const c = this.cardCenter(t); this.bigFx(it.id, c.x, c.y, { kind: 'food', src: it, side: 'party', ...this.boxOf(t) }); }
      for (const t of ts) {
        if (it.revive) {
          if (!t.out) { await this.say('...but they were already up!', { append: true }); this.state.give(it.id, 1); continue; }
          this.revive(t, it.revive);
          await this.say(`${t.name} got back up!`, { append: true });
          continue;
        }
        if (t.out) { await this.say(`...but ${t.name} was too tuckered out to eat.`, { append: true }); this.state.give(it.id, 1); continue; }
        let healed = false;
        if (it.heal) {
          let amt = it.heal === 'full' ? t.m.maxhp : it.heal;
          const mult = it.loves?.[t.id];
          if (mult) { amt *= mult; await this.say(`${t.name} LOVES ${it.name.toLowerCase()}!`, { append: true, hold: 0.2 }); }
          const got = this.healParty(t, amt);
          await this.say(got > 0 ? `${t.name} recovered ${got} HP!` : `${t.name}'s HP is already full.`, { append: true, hold: 0.3 });
          healed = true;
        }
        if (it.pp) {
          const before = t.m.pp; t.m.pp = Math.max(before, Math.min(t.m.maxpp, t.m.pp + it.pp));
          sfx.pp?.();
          await this.say(t.m.pp > before ? `${t.name} recovered ${t.m.pp - before} PP!` : `${t.name}'s PP is already full.`, { append: true, hold: 0.3 });
          healed = true;
        }
        if (it.cure) {
          const list = it.cure === true ? Object.keys(t.st) : it.cure;
          const had = list.filter(k => t.st[k]);
          for (const k of had) delete t.st[k];
          if (had.length) await this.say(`${t.name} feels much better.`, { append: true, hold: 0.3 });
          else if (!healed) await this.say('Nothing happened, but it was a nice gesture.', { append: true });
        }
        if (it.stat && it.amount) await this.changeStage(t, it.stat, it.amount);
        if (it.causes && STATUS[it.causes] && !t.out) { t.st[it.causes] = STATUS[it.causes].turns; await this.say(fill(STATUS[it.causes].on, { target: t }), { append: true, hold: 0.3 }); }
        sfx.heal?.();
      }
      return;
    }
    if (it.kind === 'battle') {
      await this.say(`${f.name} used the ${it.name}!`, { hold: 0.2 });
      const ts = it.target === 'allEnemies' ? this.liveEnemies() : [this.retarget(target)].filter(Boolean);
      let any = false;
      for (const x of ts) { const c = this.enemyCenter(x); any = this.bigFx(it.anim || it.id, c.x, c.y, { kind: 'item', src: it, from: this.cardCenter(f), side: 'enemy', ...this.boxOf(x) }) || any; }
      if (any) await this.wait(0.3);
      for (const t of ts) {
        if (t.fear != null) { await this.cantHitFeeling(t); continue; }
        if (it.dmg) await this.dealToEnemy(t, Math.round(it.dmg * rand(0.85, 1.15) * (1 + (f.m.lv - 1) * 0.03)), { anim: 'chaos' });
        if (it.status && !t.gone && t.hp > 0) {
          if (this.applyStatus(t, it.status, it.chance ?? 0.6)) await this.say(fill(STATUS[it.status].on, { target: t }), { append: true, hold: 0.3 });
        }
        if (it.stat && it.amount) await this.changeStage(t, it.stat, -it.amount);
      }
      if (!ts.length) await this.say('...but there was nobody to use it on.', { append: true });
    }
  }

  async offerSnack(f, it, target) {
    const t = this.retarget(target, 'enemy', true);
    if (!t) return;
    await this.say(`${f.name} offered ${nameOf(t)} some ${it.name}.`, { hold: 0.3 });
    { const c = this.enemyCenter(t); if (this.bigFx(it.id, c.x, c.y, { kind: 'snack', src: it, from: this.cardCenter(f), side: 'enemy', ...this.boxOf(t) })) await this.wait(0.3); }
    const d = t.def;
    if (!d.pal || d.boss || t.fear != null) {
      await this.say(pick([
        `${nameOf(t, true)} ate it. It seemed to appreciate it, but not enough to change its whole life.`,
        `${nameOf(t, true)} looked at the snack, then at ${f.name}, and declined professionally.`,
      ]), { append: true });
      return;
    }
    const missing = 1 - t.hp / t.maxhp;
    // worn-down critters are more willing (a fully worn-out one takes a plain snack at its listed befriend rate);
    // better snacks multiply it; each failed snack adds +12%; and the very first friend of the game is a sure
    // thing once it's worn down (teaches the loop). Typical pal: 1-3 snacks; rare ones (0.2) more, or a better snack.
    let ch = clamp((d.befriend ?? 0.3) * (it.snackPower || 1) * (0.25 + 0.75 * missing) + this.state.stat(f.m, 'luck') / 500
      + 0.12 * (t.snackTries || 0), 0.03, 0.95);
    if (!Object.keys(this.state.pals || {}).length && missing >= 0.4) ch = 1;
    await this.wait(0.3);
    if (Math.random() < ch) {
      t.befriended = true; t.friend = 0.001;
      this.frozen = this.wonNow() || this.frozen;
      const c = this.enemyCenter(t);
      this.fx('heart', c.x, c.y);
      this.bigFx('befriendHeart', c.x, c.y, { side: 'enemy', ...this.boxOf(t) });
      sfx.friend?.();
      const pal = PALS[d.pal];
      const isNew = !this.state.pals[d.pal];
      this.state.pals[d.pal] = true;
      if (!this.state.pal) this.state.pal = d.pal;
      await this.say(`${nameOf(t, true)} happily munched the ${it.name}!`, { append: true, hold: 0.3 });
      await this.say(`${nameOf(t, true)} wants to be friends!`, { waitA: true });
      if (isNew && pal) {
        this.pool.friends.push(d.pal);
        await this.say(`${pal.name} was added to the Friend Book!${this.state.pal === d.pal ? ` ${pal.name} is now your Pal.` : ''}`, { waitA: true });
      } else await this.say(`(You're already friends with a ${pal?.name || d.name}. It wandered home happy.)`);
    } else {
      sfx.miss?.();
      t.snackTries = (t.snackTries || 0) + 1;
      await this.say(missing < 0.4
        ? `${nameOf(t, true)} took the snack and is still too worked up to be friends. (Tire it out first.)`
        : `${nameOf(t, true)} sniffed it... and isn't sure yet.`, { append: true });
    }
  }

  async doPal(f) {
    const id = this.state.pal, pal = PALS[id];
    if (!pal || this.palCD > 0) { await this.say(`${f.name} called for a Pal, but nobody came.`); return; }
    const as = pal.assist;
    this.palCD = 3;
    const pf = { side: 'pal', name: pal.name };
    let spr = null;
    try {
      if (pal.critter && CRIT?.critterSprite) {
        const cs = CRIT.critterSprite(pal.art || id), src = cs.frames[0];
        const c = makeCanvas(src.width * 2, src.height * 2), cx = c.getContext('2d');
        cx.imageSmoothingEnabled = false; cx.drawImage(src, 0, 0, c.width, c.height);
        spr = { canvas: c, w: c.width, h: c.height };
      } else spr = ART?.battleSprite ? ART.battleSprite(pal.art || id) : null;
    } catch { spr = null; }
    this.palShow = { spr, t: 0, name: pal.name };
    await this.say(`${f.name} called ${pal.name}!`, { hold: 0.35 });
    await this.wait(0.35);
    const lvScale = 1 + (this.avgPartyLv() - 1) * 0.16;
    const side = as.target;
    let ts;
    if (side === 'enemy') ts = [this.retarget(null)].filter(Boolean);
    else if (side === 'allEnemies') ts = this.liveEnemies();
    else if (side === 'ally') ts = [this.liveParty().sort((a, b) => a.m.hp / a.m.maxhp - b.m.hp / b.m.maxhp)[0]].filter(Boolean);
    else ts = this.liveParty();
    const named = ts.length === 1 ? ts[0] : (side === 'allEnemies' ? 'the enemies' : 'everyone');
    await this.say(fill(as.text, { pal: pf, target: named }), { hold: 0.25 });
    for (const t of ts) {
      switch (as.kind) {
        case 'damage': await this.dealToEnemy(t, Math.round(as.power * lvScale * rand(0.85, 1.15)), { anim: 'hit' }); break;
        case 'heal': { const got = this.healParty(t, as.power * lvScale); sfx.heal?.(); await this.say(got > 0 ? `${t.name} recovered ${got} HP!` : `${t.name}'s HP is already full.`, { append: true, hold: 0.25 }); break; }
        case 'pp': { const b = t.m.pp; t.m.pp = Math.min(t.m.maxpp, t.m.pp + Math.round(as.power * (1 + (this.avgPartyLv() - 1) * 0.1))); sfx.pp?.(); await this.say(`${t.name} recovered ${t.m.pp - b} PP!`, { append: true, hold: 0.25 }); break; }
        case 'status':
          if (this.applyStatus(t, as.status, as.chance ?? 0.6)) await this.say(fill(STATUS[as.status].on, { target: t }), { append: true, hold: 0.3 });
          else await this.say(`${nameOf(t, true)} wasn't affected.`, { append: true, hold: 0.25 });
          break;
        case 'debuff': await this.changeStage(t, as.stat, -(as.amount || 1)); break;
        case 'buff': t.buffs[as.stat] = clamp((t.buffs[as.stat] || 0) + (as.amount || 1), -3, 3); this.fx('buff', this.posOf(t).x, this.posOf(t).y); break;
      }
    }
    if (as.kind === 'buff') await this.say(`Everyone's ${STAT_NAME[as.stat]} went up!`, { append: true, hold: 0.3 });
    if (this.palShow) this.palShow.leaving = true;
  }

  // ------------------------------------------------------------------ enemy actions
  async enemyAct(e) {
    if (await this.statusBlocks(e)) return;
    const d = e.def;
    // `charged` moves only happen as the follow-up to a 'charge' (telegraph) move
    let moves = (d.moves || []).filter(m => !m.charged && (!m.pp || e.pp >= m.pp));
    // summons: at most 2 per caller, and never past 3 on the field
    // (an encounter may also cap total summons for the whole battle with maxCalls)
    if (moves.some(m => m.kind === 'call') && ((e.calls || 0) >= 2 || this.liveEnemies().length >= 3 ||
      (this.spec.maxCalls != null && (this.totalCalls || 0) >= this.spec.maxCalls))) moves = moves.filter(m => m.kind !== 'call');
    // heals: at most 2 per enemy per battle, and only when someone on its side is actually hurt
    moves = moves.filter(m => m.kind !== 'heal' || ((e.heals || 0) < 2 &&
      (m.target === 'allies' ? this.liveEnemies().some(x => x.hp < x.maxhp * 0.7) : e.hp < e.maxhp * 0.7)));
    // capped buffs/debuffs (mv.max): stop picking them once everyone they'd affect is already there
    moves = moves.filter(m => m.kind !== 'buff' || m.max == null ||
      (m.target === 'allies' ? this.liveEnemies() : [e]).some(x => (x.buffs[m.stat || 'off'] || 0) < m.max));
    moves = moves.filter(m => m.kind !== 'debuff' || m.max == null ||
      this.liveParty().some(p => (p.buffs[m.stat || 'def'] || 0) > -m.max));
    // a veto (dispel) only when someone in the party actually has a buff to cancel
    moves = moves.filter(m => m.kind !== 'dispel' || this.liveParty().some(p => Object.values(p.buffs).some(v => v > 0)));
    // don't call for backup while that backup is still standing
    moves = moves.filter(m => m.kind !== 'call' || !this.liveEnemies().some(x => x !== e && x.id === m.call));
    // desperation moves (mv.lowHp = fraction): only once this enemy is at or below that share of its HP
    moves = moves.filter(m => m.lowHp == null || e.hp <= e.maxhp * m.lowHp);
    if (!moves.length) moves = [{ w: 1, name: 'Attack', text: '{user} lunged at {target}!', kind: 'damage', power: 1, target: 'one' }];
    let tot = moves.reduce((a, m) => a + (m.w || 1), 0), r = Math.random() * tot, mv = moves[0];
    for (const m of moves) { r -= (m.w || 1); if (r <= 0) { mv = m; break; } }
    // a telegraphed move from last turn goes off now, no matter what
    if (e.charge) { const cm = (d.moves || []).find(m => m.name === e.charge); e.charge = null; if (cm) mv = cm; }
    if (mv.pp) e.pp -= mv.pp;
    const live = this.liveParty();
    if (!live.length) return;
    // single target: taunt pulls aggro
    const taunter = live.find(p => p.taunt > 0);
    let t = taunter && Math.random() < 0.65 ? taunter : pick(live);
    e.shake = 0; e.lunge = 0.25;
    const tg = mv.target || 'one';
    // weird enemies may turn on their own side
    if (e.st.weird && mv.kind === 'damage' && Math.random() < 0.4) {
      const other = pick(this.liveEnemies());
      await this.say(`${nameOf(e, true)} is feeling weird...`);
      await this.say(fill(mv.text, { user: e, target: other === e ? 'itself' : other }), { append: true });
      await this.dealToEnemy(other, this.calcDamage(e, other, (mv.power || 1) * 0.6));
      return;
    }
    await this.say(fill(mv.text, { user: e, target: tg === 'all' ? 'everyone' : t }), { hold: 0.25 });
    if (['damage', 'status', 'debuff', 'ppdrain'].includes(mv.kind)) {
      for (const p of (tg === 'all' ? live : [t])) { const c = this.cardCenter(p); this.bigFx(mv.anim || 'enemy_' + mv.kind, c.x, c.y, { kind: mv.kind, src: mv, from: this.enemyCenter(e), side: 'party', ...this.boxOf(p) }); }
    }
    await this.wait(0.1);
    switch (mv.kind) {
      case 'damage': {
        const ts = tg === 'all' ? live : [t];
        for (const p of ts) {
          const hits = mv.hits || 1;
          for (let h = 0; h < hits; h++) {
            if (p.out) break;
            if (Math.random() < this.missChance(e, p)) { sfx.miss?.(); await this.say(`${p.name} dodged!`, { append: true, hold: 0.25 }); continue; }
            const smash = tg !== 'all' && hits === 1 && Math.random() < this.smashChance(e);
            if (smash) await this.doSmash(p);
            await this.dealToParty(e, p, this.calcDamage(e, p, (mv.power || 1) * (tg === 'all' ? 0.75 : 1), { smash }), { smash });
            if (mv.status && !p.out && this.applyStatus(p, mv.status, mv.chance ?? 0.3)) { sfx.status?.(); await this.say(fill(STATUS[mv.status].on, { target: p }), { append: true, hold: 0.3 }); }
          }
        }
        break;
      }
      case 'status': {
        const ts = tg === 'all' ? live : [t];
        let any = false;
        for (const p of ts) {
          this.fx('status', this.posOf(p).x, this.posOf(p).y);
          if (this.applyStatus(p, mv.status, mv.chance ?? 0.6)) { any = true; sfx.status?.(); await this.say(fill(STATUS[mv.status].on, { target: p }), { append: true, hold: 0.3 }); }
        }
        if (!any) await this.say(ts.length > 1 ? 'Nobody was affected.' : `${t.name} wasn't affected.`, { append: true, hold: 0.3 });
        break;
      }
      case 'heal': {
        e.heals = (e.heals || 0) + 1;
        const ts = tg === 'allies' ? this.liveEnemies() : [e];
        for (const x of ts) {
          if (x.fear != null) continue;
          const amt = Math.round(x.maxhp * (mv.power || 0.2));
          x.hp = Math.min(x.maxhp, x.hp + amt);
          const c = this.enemyCenter(x); this.fx('heal', c.x, c.y); this.pop(c.x, x.y, '+' + amt, '#9bdc6e');
        }
        sfx.heal?.();
        await this.say(ts.length > 1 ? 'Everyone on their side recovered a bit!' : `${nameOf(e, true)} recovered ${Math.round(e.maxhp * (mv.power || 0.2))} HP!`, { append: true, hold: 0.3 });
        break;
      }
      case 'buff': {
        const ts = tg === 'allies' ? this.liveEnemies() : [e];
        for (const x of ts) await this.changeStage(x, mv.stat || 'off', mv.amount || 1, mv.max);
        break;
      }
      case 'debuff': {
        const ts = tg === 'all' ? live : [t];
        if (ts.length > 1) {
          for (const p of ts) {
            const cur = p.buffs[mv.stat] || 0;
            p.buffs[mv.stat] = Math.min(cur, clamp(cur - (mv.amount || 1), -(mv.max ?? 3), 3));
            this.fx('debuff', this.posOf(p).x, this.posOf(p).y);
          }
          sfx.status?.();
          await this.say(`Everyone's ${STAT_NAME[mv.stat] || 'stats'} went down!`, { append: true, hold: 0.3 });
        } else await this.changeStage(t, mv.stat || 'def', -(mv.amount || 1), mv.max);
        break;
      }
      case 'ppdrain': {
        const n = Math.min(t.m.pp, mv.power || 4);
        t.m.pp -= n;
        await this.say(n ? `${t.name} lost ${n} PP!` : `${t.name} didn't have any PP to lose.`, { append: true, hold: 0.3 });
        break;
      }
      case 'call': {
        if (ENEMIES[mv.call] && this.liveEnemies().length < 4) {
          e.calls = (e.calls || 0) + 1;
          this.totalCalls = (this.totalCalls || 0) + 1;
          const ne = this.addEnemy(mv.call, true);
          if (this.state.friendsSeen) this.state.friendsSeen[ne.id] = true;
          this.layoutEnemies(false);
          ne.x = ne.tx; ne.y = ne.ty;
          await this.say(`${nameOf(ne, true)} showed up!`, { append: true, hold: 0.3 });
        } else await this.say('...but nobody came.', { append: true, hold: 0.3 });
        break;
      }
      case 'charge': { // telegraph: the named move fires on this enemy's next turn
        e.charge = mv.then; e.shake = 0.6;
        const c = this.enemyCenter(e); this.fx('buff', c.x, c.y);
        await this.wait(0.3);
        break;
      }
      case 'dispel': { // cancels every positive stat stage on the party (Mayor Johnson's Veto)
        let any = false;
        for (const p of live) for (const k of Object.keys(p.buffs)) if (p.buffs[k] > 0) { p.buffs[k] = 0; any = true; this.fx('debuff', this.posOf(p).x, this.posOf(p).y); }
        sfx.status?.();
        await this.say(any ? 'Every buff on your side was vetoed!' : 'There was nothing to veto. It vetoed that too.', { append: true, hold: 0.3 });
        break;
      }
      case 'nothing': default: await this.wait(0.2); break;
    }
    // any move may promise a follow-up next turn (e.g. Campaign Promise -> Broken Promise)
    if (mv.then && mv.kind !== 'charge' && !e.charge) e.charge = mv.then;
  }

  async endOfRound() {
    // stung ticks
    for (const f of [...this.liveParty(), ...this.liveEnemies()]) {
      if (f.st.stung) {
        const max = f.side === 'party' ? f.m.maxhp : f.maxhp;
        let dmg = Math.max(2, Math.round(max * (f.side === 'enemy' && f.def.boss ? 0.025 : 0.06)));
        if (f.fear != null) continue;
        await this.say(`${nameOf(f, true)} is stung! Ow, ow.`, { hold: 0.2 });
        if (f.side === 'party') await this.dealToParty(null, f, dmg, { noGuard: true });
        else await this.dealToEnemy(f, dmg, { anim: 'multi' });
      }
    }
    // durations
    for (const f of [...this.party, ...this.enemies]) {
      f.defending = false;
      if (f.guardT > 0 && --f.guardT <= 0) f.guardBy = null;
      if (f.counter > 0) f.counter--;
      if (f.taunt > 0) f.taunt--;
      if (f.side === 'party' && f.out) continue;
      if (f.side === 'enemy' && (f.gone || f.hp <= 0)) continue;
      for (const k of Object.keys(f.st)) {
        if (STATUS[k].persist) continue;
        f.st[k]--;
        if (f.st[k] <= 0) { delete f.st[k]; await this.say(fill(STATUS[k].off, { target: f }), { hold: 0.25 }); }
      }
    }
    if (this.palCD > 0) this.palCD--;
  }

  // ------------------------------------------------------------------ ending
  finalizeHP() {
    for (const f of this.party) {
      if (f.out) { f.m.hp = 0; continue; }
      // freeze: damage in progress stops where the odometer is; healing completes
      if (f.hpD < f.m.hp) continue;
      f.m.hp = Math.max(1, Math.round(f.hpD));
    }
  }

  async end(result) {
    this.frozen = true;
    this.windows = []; this.ui = null; this.box.visible = true;
    if (result === 'win') {
      this.finalizeHP();
      const fear = this.enemies.find(e => e.fear != null);
      if (fear) {
        await this.say('The park felt heard.', { waitA: true });
      } else if (!this.spec.noRewards) {
        await this.rewards();
      } else {
        await this.say('YOU WON!', { hold: 0.8 });
      }
    } else if (result === 'lose') {
      stopMusic(0.5);
      if (MUSIC.gameover) playMusic(MUSIC.gameover, true);
      await this.say('The party got all tuckered out...', { waitA: true });
      for (const f of this.party) f.m.hp = 0;
    } else if (result === 'run') {
      this.finalizeHP();
    }
    // write back persistent statuses, clear battle-only ones
    for (const f of this.party) {
      const keep = {};
      if (!f.out) for (const k of Object.keys(f.st)) if (STATUS[k]?.persist) keep[k] = true;
      f.m.status = keep;
    }
    await this.fadeOut(0.4);
    this.finish(result);
  }

  async rewards() {
    sfx.win?.();
    if (MUSIC.victory) playMusic(MUSIC.victory, true);
    this.banner = { text: 'YOU WON!', t: 0, dur: 1.6, col: '#fffdf4', big: true };
    await this.say('YOU WON!', { hold: 0.9 });
    // EXP: the pot is split by PARTY SIZE (not survivors), so a lone survivor gets no windfall.
    // Everyone shares: conscious members get a full share, tuckered-out members half, and anyone
    // behind the party's top level gets a catch-up bonus (+20% per level behind, up to double).
    const all = this.party;
    const share = all.length ? this.pool.exp / all.length : 0;
    const topLv = Math.max(...all.map(f => f.m.lv));
    const gains = all.map(f => {
      let n = share * (f.out ? 0.5 : 1) * Math.min(2, 1 + 0.2 * Math.max(0, topLv - f.m.lv));
      return { f, n: this.pool.exp > 0 ? Math.max(1, Math.round(n)) : 0 };
    });
    if (this.pool.exp > 0 && all.length) {
      const same = gains.every(x => x.n === gains[0].n);
      const msg = all.length === 1 ? `${all[0].name} got ${gains[0].n} EXP!`
        : same ? `Everyone got ${gains[0].n} EXP!`
        : 'EXP:  ' + gains.map(x => `${x.f.name} +${x.n}`).join('   ');
      await this.say(msg, { waitA: true });
      for (const { f, n } of gains) {
        const evs = this.state.gainExp(f.id, n);
        if (f.out) f.m.hp = 0; // levelling up doesn't revive anyone
        for (const ev of evs) {
          if (MUSIC.levelup) playMusic(MUSIC.levelup, true); else sfx.levelup?.();
          if (!f.out) f.hpD = Math.min(f.hpD + ev.gains.hp, f.m.hp);
          { const c = this.cardCenter(f); if (!this.bigFx('levelUp', c.x, c.y, { side: 'party', ...this.boxOf(f) })) this.fx('buff', c.x, c.y); }
          f.raise = 10;
          await this.say(`${f.name}'s level went up to ${ev.lv}!`, { waitA: true });
          const g = ev.gains;
          const parts = [['HP', g.hp], ['PP', g.pp], ['OFF', g.off], ['DEF', g.def], ['SPD', g.spd], ['GUTS', g.guts], ['LUCK', g.luck]]
            .filter(([, v]) => v > 0).map(([k, v]) => `${k} +${v}`);
          if (parts.length) await this.say(parts.join('   '), { append: true, waitA: true });
          for (const s of ev.learned) { sfx.pp?.(); await this.say(`${f.name} learned ${SKILLS[s]?.name || s}!`, { waitA: true }); }
        }
      }
    }
    if (this.pool.coins > 0) {
      this.state.coins += this.pool.coins;
      sfx.coin?.();
      await this.say(`Found ${this.pool.coins}¢ lying around.`, { hold: 0.7 });
    }
    for (const d of this.pool.drops) {
      const it = ITEMS[d.item];
      if (!it) continue;
      if (this.state.give(d.item, 1)) { sfx.item?.(); await this.say(`${nameOf(d.from, true)} dropped something! Got the ${it.name}.`, { waitA: true }); }
      else await this.say(`${nameOf(d.from, true)} dropped the ${it.name}... but the bag is full.`, { waitA: true });
    }
    await this.friendMilestones();
  }

  // Friend Book prizes marked `auto` in data/pals.js (the full-book prize). Checked after every won
  // battle, so one that couldn't be handed over (full bag, or a friend added by a script) is simply
  // claimed after the next win. Prof. Glimm hands out the other tiers herself.
  async friendMilestones() {
    const st = this.state, ids = Object.keys(PALS);
    const have = ids.filter(id => st.pals?.[id]).length;
    for (const ms of PAL_MILESTONES || []) {
      if (!ms.auto || have < ms.count || st.flag(ms.flag)) continue;
      if (ms.reward && !st.give(ms.reward, ms.qty || 1)) {
        await this.say('(The Friend Book has a present for you, but the bag is full. Make some room and win another fight!)', { waitA: true });
        continue;
      }
      st.set(ms.flag);
      if (ms.title) st.set('friends.title', ms.title);
      sfx.friend?.();
      await this.say(`FRIEND BOOK: ${ms.text || `${ms.count} friends!`}`, { waitA: true });
      if (ms.reward) {
        const nm = ITEMS[ms.reward]?.name || ms.reward, q = ms.qty || 1;
        sfx.item?.();
        await this.say(`Got ${q > 1 ? `${q} ${nm}${/s$/.test(nm) ? '' : 's'}` : `the ${nm}`}!${ms.title ? ` (New title: ${ms.title})` : ''}`, { waitA: true });
      }
    }
  }

  fadeOut(dur) {
    return new Promise(r => { this.fadeDir = { t: 0, dur, r }; });
  }
  finish(result) {
    if (this.over) return;
    this.over = true;
    this.onEnd?.(result);
  }

  // ------------------------------------------------------------------ update
  update(dt) {
    // headless balance runs only: window.__battleTurbo = N steps the battle N times per frame
    const turbo = typeof window !== 'undefined' && window.__battleTurbo | 0;
    if (turbo > 1 && !this._turbo) { this._turbo = true; try { for (let i = 0; i < turbo; i++) this.update(dt); } finally { this._turbo = false; } return; }
    this.t += dt;
    this.bg.update(dt);
    if (this.fade > 0 && !this.fadeDir) this.fade = Math.max(0, this.fade - dt / 0.35);
    if (this.fadeDir) {
      this.fadeDir.t += dt;
      this.fade = Math.min(1, this.fadeDir.t / this.fadeDir.dur);
      if (this.fadeDir.t >= this.fadeDir.dur) { const r = this.fadeDir.r; this.fadeDir = null; this.fade = 1; r(); }
    }
    // waits
    for (let i = this.waits.length - 1; i >= 0; i--) {
      const w = this.waits[i];
      w.t -= dt * (btn('a') ? 2 : 1);
      if (w.t <= 0) { this.waits.splice(i, 1); w.r(); }
    }
    // rolling odometers
    for (const f of this.party) {
      if (!this.frozen && !f.out) {
        const tgt = f.m.hp;
        if (f.hpD > tgt) {
          const rate = Math.max(10, f.m.maxhp * 0.2);
          f.hpD = Math.max(tgt, f.hpD - rate * dt);
        } else if (f.hpD < tgt) {
          f.hpD = Math.min(tgt, f.hpD + Math.max(30, f.m.maxhp * 0.6) * dt);
        }
        if (f.hpD <= 0 && f.m.hp <= 0) {
          f.hpD = 0; f.out = true; f.st = {}; f.buffs = { off: 0, def: 0, spd: 0 };
          sfx.defeat?.();
          if (this.ui && this.allOut()) this.abortUI();
        }
      }
      if (f.ppD !== f.m.pp) {
        const d = f.m.pp - f.ppD;
        f.ppD += Math.sign(d) * Math.min(Math.abs(d), 25 * dt);
      }
      // card motion
      const want = f.raiseT ? 6 : 0;
      f.raise += (Math.max(want, f.raise > want ? want : want) - f.raise) * Math.min(1, dt * 14);
      if (f.shake > 0) f.shake = Math.max(0, f.shake - dt);
    }
    // enemies
    for (const e of this.enemies) {
      if (e.flashT > 0) e.flashT -= dt;
      if (e.shake > 0) e.shake = Math.max(0, e.shake - dt);
      if (e.hitT > 0) { e.hitT += dt; if (e.hitT > 0.3) e.hitT = 0; }
      if (e.lunge > 0) e.lunge = Math.max(0, e.lunge - dt);
      if (e.appear > 0) { e.appear -= dt; e.alpha = clamp(1 - e.appear / 0.5, 0, 1); }
      if (e.dying > 0) e.dying += dt;
      if (e.friend > 0) {
        if (!e.gone && Math.floor(e.friend * 3) !== Math.floor((e.friend + dt) * 3)) {
          const c = this.enemyCenter(e);
          this.particles.push({ x: c.x + rand(-10, 10), y: e.y, vx: 0, vy: -30, g: 0, life: 1, max: 1, col: '#ec7aa8', ch: '♥' });
        }
        e.friend += dt;
      }
      if (e.leaveT > 0) e.leaveT += dt;
      e.x += (e.tx - e.x) * Math.min(1, dt * 6);
      e.y += ((e.ty ?? e.y) - e.y) * Math.min(1, dt * 6);
    }
    // particles
    for (let i = this.particles.length - 1; i >= 0; i--) {
      const p = this.particles[i];
      p.life -= dt;
      if (p.life <= 0) { this.particles.splice(i, 1); continue; }
      if (p.ring) { p.r += p.vr * dt; continue; }
      p.vy += (p.g || 0) * dt; p.x += p.vx * dt; p.y += p.vy * dt;
    }
    if (this.fxList) for (let i = this.fxList.length - 1; i >= 0; i--) { const f = this.fxList[i]; f.t += dt; if (f.t > f.dur) this.fxList.splice(i, 1); }
    for (let i = this.pops.length - 1; i >= 0; i--) { this.pops[i].t += dt; if (this.pops[i].t > 0.9) this.pops.splice(i, 1); }
    if (this.banner) { this.banner.t += dt; if (this.banner.t > this.banner.dur) this.banner = null; }
    if (this.shakeT > 0) { this.shakeT -= dt; if (this.shakeT <= 0) this.shakeAmt = 0; }
    if (this.palShow) { this.palShow.t += dt; if (this.palShow.leaving) { this.palShow.out = (this.palShow.out || 0) + dt; if (this.palShow.out > 0.4) this.palShow = null; } }

    // auto mode: B turns it off
    if (this.auto && pressed('b')) { this.auto = false; sfx.cancel?.(); }

    this.updateBox(dt);
    this.updateUI();
  }

  updateBox(dt) {
    const b = this.box;
    if (!b.resolve) return;
    const sp = TEXT_SPEED[this.state.settings?.textSpeed ?? 2] || 75;
    const fast = btn('a') || this.auto;
    let budget = dt * sp * (fast ? 3 : 1);
    let typing = false;
    for (const l of b.lines) {
      if (l.n >= l.s.length) continue;
      typing = true;
      const before = Math.floor(l.n);
      l.n = Math.min(l.s.length, l.n + budget);
      budget = 0;
      if (Math.floor(l.n) !== before && Math.floor(l.n) % 3 === 0) sfx.blip?.(1.1);
      break;
    }
    if (typing) {
      if (pressed('a')) for (const l of b.lines) l.n = l.s.length;
      return;
    }
    b.after += dt;
    const done = b.waitA ? (pressed('a') || (this.auto && b.after > 1.6)) : (b.after >= b.hold * (fast ? 0.35 : 1) || (pressed('a') && b.after > 0.05));
    if (done) {
      if (b.waitA && pressed('a')) sfx.cursor?.();
      const r = b.resolve; b.resolve = null; r();
    }
  }

  updateUI() {
    const u = this.ui;
    if (!u || u.done) return;
    if (u.kind === 'menu') {
      const r = u.menu.update();
      if (r !== null) { u.done = true; this.ui = null; u.resolve(r); }
      return;
    }
    if (u.kind === 'target') {
      const n = u.cands.length;
      if (repeat('left') || repeat('up')) { u.i = (u.i + n - 1) % n; sfx.cursor?.(); }
      if (repeat('right') || repeat('down')) { u.i = (u.i + 1) % n; sfx.cursor?.(); }
      if (pressed('a')) { sfx.confirm?.(); u.done = true; this.ui = null; u.resolve(u.cands[u.i]); return; }
      if (pressed('b')) { sfx.cancel?.(); u.done = true; this.ui = null; u.resolve(null); }
    }
  }

  // ------------------------------------------------------------------ draw
  draw(g) {
    const W = screen.W, H = screen.H;
    g.save();
    if (this.shakeT > 0) g.translate(Math.round(rand(-1, 1) * this.shakeAmt), Math.round(rand(-1, 1) * this.shakeAmt * 0.6));
    this.bg.draw(g, 0, 0, W, H);
    // slight dim so sprites read clearly against busy patterns
    g.fillStyle = 'rgba(14,12,28,0.14)'; g.fillRect(0, 0, W, H);
    this.drawEnemies(g);
    this.drawPal(g);
    this.drawParticles(g);
    this.drawCards(g);
    g.restore();
    this.drawTopUI(g);
    this.drawBanner(g);
    if (this.fade > 0) { g.globalAlpha = this.fade; g.fillStyle = '#000'; g.fillRect(0, 0, W, H); g.globalAlpha = 1; }
  }

  drawEnemies(g) {
    const u = this.ui;
    for (const e of this.enemies) {
      if (e.gone && !(e.dying > 0 && e.dying < 0.6) && !(e.calm && e.dying < 1.3)) continue;
      const sc = e.sc || 1;
      const bob = Math.sin(this.t * 2.2 + e.phase) * 2;
      const breath = Math.sin(this.t * 2.2 + e.phase + 1) * 0.02;
      let x = e.x, y = e.y + bob;
      // hit recoil (fx.js) with a white flash; plain shake if fx.js isn't there
      let hitFlash = false;
      if (e.hitT > 0 && FX?.recoil) { const r = FX.recoil(e.hitT / 0.3, e.hitAmt || 3); x += r.dx; y += r.dy; hitFlash = r.flash; }
      else if (e.shake > 0) x += Math.round(Math.sin(e.shake * 60) * 3);
      if (e.lunge > 0) y += Math.sin((0.25 - e.lunge) / 0.25 * Math.PI) * 6;
      let alpha = e.alpha;
      if (e.dying > 0 && !e.calm) alpha *= clamp(1 - e.dying / 0.55, 0, 1);
      if (e.calm) alpha *= clamp(1 - e.dying / 1.2, 0, 1);
      let hsx = 1, hsy = 1;
      if (e.friend > 0) {
        // happy hops (squash & stretch about the feet) until it leaves, then a gentle fade
        if (FX?.hop) { const hp = FX.hop((e.friend % 0.6) / 0.6, 10); hsx = hp.sx; hsy = hp.sy; y += hp.dy; }
        else y -= Math.abs(Math.sin(e.friend * 7)) * 6;
        if (e.leaveT > 0) alpha *= clamp(1 - e.leaveT / 0.65, 0, 1);
      }
      if (alpha <= 0) continue;
      const w = e.spr.w * sc, h = Math.round(e.spr.h * sc * (1 + breath));
      // soft shadow so floating enemies read against busy backgrounds
      g.globalAlpha = 0.25 * alpha; g.fillStyle = '#0e0c1c';
      g.beginPath(); g.ellipse(Math.round(x + w / 2), Math.round(e.y + e.spr.h * sc + 4), w * 0.35, 3, 0, 0, Math.PI * 2); g.fill();
      g.globalAlpha = alpha;
      const img = hitFlash || (!FX?.recoil && e.flashT > 0 && Math.floor(e.flashT * 30) % 2 === 0) ? e.white : e.spr.canvas;
      if (e.dying > 0 && !e.calm) {
        // poof: squash upward into sparkles
        const k = clamp(e.dying / 0.55, 0, 1);
        g.drawImage(img, Math.round(x - k * w * 0.1), Math.round(y + (e.spr.h * sc - h) - k * 6), Math.round(w * (1 + k * 0.2)), Math.round(h * (1 - k * 0.3)));
      } else if (hsx !== 1 || hsy !== 1) {
        const hw = Math.round(w * hsx), hh = Math.round(h * hsy);
        g.drawImage(img, Math.round(x + (w - hw) / 2), Math.round(y + e.spr.h * sc - hh), hw, hh);
      } else g.drawImage(img, Math.round(x), Math.round(y + (e.spr.h * sc - h)), w, h);
      g.globalAlpha = 1;
      // status tags
      const tags = Object.keys(e.st).filter(k => STATUS[k]);
      tags.forEach((k, i) => this.drawTag(g, Math.round(x + w - 8 - i * 9), Math.round(y - 2), k));
      if (!e.gone && !(e.dying > 0) && this.tuckered(e)) {
        // top-left corner: status tags use the top-right, the target arrow the top-center
        drawText(g, '♥', Math.round(x + 2), Math.round(y - 4 + Math.sin(this.t * 4 + e.phase) * 1.5), '#ec7aa8', { outline: '#0e0c1c' });
      }
      if (e.fear != null && !e.gone) {
        for (let i = 0; i < (e.def.fear || 4); i++) drawText(g, '♥', Math.round(x + w / 2 - 18 + i * 10), Math.round(y - 12), i < e.fear ? '#e8484e' : '#5c5a78', { outline: '#0e0c1c' });
      }
    }
    // target cursor
    if (u && u.kind === 'target' && u.side === 'enemy') {
      const e = u.cands[u.i];
      if (e) {
        const c = this.enemyCenter(e);
        const yy = Math.round(e.y - 12 + Math.sin(this.t * 8) * 2);
        drawText(g, '▼', Math.round(c.x - 2), yy, '#f2d24a', { outline: '#2b1d3a' });
        const nm = nameOf(e, true) + (this.newFriend(e) ? (this.tuckered(e) ? '  ♥ worn out!' : '  ♥') : '');
        const tw = textWidth(nm) + 16;
        const bx = Math.round((screen.W - tw) / 2);
        drawWindow(g, bx, 8, tw, 19);
        drawText(g, nm, bx + 8, 14, F().text);
      }
    }
  }

  drawPal(g) {
    const p = this.palShow;
    if (!p) return;
    const k = clamp(p.t / 0.3, 0, 1) * (p.out ? clamp(1 - p.out / 0.4, 0, 1) : 1);
    if (!p.spr) return;
    const x = 10, y = Math.round(screen.H - 62 - p.spr.h * k);
    g.globalAlpha = k;
    g.drawImage(p.spr.canvas, x, y + Math.round(Math.sin(this.t * 10) * 1.5));
    g.globalAlpha = 1;
    drawText(g, p.name, x, y - 10, '#fffdf4', { outline: '#2b1d3a' });
  }

  drawParticles(g) {
    if (this.fxList && FX?.drawFx) for (const f of this.fxList) {
      try { FX.drawFx(g, f.name, f.t, Math.round(f.x), Math.round(f.y), { ...f.opts, dur: f.dur, W: screen.W, H: screen.H }); } catch (e) { console.warn('fx', f.name, e); f.t = f.dur; }
    }
    for (const p of this.particles) {
      const a = clamp(p.life / p.max, 0, 1);
      g.globalAlpha = a;
      if (p.ring) {
        g.strokeStyle = p.col; g.lineWidth = 1;
        g.beginPath(); g.ellipse(Math.round(p.x), Math.round(p.y), p.r, p.r * 0.5, 0, 0, Math.PI * 2); g.stroke();
      } else if (p.ch) drawText(g, p.ch, Math.round(p.x), Math.round(p.y), p.col, { outline: '#2b1d3a' });
      else { g.fillStyle = p.col; g.fillRect(Math.round(p.x), Math.round(p.y), p.size, p.size); }
    }
    g.globalAlpha = 1;
    for (const p of this.pops) {
      const y = p.y - Math.min(10, p.t * 40) + (p.t > 0.25 ? 0 : 0);
      g.globalAlpha = clamp((0.9 - p.t) / 0.3, 0, 1);
      drawText(g, p.text, Math.round(p.x), Math.round(y), p.col, { outline: '#2b1d3a', align: 'center' });
    }
    g.globalAlpha = 1;
  }

  drawTag(g, x, y, k) {
    const s = STATUS[k];
    g.fillStyle = '#2b1d3a'; g.fillRect(x - 1, y - 1, 9, 10);
    g.fillStyle = s.color; g.fillRect(x, y, 7, 8);
    drawText(g, s.tag, x + 4 - Math.floor(textWidth(s.tag) / 2), y, '#fffdf4');
  }

  drawOdometer(g, x, y, value, digits, cw, ch, dim) {
    const v = Math.max(0, value);
    const frac = v - Math.floor(v);
    const iv = Math.floor(v);
    g.fillStyle = '#2b1d3a'; g.fillRect(x - 1, y - 1, digits * cw + 1, ch + 2);
    for (let p = 0; p < digits; p++) {
      const place = Math.pow(10, digits - 1 - p);
      const cx = x + p * cw;
      g.fillStyle = dim ? '#5c5a78' : '#fffdf4';
      g.fillRect(cx, y, cw - 1, ch);
      const d = Math.floor(iv / place) % 10;
      // a place rolls only when every lower digit is 9
      const lower = iv % place;
      const rolling = lower === place - 1 ? frac : 0;
      const leading = iv < place && place > 1 && !(rolling && iv + 1 >= place);
      g.save();
      g.beginPath(); g.rect(cx, y, cw - 1, ch); g.clip();
      const off = Math.round(rolling * ch);
      const col = dim ? '#2b1d3a' : '#2b1d3a';
      if (!leading) drawText(g, String(d), cx + Math.floor((cw - 1 - textWidth(String(d))) / 2), y + 1 - off, col);
      if (rolling > 0) drawText(g, String((d + 1) % 10), cx + Math.floor((cw - 1 - textWidth(String((d + 1) % 10))) / 2), y + 1 + ch - off, col);
      g.restore();
    }
  }

  drawCards(g) {
    const f0 = F();
    for (const f of this.party) {
      const r = this.cardRect(f);
      let x = r.x;
      if (f.shake > 0) x += Math.round(Math.sin(f.shake * 70) * 2);
      const mortal = !f.out && f.m.hp <= 0;
      const fill = f.out ? '#cfc8d8' : mortal && Math.floor(this.t * 6) % 2 ? '#ffd0d8' : null;
      drawWindow(g, x, r.y, r.w, r.h, fill ? { fill } : {});
      const active = this.ui && f.raiseT;
      drawText(g, f.name, x + 6, r.y + 5, active ? f0.hi : f0.text);
      // portrait
      const spr = f.spr.down;
      const frame = f.out ? spr.idle : (Math.floor(this.t * 1.7 + f.idx) % 9 === 0 ? spr.blink : spr.idle);
      const sw = spr.w || frame.width, sh = spr.h || frame.height;
      const px = x + 4, py = r.y + r.h - sh - 4;
      if (f.out) { g.globalAlpha = 0.45; }
      g.drawImage(frame, px, py);
      g.globalAlpha = 1;
      if (f.out) drawText(g, 'z', px + sw - 4, py - 2 + Math.round(Math.sin(this.t * 3) * 1), '#4a64c8');
      // odometers
      const cw = r.w >= 70 ? 8 : 7, ch = 9;
      const ox = x + r.w - 6 - cw * 3;
      const lx = Math.max(px + sw, ox - 13);
      drawText(g, 'HP', lx, r.y + 19, f0.dim);
      this.drawOdometer(g, ox, r.y + 18, f.hpD, 3, cw, ch, f.out);
      drawText(g, 'PP', lx, r.y + 32, f0.dim);
      this.drawOdometer(g, ox, r.y + 31, f.ppD, 3, cw, ch, f.out);
      // status tags
      const tags = Object.keys(f.st).filter(k => STATUS[k]);
      tags.slice(0, 3).forEach((k, i) => this.drawTag(g, x + r.w - 12 - i * 9, r.y + 4, k));
      if (f.defending) drawText(g, '♦', x + r.w - 10, r.y + 4, '#4a64c8');
      if (f.guardBy && f.guardT > 0) drawText(g, '♦', x + r.w - 10, r.y + 4, '#3c8a3a');
    }
  }

  drawTopUI(g) {
    const W = screen.W;
    // message box
    if (this.box.visible && this.box.lines.length && !this.windows.length) {
      const lines = this.box.lines;
      // show the last 3 lines that have started typing
      let lastStarted = 0;
      for (let i = 0; i < lines.length; i++) if (lines[i].n > 0 || i === 0) lastStarted = i;
      const from = Math.max(0, lastStarted - 2);
      const h = LINE_H * 3 + 14;
      drawWindow(g, 8, 6, W - 16, h);
      const f = F();
      for (let i = from; i <= lastStarted && i < lines.length; i++) {
        const l = lines[i];
        drawText(g, l.s.slice(0, Math.floor(l.n)), 19, 13 + (i - from) * LINE_H, f.text);
      }
      const b = this.box;
      if (b.resolve && b.waitA && lines.every(l => l.n >= l.s.length)) drawText(g, '▼', W - 22, 6 + h - 13 + (Math.floor(this.t * 4) % 2), f.hi);
    }
    for (let i = 0; i < this.windows.length; i++) {
      const w = this.windows[i];
      const active = i === this.windows.length - 1 || (this.ui && this.ui.menu === w);
      if (w instanceof Menu) w.draw(g, this.ui?.menu === w); else w.draw?.(g, active);
    }
    // ally target cursor
    const u = this.ui;
    if (u && u.kind === 'target' && u.side !== 'enemy') {
      const f = u.cands[u.i];
      if (f) {
        const r = this.cardRect(f);
        drawText(g, '▼', Math.round(r.x + r.w / 2 - 2), Math.round(r.y - 11 + Math.sin(this.t * 8) * 2), '#f2d24a', { outline: '#2b1d3a' });
      }
    }
    if (this.auto && !this.over) drawText(g, 'AUTO  (X to stop)', screen.uiX + screen.uiW - 8, screen.H - 64, '#fffdf4', { outline: '#2b1d3a', align: 'right' });
  }

  drawHelp(g, text, m) {
    if (!text) return;
    const X = screen.uiX, W = screen.uiW;   // between the touch buttons
    const { h } = m.size();
    const lines = wrapText(text, W - 16 - 18).slice(0, 2);
    // sits just above the party cards (clear of a raised card), not under the list over the enemies
    const y = Math.max(m.y + h + 2, screen.H - 64 - (lines.length * LINE_H + 12) - 2);
    drawWindow(g, X + 8, y, W - 16, lines.length * LINE_H + 12);
    lines.forEach((l, i) => drawText(g, l, X + 17, y + 6 + i * LINE_H, F().text));
  }

  drawBanner(g) {
    const b = this.banner;
    if (!b) return;
    const W = screen.W, H = screen.H;
    const k = b.t / b.dur;
    const pop = b.t < 0.12 ? b.t / 0.12 : 1;
    const y = Math.round(H * 0.42 - (1 - pop) * 10);
    g.globalAlpha = k > 0.8 ? (1 - k) / 0.2 : 1;
    // chunky 2x text: draw to a temp canvas and scale
    const tw = textWidth(b.text) + 4;
    const tmp = this._bannerC || (this._bannerC = makeCanvas(200, 16));
    const tg = tmp.getContext('2d');
    tg.clearRect(0, 0, tmp.width, tmp.height);
    drawText(tg, b.text, 2, 3, b.col, { outline: '#2b1d3a' });
    const S = 2;
    g.imageSmoothingEnabled = false;
    g.drawImage(tmp, 0, 0, tw, 14, Math.round(W / 2 - tw * S / 2), y, tw * S, 14 * S);
    g.globalAlpha = 1;
  }
}

export { BattleScene, STATUS };

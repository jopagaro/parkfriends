// Battle FX bench for src/art/fx.js. Open /tools/fxtest.html
//   ?fx=hit,smash        effects to show (default: all; use page/per to step through)
//   ?page=0&per=6        paging over all effects (rows)
//   ?t=0.1,0.3,0.6       time samples (columns)
//   ?bg=park             draw a battle background behind each cell (any BG theme)
//   ?scale=2             CSS pixel scale
//   ?live=1              animate: every effect loops in its own cell
//   ?numbers=1           numberPop + shakeOffset test strip
import { FX, FX_NAMES, drawFx, numberPop, shakeOffset, fxFor, fxName } from '../src/art/fx.js';
import { drawText } from '../src/core/font.js';

const Q = new URLSearchParams(location.search);
const scale = +(Q.get('scale') || 2);
const CW = +(Q.get('cw') || 150), CH = +(Q.get('ch') || 120);
const TS = (Q.get('t') || '0.08,0.22,0.38,0.55,0.72,0.9').split(',').map(Number);
const per = +(Q.get('per') || 6), page = +(Q.get('page') || 0);
let names = Q.get('fx') ? Q.get('fx').split(',') : FX_NAMES.slice(page * per, page * per + per);
const live = Q.get('live') === '1';
const bgTheme = Q.get('bg');

let bg = null;
if (bgTheme) {
  try { const { makeBattleBG } = await import('../src/art/battlebg.js'); bg = makeBattleBG(bgTheme, { intensity: 0.3 }); bg.update(0.5); }
  catch (e) { console.warn('battlebg failed', e); }
}

const info = document.getElementById('info');
info.innerHTML = `${FX_NAMES.length} effects · page ${page} (${names.join(', ')}) · ` +
  `<a href="?page=${Math.max(0, page - 1)}">prev</a> · <a href="?page=${page + 1}">next</a> · <a href="?live=1&per=99&cw=120&ch=100">live all</a>`;

const cv = document.getElementById('c');
const g = cv.getContext('2d');
const cell = document.createElement('canvas');
cell.width = CW; cell.height = CH;
const cg = cell.getContext('2d');
cg.imageSmoothingEnabled = false;

function dummy(x, y, w, h) {
  // a placeholder "enemy": round grey pigeon-ish blob, so effects can be judged against a body
  const rx = w / 2, ry = h / 2;
  cg.fillStyle = '#2b1d3a';
  for (let dy = -ry - 1; dy <= ry + 1; dy++) { const xx = Math.round((rx + 1) * Math.sqrt(Math.max(0, 1 - (dy / (ry + 1)) ** 2))); cg.fillRect(x - xx, y + dy, xx * 2 + 1, 1); }
  cg.fillStyle = '#8a88a6';
  for (let dy = -ry; dy <= ry; dy++) { const xx = Math.round(rx * Math.sqrt(Math.max(0, 1 - (dy / ry) ** 2))); cg.fillRect(x - xx, y + dy, xx * 2 + 1, 1); }
  cg.fillStyle = '#b4b2c8'; cg.fillRect(x - 8, y - ry + 4, 12, 6);
  cg.fillStyle = '#2b1d3a'; cg.fillRect(x - 7, y - 6, 2, 3); cg.fillRect(x + 5, y - 6, 2, 3);
  cg.fillStyle = '#e88838'; cg.fillRect(x - 1, y - 3, 3, 2);
}

function renderCell(name, t, label) {
  cg.setTransform(1, 0, 0, 1, 0, 0);
  cg.fillStyle = '#1c1630'; cg.fillRect(0, 0, CW, CH);
  if (bg) bg.draw(cg, 0, 0, CW, CH);
  const tx = Math.round(CW / 2), ty = Math.round(CH * 0.58), tw = 40, th = 40;
  const sh = name === 'bossRoar' || name === 'smash' ? shakeOffset(t, 3) : { x: 0, y: 0 };
  dummy(tx + sh.x, ty + sh.y, tw, th);
  drawFx(cg, name, t, tx, ty, { w: tw, h: th, seed: 3 });
  cg.fillStyle = 'rgba(0,0,0,0.55)'; cg.fillRect(0, 0, CW, 9);
  drawText(cg, label, 2, 1, '#f6c85f');
}

function drawStatic() {
  const cols = TS.length, rows = names.length;
  cv.width = CW * cols; cv.height = CH * rows + (Q.get('numbers') ? 60 : 0);
  cv.style.width = cv.width * scale + 'px'; cv.style.height = cv.height * scale + 'px';
  g.imageSmoothingEnabled = false;
  names.forEach((n, r) => TS.forEach((t, c) => {
    renderCell(n, t, `${n} ${t}`);
    g.drawImage(cell, c * CW, r * CH);
    g.fillStyle = '#000'; g.fillRect(c * CW + CW - 1, r * CH, 1, CH); g.fillRect(c * CW, r * CH + CH - 1, CW, 1);
  }));
  if (Q.get('numbers')) {
    const y0 = CH * rows;
    g.fillStyle = '#1c1630'; g.fillRect(0, y0, cv.width, 60);
    const samples = [['37', '#fffdf4'], ['120', '#9bdc6e'], ['5', '#f07a6a'], ['+12', '#b8ccff'], ['MISS', '#dcdae6'], ['999', '#fff09a']];
    [0.05, 0.15, 0.3, 0.5, 0.75, 0.9].forEach((t, i) => {
      const [s, c] = samples[i % samples.length];
      numberPop(g, s, 40 + i * 140, y0 + 36, t, c, { big: s === '999' || s === '120' });
      drawText(g, `t=${t}`, 20 + i * 140, y0 + 4, '#9aa');
      const so = shakeOffset(t, 4);
      drawText(g, `shake ${so.x},${so.y}`, 70 + i * 140, y0 + 44, '#9aa');
    });
  }
}

function drawLive() {
  const cols = Math.ceil(Math.sqrt(names.length * 1.6)), rows = Math.ceil(names.length / cols);
  cv.width = CW * cols; cv.height = CH * rows;
  cv.style.width = cv.width * scale + 'px'; cv.style.height = cv.height * scale + 'px';
  const t0 = performance.now();
  const frame = () => {
    const now = (performance.now() - t0) / 1000;
    names.forEach((n, i) => {
      const d = FX[n].dur + 0.4, t = Math.min(1, (now % d) / FX[n].dur);
      renderCell(n, t, n);
      g.drawImage(cell, (i % cols) * CW, Math.floor(i / cols) * CH);
    });
    requestAnimationFrame(frame);
  };
  frame();
}

if (live) drawLive(); else drawStatic();
window.fxReady = true;
window.fxNames = FX_NAMES;
window.fxFor = fxFor; window.fxName = fxName;

// SFX / music bench for core/audio.js. Open /tools/sfxtest.html.
import { audio, initAudio, setVolumes, playMusic, stopMusic, sfx, audioStats, renderOffline } from '../src/core/audio.js';

const $ = id => document.getElementById(id);
const log = (...a) => { const el = $('log'); el.textContent = `[${(performance.now() / 1000).toFixed(2)}] ${a.join(' ')}\n` + el.textContent; };
window.addEventListener('error', e => log('ERROR', e.message));
window.addEventListener('unhandledrejection', e => log('REJECTION', e.reason?.message || e.reason));

const ORIGINAL = ['blip', 'cursor', 'confirm', 'cancel', 'buzz', 'talk', 'door', 'step', 'hit', 'smash', 'miss', 'hurt', 'heal', 'pp',
  'coin', 'item', 'levelup', 'save', 'encounter', 'boss', 'psi', 'status', 'honk', 'defeat', 'win', 'friend', 'bump', 'phone', 'run', 'open'];
const KEYS = '1234567890qwertyuiopasdfghjklzxcvbnm'.split('');

// music.js is owned elsewhere and may be mid-edit: import defensively, fall back to demo songs.
let MUSIC = {};
try { MUSIC = (await import('../src/core/music.js')).MUSIC || {}; $('musicsrc').textContent = `(core/music.js: ${Object.keys(MUSIC).length} tracks)`; }
catch (e) { $('musicsrc').textContent = '(music.js failed to load: ' + e.message + ' — demo songs only)'; log('music.js import failed:', e.message); }
const DEMO = {
  demo_loopstart: { tempo: 132, loopStart: 4, ch: [
    { wave: 'pulse', duty: 0.25, vol: 0.5, vib: 1, pan: -0.3, mml: 'o5 c4 e4 g4 > c4 | o5 [c8 d8 e8 g8]2 a4 g4 e4 d4' },
    { wave: 'tri', vol: 0.6, mml: 'o3 c2 g2 | o3 [c4 g4]4' },
    { wave: 'pulse', duty: 0.125, vol: 0.25, decay: 0.1, pan: 0.4, echo: 0.5, mml: 'r1 | o5 [e16 g16 > c16 < g16]8' },
    { wave: 'noise', vol: 0.45, mml: 'x2 s2 | [k8 h8 s8 h8]4' },
  ] },
  demo_jingle: { tempo: 150, loop: false, ch: [
    { wave: 'pulse', duty: 0.25, vol: 0.5, mml: 'o5 c8 e8 g8 > c2' }, { wave: 'tri', vol: 0.6, mml: 'o3 c8 g8 e8 c2' },
  ] },
};
const ALL_SONGS = { ...MUSIC, ...DEMO };

let started = false;
function start() {
  if (started) return; started = true;
  initAudio();
  setVolumes(+$('mv').value, +$('sv').value);
  $('state').textContent = '(audio running)'; $('state').className = 'ok';
}
document.addEventListener('pointerdown', start, { capture: true });
document.addEventListener('keydown', start, { capture: true });
$('start').onclick = start;

const fire = (name, ...args) => { start(); try { sfx[name](...args); log('sfx.' + name, args.length ? JSON.stringify(args) : ''); } catch (e) { log('ERROR in sfx.' + name, e.message); console.error(e); } };

// sfx buttons
const keyMap = {};
Object.keys(sfx).forEach((name, i) => {
  const b = document.createElement('button');
  const k = KEYS[i];
  b.innerHTML = name + (k ? `<kbd>${k}</kbd>` : '');
  if (!ORIGINAL.includes(name)) b.className = 'new';
  b.onclick = () => fire(name, ...(name === 'talk' ? [+$('vp').value] : []));
  $('sfx').appendChild(b);
  if (k) keyMap[k] = name;
});
const missing = ORIGINAL.filter(n => typeof sfx[n] !== 'function');
log(missing.length ? 'MISSING original sfx: ' + missing.join(',') : `all ${ORIGINAL.length} original sfx present; ${Object.keys(sfx).length - ORIGINAL.length} new`);

$('vp').oninput = () => { $('vpv').textContent = (+$('vp').value).toFixed(2); };
document.querySelectorAll('[data-voice]').forEach(b => b.onclick = () => { $('vp').value = b.dataset.voice; $('vp').oninput(); speak(); });

// dialogue-like typing: one talk blip every 2 chars at ~60 chars/s, spaces skipped (as dialogue.js does)
let speaking = null;
function speak(text = 'Hey there! Have you seen my goose? He honks at EVERYTHING.') {
  start(); clearInterval(speaking);
  let i = 0, n = 0;
  speaking = setInterval(() => {
    i++; if (i % 2 === 0 && text[i - 1] !== ' ') { sfx.talk(+$('vp').value); n++; }
    if (i >= text.length) { clearInterval(speaking); log(`spoke ${n} blips at voice ${$('vp').value}`); }
  }, 1000 / 60);
}
$('speak').onclick = () => speak();
$('stress').onclick = () => {
  start(); const s0 = audioStats().sfx ?? 0; let k = 0;
  const id = setInterval(() => { sfx.talk(0.5 + (k % 12) / 10); if (++k >= 90) { clearInterval(id); setTimeout(() => log(`stress: 90 calls -> ${audioStats().sfx - s0} blips voiced (rate limiter 28ms)`), 50); } }, 33);
};

// music buttons
const songNames = Object.keys(ALL_SONGS);
songNames.forEach((name, i) => {
  const b = document.createElement('button');
  b.innerHTML = name + (i < 9 ? `<kbd>F${i + 1}</kbd>` : '');
  if (DEMO[name]) b.className = 'new';
  b.onclick = () => { start(); playMusic(ALL_SONGS[name], true); log('playMusic', name); };
  $('music').appendChild(b);
});
$('stop').onclick = () => { stopMusic(); log('stopMusic()'); };
$('fade').onclick = () => { stopMusic(1.5); log('stopMusic(1.5)'); };
$('xf').oninput = () => { audio.crossfade = +$('xf').value; $('xfv').textContent = audio.crossfade + 's'; };
$('mv').oninput = $('sv').oninput = () => setVolumes(+$('mv').value, +$('sv').value);
$('xtest').onclick = () => {
  start(); const a = ALL_SONGS[songNames[0]], b = ALL_SONGS[songNames[1]] || a; let k = 0;
  playMusic(a, true);
  const id = setInterval(() => { playMusic(++k % 2 ? b : a); log('crossfade ->', k % 2 ? songNames[1] : songNames[0]); if (k >= 4) clearInterval(id); }, 3000);
};

window.addEventListener('keydown', e => {
  if (e.target.tagName === 'INPUT') return;
  if (e.code === 'Space') { e.preventDefault(); speak(); return; }
  if (e.key === '-') { stopMusic(1.5); return; }
  if (/^F[1-9]$/.test(e.key)) { e.preventDefault(); const n = songNames[+e.key.slice(1) - 1]; if (n) { playMusic(ALL_SONGS[n], true); log('playMusic', n); } return; }
  if (e.key === '0' && !keyMap['0']) { stopMusic(); return; }
  const name = keyMap[e.key.toLowerCase()];
  if (name) fire(name, ...(name === 'talk' ? [+$('vp').value] : []));
});

// offline analysis -----------------------------------------------------------
const fmt = r => `<td>${r.peakDb}</td><td>${r.rmsDb}</td><td>${r.onset ?? '-'}</td><td>${r.end ?? '-'}</td><td class="${r.clipped ? 'warn' : 'ok'}">${r.clipped}</td>`;
async function analyzeSfx() {
  const rows = [], out = {};
  for (const name of Object.keys(sfx)) {
    const args = name === 'talk' ? [1] : [];
    const r = await renderOffline(() => sfx[name](...args), name === 'rumble' || name === 'boss' || name === 'elevator' ? 2.5 : 2);
    out[name] = { peakDb: r.peakDb, rmsDb: r.rmsDb, end: r.end, clipped: r.clipped, voices: r.stats.sfx };
    const silent = r.end == null;
    rows.push(`<tr><td class="${silent ? 'warn' : ''}">${name}${silent ? ' (SILENT)' : ''}</td>${fmt(r)}<td>${r.stats.sfx}</td></tr>`);
  }
  for (const vp of [0.5, 0.62, 1, 1.45, 1.75]) {
    const r = await renderOffline(() => sfx.talk(vp), 0.5);
    out['talk@' + vp] = { peakDb: r.peakDb, rmsDb: r.rmsDb, end: r.end };
    rows.push(`<tr><td>talk(${vp})</td>${fmt(r)}<td>1</td></tr>`);
  }
  $('analysis').innerHTML = `<table><tr><th>sfx</th><th>peak dB</th><th>rms dB</th><th>onset s</th><th>end s</th><th>clipped</th><th>voices</th></tr>${rows.join('')}</table>`;
  log('analyzed', Object.keys(out).length, 'sfx');
  return out;
}
async function analyzeMusic(seconds = 6) {
  const rows = [], out = {};
  for (const name of songNames) {
    const r = await renderOffline(() => playMusic(ALL_SONGS[name], true), seconds);
    out[name] = { peakDb: r.peakDb, rmsDb: r.rmsDb, clipped: r.clipped, notes: r.stats.notes, drums: r.stats.drums, end: r.end };
    rows.push(`<tr><td>${name}</td>${fmt(r)}<td>${r.stats.notes}</td><td>${r.stats.drums}</td></tr>`);
  }
  $('analysis').innerHTML = `<table><tr><th>song (${seconds}s)</th><th>peak dB</th><th>rms dB</th><th>onset s</th><th>end s</th><th>clipped</th><th>notes</th><th>drums</th></tr>${rows.join('')}</table>`;
  log('analyzed', songNames.length, 'songs');
  return out;
}
// click audit: envelope-probe renders (every source = constant 1.0), list one-sample gain steps
async function clickAudit(thr = 0.005) {
  const P = { probe: true, jump: thr }, rows = [], out = {};
  const run = async (k, f, sec) => { const r = await renderOffline(f, sec, 44100, 0.5, P); if (r.clicks.length) out[k] = r.clicks.slice(0, 5); rows.push(`<tr><td>${k}</td><td class="${r.clicks.length ? 'warn' : 'ok'}">${r.clicks.length}</td><td>${r.clicks.slice(0, 3).map(c => c.join('s/')).join(', ')}</td></tr>`); };
  for (const name of Object.keys(sfx)) await run('sfx.' + name, () => sfx[name](), 2.5);
  await run('talk spam', at => { for (let i = 0; i < 60; i++) at(i * 0.03, () => sfx.talk([0.62, 1, 1.45, 1.75][(i / 6 | 0) % 4])); }, 2.2);
  for (const name of songNames) await run('music.' + name, () => playMusic(ALL_SONGS[name], true), 5);
  $('analysis').innerHTML = `<table><tr><th>click audit (step &gt; ${thr})</th><th>steps</th><th>first (time/size)</th></tr>${rows.join('')}</table>`;
  log('click audit:', Object.keys(out).length ? Object.keys(out).length + ' with steps' : 'clean');
  return out;
}
$('anSfx').onclick = analyzeSfx;
$('anMus').onclick = () => analyzeMusic();

// live stats -----------------------------------------------------------------
setInterval(() => { $('stats').textContent = JSON.stringify({ ...audioStats(), current: songNames.find(n => ALL_SONGS[n] === audio.current) ?? null }, null, 1); }, 250);

$('anClk').onclick = () => clickAudit();
window.__sfxtest = { clickAudit, analyzeSfx, analyzeMusic, songs: ALL_SONGS, fire, speak, audioStats };
log('bench ready');

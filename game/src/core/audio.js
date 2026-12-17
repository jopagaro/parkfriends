// Park Friends audio — a small SNES/EarthBound-flavoured chiptune engine.
//
//  * MML sequencer (see compileMML). Each song channel gets ONE persistent voice for the life of
//    the track (oscillator or noise -> envelope gain -> pan -> track bus), and notes are pure
//    AudioParam automation: no node allocation per note, like a real sound chip.
//  * Lookahead scheduler on an absolute timeline (start + pass * loopLen), so loops never drift.
//    Optional song.loopStart (beats) loops back to a point after an intro.
//  * Track changes crossfade (audio.crossfade seconds); stopMusic(fade) fades out.
//  * Warmth: a feedback-delay "SPC echo" send for music (ch.echo, default 0.2) and for jingles.
//  * Master: glue compressor -> limiter -> soft clipper, so nothing clips.
//  * Pauses (suspends the AudioContext) while the tab is hidden; resumes when visible.
//  * Safe before initAudio(): playMusic() queues the track, sfx are silent no-ops.
//
// Song format (core/music.js): { tempo, loop?, loopStart?, echo?: {time, feedback, mix},
//   ch: [{ mml, wave: 'pulse'|'square'|'tri'|'sine'|'saw'|'noise', duty, vol, transpose,
//          vib, gate, decay, sustain?, pan?, echo? }] }
// Public API (stable): audio, initAudio, setVolumes, compileMML, playMusic, stopMusic, sfx.
// Extras: audioStats(), renderOffline(fn, seconds) for tools/sfxtest.

export const audio = {
  musicVol: 0.55, sfxVol: 0.7, current: null, enabled: true,
  crossfade: 0.4,        // seconds for track-to-track crossfades
  pauseWhenHidden: true, // suspend audio while the tab is in the background
};

const MUSIC_SCALE = 0.4, SFX_SCALE = 0.55; // bus gain = volume setting * scale (music sits under sfx)
// Schedule sfx this far ahead: if the main thread is slow the attack ramp still lands in the
// future instead of being skipped (a skipped ramp = instant gain step = click).
const SFX_MARGIN = 0.01, MASTER = 0.7;
const LOOKAHEAD = 0.25, TICK_MS = 25, START_DELAY = 0.06, DEFAULT_ECHO = 0.2;
const NOTE = { c: 0, d: 2, e: 4, f: 5, g: 7, a: 9, b: 11 };
const freqOf = midi => 440 * Math.pow(2, (midi - 69) / 12);
const clamp = (x, a, b) => x < a ? a : x > b ? b : x;
const nowT = () => S.ac.currentTime + S.pre; // S.pre: offline preroll so the compressor is warmed up

let S = null;            // live graph state (swapped temporarily by renderOffline)
let pendingTrack = null; // playMusic() before initAudio()
let timer = null;
let hiddenSuspended = false;
let lifecycleInstalled = false;

// ---- graph ----------------------------------------------------------------
function makeEcho(ac, dest, time, fb, wet, lpHz) {
  const inp = ac.createGain();
  const hp = ac.createBiquadFilter(); hp.type = 'highpass'; hp.frequency.value = 240;
  const d = ac.createDelay(1.5); d.delayTime.value = time;
  const lp = ac.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = lpHz;
  const fbG = ac.createGain(); fbG.gain.value = fb;
  const out = ac.createGain(); out.gain.value = wet;
  inp.connect(hp); hp.connect(d); d.connect(lp); lp.connect(fbG); fbG.connect(d); lp.connect(out); out.connect(dest);
  return { in: inp, delay: d, fb: fbG, out, def: { time, fb, wet } };
}

function buildGraph(ac, offline = false, probe = false) {
  const s = {
    ac, offline, probe, pre: 0, waves: {}, cur: null, gates: {}, talk: null,
    stats: { notes: 0, drums: 0, sfx: 0, ticks: 0, late: 0, resyncs: 0, tracks: 0 },
  };
  // master chain: glue comp -> limiter -> gain -> soft clip -> out
  const comp = ac.createDynamicsCompressor();
  comp.threshold.value = -16; comp.knee.value = 10; comp.ratio.value = 3; comp.attack.value = 0.004; comp.release.value = 0.2;
  const lim = ac.createDynamicsCompressor();
  lim.threshold.value = -3; lim.knee.value = 0; lim.ratio.value = 20; lim.attack.value = 0.001; lim.release.value = 0.08;
  const master = ac.createGain(); master.gain.value = MASTER; // offsets Chromium's auto makeup gain (~+6dB)
  const clip = ac.createWaveShaper();
  const n = 2048, curve = new Float32Array(n + 1);
  for (let i = 0; i <= n; i++) {
    const x = i / n * 2 - 1, a = Math.abs(x);
    curve[i] = a < 0.85 ? x : Math.sign(x) * (0.85 + 0.15 * Math.tanh((a - 0.85) / 0.15));
  }
  clip.curve = curve;
  comp.connect(lim); lim.connect(master); master.connect(clip); clip.connect(ac.destination);
  s.comp = comp; s.lim = lim; s.master = master;

  const mixIn = probe ? ac.destination : comp; // probe: raw envelopes, no dynamics
  s.musicDuck = ac.createGain(); s.musicDuck.connect(mixIn);
  s.musicBus = ac.createGain(); s.musicBus.gain.value = audio.musicVol * MUSIC_SCALE; s.musicBus.connect(s.musicDuck);
  s.sfxBus = ac.createGain(); s.sfxBus.gain.value = audio.sfxVol * SFX_SCALE; s.sfxBus.connect(mixIn);
  s.musicEcho = makeEcho(ac, s.musicBus, 0.27, 0.33, 0.5, 2600); // echo sits behind the volume control
  s.sfxEcho = makeEcho(ac, s.sfxBus, 0.16, 0.3, 0.6, 3200);
  if (probe) { s.musicEcho.out.gain.value = 0; s.sfxEcho.out.gain.value = 0; s.musicEcho.def.wet = 0; }

  const len = ac.sampleRate * 2;
  s.noise = ac.createBuffer(1, len, ac.sampleRate);
  const d = s.noise.getChannelData(0);
  for (let i = 0; i < len; i++) d[i] = Math.random() * 2 - 1;
  return s;
}

// Band-limited pulse with a Lanczos taper: SNES-soft, not fizzy.
function pulseWave(duty) {
  const key = Math.round(duty * 1000);
  let w = S.waves[key];
  if (w) return w;
  const N = 64, re = new Float32Array(N), im = new Float32Array(N);
  for (let k = 1; k < N; k++) {
    const x = Math.PI * k / N, sigma = Math.sin(x) / x, a = sigma / (Math.PI * k);
    re[k] = a * Math.sin(2 * Math.PI * k * duty);
    im[k] = a * (1 - Math.cos(2 * Math.PI * k * duty));
  }
  return (S.waves[key] = S.ac.createPeriodicWave(re, im));
}
function setWave(o, w, duty) {
  switch (w) {
    case 'tri': case 'triangle': o.type = 'triangle'; break;
    case 'sine': o.type = 'sine'; break;
    case 'saw': case 'sawtooth': o.type = 'sawtooth'; break;
    case 'square': o.setPeriodicWave(pulseWave(0.5)); break;
    default: o.setPeriodicWave(pulseWave(duty || 0.5));
  }
}
function noiseSrc(t, rate = 1) {
  const n = S.ac.createBufferSource();
  n.buffer = S.noise; n.loop = true; n.playbackRate.value = rate;
  n.start(t, Math.random() * 1.8);
  return n;
}
// Envelope probe (offline click audit): a constant 1.0 stands in for every oscillator/noise source.
function probeSrc(t) { const c = S.ac.createConstantSource(); c.start(t); return c; }
function panNode(pan) {
  if (!pan || !S.ac.createStereoPanner) return null;
  const p = S.ac.createStereoPanner(); p.pan.value = clamp(pan, -1, 1);
  return p;
}

// ---- lifecycle -------------------------------------------------------------
// Automated tests must never make sound on the user's machine: stay silent in headless
// browsers, with ?mute in the URL, or when a host sets window.__PF_MUTE (the Mac wrapper's --mute).
export const SILENT = typeof window !== 'undefined' && (
  /HeadlessChrome/.test(navigator.userAgent) || navigator.webdriver === true ||
  new URLSearchParams(location.search).has('mute') || window.__PF_MUTE === true);

export function initAudio() {
  if (SILENT) { audio.enabled = false; return; }
  if (S) {
    if (S.ac.state !== 'running' && !(document.hidden && audio.pauseWhenHidden)) S.ac.resume().catch(() => {});
    return;
  }
  const AC = window.AudioContext || window.webkitAudioContext;
  if (!AC) { audio.enabled = false; return; }
  let ac;
  try { ac = new AC({ latencyHint: 'interactive' }); } catch { try { ac = new AC(); } catch { audio.enabled = false; return; } }
  S = buildGraph(ac);
  if (ac.state === 'suspended') ac.resume().catch(() => {});
  installLifecycle();
  if (pendingTrack) { const t = pendingTrack; pendingTrack = null; playMusic(t, true); }
}

function masterTo(v, tau) {
  const g = S.master.gain, t = S.ac.currentTime;
  g.cancelScheduledValues(t); g.setTargetAtTime(v, t, tau);
}

function installLifecycle() {
  if (lifecycleInstalled || typeof document === 'undefined') return;
  lifecycleInstalled = true;
  document.addEventListener('visibilitychange', () => {
    if (!S) return;
    if (document.hidden) {
      if (!audio.pauseWhenHidden) return;
      stopTimer();
      if (S.ac.state === 'running') {
        hiddenSuspended = true;
        masterTo(0, 0.008); // fade first: suspending mid-note is an instant cut (pop)
        setTimeout(() => { if (document.hidden && hiddenSuspended) S.ac.suspend().catch(() => {}); }, 60);
      }
    } else {
      if (hiddenSuspended) {
        hiddenSuspended = false;
        S.ac.resume().then(() => masterTo(MASTER, 0.01)).catch(() => {});
        masterTo(MASTER, 0.01);
      }
      if (S.cur && !S.cur.finished) { ensureTimer(); schedule(); }
    }
  });
  // autoplay policies / iOS "interrupted": any gesture brings the context back
  const unlock = () => { if (S && S.ac.state !== 'running' && !document.hidden) S.ac.resume().catch(() => {}); };
  for (const ev of ['pointerdown', 'keydown', 'touchend']) window.addEventListener(ev, unlock, { capture: true, passive: true });
}

export function setVolumes(m, s) {
  if (Number.isFinite(m)) audio.musicVol = clamp(m, 0, 1);
  if (Number.isFinite(s)) audio.sfxVol = clamp(s, 0, 1);
  if (!S) return;
  const t = S.ac.currentTime;
  S.musicBus.gain.setTargetAtTime(audio.musicVol * MUSIC_SCALE, t, 0.02);
  S.sfxBus.gain.setTargetAtTime(audio.sfxVol * SFX_SCALE, t, 0.02);
}

// ---- MML compiler ----------------------------------------------------------
// notes: c d e f g a b [+#-] [len] [.]   r=rest  o4 octave  > <  l8 default len
// v0-15 volume, [ ... ]3 repeat, & or ^ tie, q1-8 gate (eighths, overrides ch.gate)
// drums: k s h t x (kick snare hat tom crash)
export function compileMML(src) {
  let s = String(src || '').replace(/\s+/g, ' ');
  const rep = /\[([^\[\]]*)\](\d*)/;
  while (rep.test(s)) s = s.replace(rep, (_, body, n) => body.repeat(+(n || 2)));
  const ev = [];
  let t = 0, oct = 4, len = 8, vol = 12, i = 0, q = null, last = null;
  const readNum = () => { let m = ''; while (i < s.length && s[i] >= '0' && s[i] <= '9') m += s[i++]; return m ? +m : null; };
  const readLen = () => {
    const n = readNum(); let L = 4 / (n || len);
    let dot = L / 2;
    while (s[i] === '.') { L += dot; dot /= 2; i++; }
    return L; // in beats
  };
  while (i < s.length) {
    const c = s[i++].toLowerCase();
    if (c === ' ' || c === '|') continue;
    if (c === 'o') { oct = readNum() ?? 4; continue; }
    if (c === '>') { oct++; continue; }
    if (c === '<') { oct--; continue; }
    if (c === 'l') { len = readNum() ?? 8; continue; }
    if (c === 'v') { vol = readNum() ?? 12; continue; }
    if (c === 'q') { const n = readNum(); q = n ? clamp(n, 1, 8) / 8 : null; continue; }
    if (c in NOTE) {
      let n = NOTE[c];
      while (s[i] === '+' || s[i] === '#') { n++; i++; }
      while (s[i] === '-') { n--; i++; }
      const L = readLen();
      let tie = 0;
      while (s[i] === '&') { i++; const c2 = s[i]; if (c2 in NOTE) { i++; while ('+#-'.includes(s[i])) i++; } tie += readLen(); }
      last = { t, d: L + tie, m: 12 * (oct + 1) + n, v: vol / 15 };
      if (q) last.g = q;
      ev.push(last);
      t += L + tie; continue;
    }
    if (c === '^') { const L = readLen(); if (last && !last.drum && Math.abs(last.t + last.d - t) < 1e-9) last.d += L; t += L; continue; }
    if (c === 'r') { t += readLen(); last = null; continue; }
    if ('kshtx'.includes(c)) { const L = readLen(); ev.push(last = { t, d: L, drum: c, v: vol / 15 }); t += L; continue; }
  }
  return { ev, len: t };
}

// ---- music player ----------------------------------------------------------
function compileSong(song) {
  return song.compiled || (song.compiled = (song.ch || []).map(c => ({ ...c, ...compileMML(c.mml) })));
}

export function playMusic(song, force = false) {
  if (!song) { stopMusic(); return; }
  if (!S) { pendingTrack = song; audio.current = song; return; }
  const T = S.cur;
  if (!force && T && T.song === song && audio.current === song) return;
  let fadeIn = 0.015;
  if (T) { retireTrack(T, audio.crossfade); fadeIn = Math.max(0.015, audio.crossfade * 0.5); }
  pendingTrack = null;
  audio.current = song;
  S.cur = null;
  try { S.cur = startTrack(song, fadeIn); }
  catch (e) { console.warn('[audio] could not start song', e); return; }
  ensureTimer();
  schedule();
}

export function stopMusic(fade = 0) {
  pendingTrack = null;
  audio.current = null;
  if (S && S.cur) { retireTrack(S.cur, fade > 0 ? fade : 0.03); S.cur = null; }
  if (!S || !S.offline) stopTimer();
}

function startTrack(song, fadeIn) {
  const ac = S.ac, now = nowT();
  const chans = compileSong(song);
  const len = +song.len || Math.max(0, ...chans.map(c => c.len));
  let loopStart = +song.loopStart || 0;
  if (!(loopStart > 0 && loopStart < len)) loopStart = 0;
  const T = {
    song, len, loopStart, beatSec: 60 / (song.tempo || 120), start: now + START_DELAY,
    voices: [], sources: [], finished: false, retired: false,
  };
  T.bus = ac.createGain(); T.wet = ac.createGain();
  T.bus.gain.value = 0; T.bus.gain.setValueAtTime(0, now); T.bus.gain.linearRampToValueAtTime(1, now + fadeIn);
  T.bus.connect(S.musicBus); T.wet.connect(S.musicEcho.in);

  // per-song echo override (or back to default)
  const E = S.musicEcho, o = song.echo || E.def;
  E.fb.gain.setTargetAtTime(clamp(o.feedback ?? o.fb ?? E.def.fb, 0, 0.85), now, 0.1);
  E.out.gain.setTargetAtTime(clamp(o.mix ?? o.wet ?? E.def.wet, 0, 1), now, 0.1);
  if (o.time && Math.abs(E.delay.delayTime.value - o.time) > 1e-3) E.delay.delayTime.setTargetAtTime(clamp(o.time, 0.02, 1.4), now, 0.05);

  if (len > 0) for (const ch of chans) if (ch.ev.length && !ch.mute) T.voices.push(makeVoice(T, ch));
  S.stats.tracks++;
  return T;
}

function makeVoice(T, ch) {
  const ac = S.ac, t0 = T.start - 0.02;
  let first = ch.ev.findIndex(e => e.t >= T.loopStart - 1e-9);
  const v = { ch, ev: ch.ev, idx: 0, pass: 0, done: false, loopIdx: first < 0 ? ch.ev.length : first };
  const out = ac.createGain();
  const p = panNode(ch.pan);
  if (p) { out.connect(p); p.connect(T.bus); } else out.connect(T.bus);
  const send = ch.echo ?? DEFAULT_ECHO;
  if (send > 0) { const sg = ac.createGain(); sg.gain.value = send; (p || out).connect(sg); sg.connect(T.wet); }

  let hasNotes = false, hasDrums = false;
  for (const e of ch.ev) { if (e.drum) hasDrums = true; else hasNotes = true; }
  if (hasNotes) {
    const env = ac.createGain(); env.gain.value = 0; env.connect(out);
    if (S.probe) {
      const src = probeSrc(t0); src.connect(env); T.sources.push(src);
      v.freq = ac.createOscillator().frequency; // unconnected stand-in
    } else if (ch.wave === 'noise') {
      const src = noiseSrc(t0), f = ac.createBiquadFilter();
      f.type = 'bandpass'; f.Q.value = 5; src.connect(f); f.connect(env);
      v.freq = f.frequency; T.sources.push(src);
    } else {
      const o = ac.createOscillator();
      setWave(o, ch.wave, ch.duty);
      o.connect(env); o.start(t0);
      v.freq = o.frequency; T.sources.push(o);
      if (ch.vib) {
        const lfo = ac.createOscillator(), vg = ac.createGain();
        lfo.frequency.value = 5.5; vg.gain.value = 0;
        lfo.connect(vg); vg.connect(o.detune); lfo.start(t0);
        v.vib = vg.gain; v.vibDepth = 10.4 * ch.vib; T.sources.push(lfo);
      }
    }
    v.env = env.gain;
  }
  if (hasDrums) v.kit = makeKit(T, t0, out);
  return v;
}

function makeKit(T, t0, out) {
  const ac = S.ac;
  const body = ac.createOscillator(); body.type = 'sine';
  const bodySrc = S.probe ? probeSrc(t0) : body;
  const bodyG = ac.createGain(); bodyG.gain.value = 0;
  bodySrc.connect(bodyG); bodyG.connect(out);
  if (!S.probe) body.start(t0);
  const nz = S.probe ? probeSrc(t0) : noiseSrc(t0);
  const mk = (type, f, q) => {
    const g = ac.createGain(); g.gain.value = 0; g.connect(out);
    if (S.probe) { nz.connect(g); return g.gain; }
    const fl = ac.createBiquadFilter(); fl.type = type; fl.frequency.value = f; fl.Q.value = q;
    nz.connect(fl); fl.connect(g);
    return g.gain;
  };
  T.sources.push(bodySrc, nz);
  return {
    body: body.frequency, bodyG: bodyG.gain,
    snare: mk('bandpass', 1900, 0.7), hat: mk('highpass', 7200, 0.7), crash: mk('highpass', 4200, 0.5),
    thump: mk('lowpass', 500, 0.7),
  };
}

// Drum envelopes: exponential rise from wherever the gain is (never a step), then decay.
// tauA ~0.4-1ms keeps the snap of a hit without a sample-level click.
function strike(p, t, peak, tauA, tauD) {
  p.setTargetAtTime(peak, t, tauA);
  p.setTargetAtTime(0, t + 3 * tauA, tauD);
}
function hitDrum(k, kind, t, dur, vol) {
  const sw = Math.max(0.02, Math.min(0.12, dur * 0.9));
  switch (kind) {
    case 'k':
      k.body.setValueAtTime(165, t); k.body.exponentialRampToValueAtTime(42, t + sw);
      strike(k.bodyG, t, vol * 1.3, 0.0015, 0.05);
      strike(k.thump, t, vol * 0.35, 0.0006, 0.012);
      break;
    case 't':
      k.body.setValueAtTime(240, t); k.body.exponentialRampToValueAtTime(95, t + Math.min(0.16, sw * 1.3));
      strike(k.bodyG, t, vol * 1.05, 0.0015, 0.07);
      break;
    case 's':
      strike(k.snare, t, vol, 0.001, 0.045);
      k.body.setValueAtTime(210, t); k.body.exponentialRampToValueAtTime(150, t + Math.min(0.05, sw));
      strike(k.bodyG, t, vol * 0.45, 0.001, 0.02);
      break;
    case 'h':
      strike(k.hat, t, vol * 0.5, 0.0005, 0.014);
      break;
    case 'x':
      strike(k.crash, t, vol * 0.55, 0.0015, 0.16);
      break;
  }
}

function playEvent(v, e, t, dur) {
  const ch = v.ch, vol = (ch.vol ?? 0.5) * e.v;
  if (e.drum) { if (v.kit) { hitDrum(v.kit, e.drum, t, dur, vol); S.stats.drums++; } return; }
  if (!v.env) return;
  S.stats.notes++;
  v.freq.setValueAtTime(freqOf(e.m + (ch.transpose || 0)), t);
  const atk = 0.005, rel = Math.min(0.04, dur * 0.3);
  const off = t + Math.max(0.03, dur * (e.g ?? ch.gate ?? 0.9));
  const relEnd = Math.max(t + atk + 0.004, Math.min(off + rel, t + dur - 0.002));
  const relStart = Math.max(t + atk, relEnd - rel);
  const g = v.env;
  g.setValueAtTime(0, t);
  g.linearRampToValueAtTime(vol, t + atk);
  let hold = vol;
  if (ch.decay > 0) {
    const sus = vol * (ch.sustain ?? 0.55);
    g.setTargetAtTime(sus, t + atk, ch.decay);
    hold = sus + (vol - sus) * Math.exp(-(relStart - t - atk) / ch.decay); // value the curve has reached
  }
  g.setValueAtTime(hold, relStart);
  g.linearRampToValueAtTime(0, relEnd);
  if (v.vib) { // delayed vibrato, like a singer
    const vd = t + Math.min(0.15, dur * 0.4);
    v.vib.setValueAtTime(0, t);
    v.vib.setValueAtTime(0, vd);
    v.vib.linearRampToValueAtTime(v.vibDepth, Math.max(vd, Math.min(vd + 0.12, relEnd)));
  }
}

function beatOf(T, v, e) {
  return v.pass === 0 ? e.t : T.len + (v.pass - 1) * (T.len - T.loopStart) + (e.t - T.loopStart);
}

function schedule(horizon) {
  if (!S) return;
  const T = S.cur;
  if (!T || T.finished || T.retired) return;
  const now = nowT();
  const ahead = horizon ?? now + (typeof document !== 'undefined' && document.hidden ? 1.2 : LOOKAHEAD);
  S.stats.ticks++;
  // main thread stalled (GC, loading)? slide the timeline instead of firing a burst of stale notes
  if (!S.offline) {
    let earliest = Infinity;
    for (const v of T.voices) if (!v.done) earliest = Math.min(earliest, T.start + beatOf(T, v, v.ev[v.idx]) * T.beatSec);
    if (earliest < now - 0.12) { T.start += now - earliest + 0.03; S.stats.resyncs++; }
  }
  const loops = T.song.loop !== false;
  let alive = 0, guard = S.offline ? 1e6 : 512;
  for (const v of T.voices) {
    while (!v.done && guard-- > 0) {
      const e = v.ev[v.idx];
      const t0 = T.start + beatOf(T, v, e) * T.beatSec;
      if (t0 > ahead) break;
      if (t0 >= now - 0.03) { const tt = Math.max(t0, now); playEvent(v, e, tt, e.d * T.beatSec - (tt - t0)); }
      else S.stats.late++;
      if (++v.idx >= v.ev.length) {
        if (!loops || v.loopIdx >= v.ev.length) v.done = true;
        else { v.pass++; v.idx = v.loopIdx; }
      }
    }
    if (!v.done) alive++;
  }
  if (!alive && !loops) { // one-shot jingle: release the voices once it has rung out
    T.finished = true;
    stopSources(T, T.start + T.len * T.beatSec + 0.6);
    if (!S.offline) setTimeout(() => disconnectTrack(T), (T.start + T.len * T.beatSec - now + 4) * 1000);
  }
}

function stopSources(T, when) { for (const s of T.sources) { try { s.stop(when); } catch { /* already stopped */ } } }
function disconnectTrack(T) { try { T.bus.disconnect(); T.wet.disconnect(); } catch { /* gone */ } }

function retireTrack(T, fade) {
  if (T.retired) return;
  T.retired = true;
  const now = nowT();
  fade = Math.max(0.03, fade || 0);
  for (const g of [T.bus.gain, T.wet.gain]) {
    if (g.cancelAndHoldAtTime) g.cancelAndHoldAtTime(now);
    else { const v = g.value; g.cancelScheduledValues(now); g.setValueAtTime(v, now); }
    g.linearRampToValueAtTime(0, now + fade);
  }
  if (!T.finished) stopSources(T, now + fade + 0.05);
  if (!S.offline) setTimeout(() => disconnectTrack(T), (fade + 0.3) * 1000);
}

function tick() {
  if (!S || !S.cur || S.cur.finished) { stopTimer(); return; }
  schedule();
}
function ensureTimer() { if (!timer && S && !S.offline) timer = setInterval(tick, TICK_MS); }
function stopTimer() { if (timer) clearInterval(timer); timer = null; }

// ---- SFX toolkit -----------------------------------------------------------
const P = freqOf;
const rnd = (a, b) => a + Math.random() * (b - a);
const ready = () => S && (S.offline || (audio.enabled && !hiddenSuspended));
// per-sound rate limiter (stops machine-gun stacking)
function gate(key, ms) {
  const now = S.offline ? -1 : performance.now(), last = S.gates[key];
  if (last != null && now >= 0 && now - last < ms) return false;
  S.gates[key] = now;
  return true;
}
function route(node, pan, echo) {
  const p = panNode(pan);
  if (p) { node.connect(p); node = p; }
  node.connect(S.sfxBus);
  if (echo > 0) { const g = S.ac.createGain(); g.gain.value = echo; node.connect(g); g.connect(S.sfxEcho.in); }
}
function envelope(g, t, vol, atk, dur, rel) {
  g.value = 0; // a new GainNode is 1.0 until its first event: never let a sample through at 1.0
  g.setValueAtTime(0, t);
  g.linearRampToValueAtTime(vol, t + atk);
  if (rel === 'lin') g.linearRampToValueAtTime(0, t + dur);
  else if (rel === 'sus') { g.setValueAtTime(vol, Math.max(t + atk, t + dur - 0.04)); g.linearRampToValueAtTime(0, t + dur); }
  else { g.exponentialRampToValueAtTime(0.0005, t + dur); g.setValueAtTime(0, t + dur + 0.005); }
}
// amplitude wobble (rasp / tremolo) inserted between src and env
function amStage(node, t, end, depth, rate) {
  const ac = S.ac, a = ac.createGain(), l = ac.createOscillator(), lg = ac.createGain();
  a.gain.value = 1 - depth / 2; lg.gain.value = depth / 2; l.frequency.value = rate;
  l.connect(lg); lg.connect(a.gain); node.connect(a); l.start(t); l.stop(end);
  return a;
}
function filt(node, o, t, dur) {
  const f = S.ac.createBiquadFilter();
  f.type = o.type || 'lowpass'; f.Q.value = o.q ?? 0.7;
  f.frequency.setValueAtTime(o.f, t);
  if (o.f1 && o.f1 !== o.f) f.frequency.exponentialRampToValueAtTime(o.f1, t + dur);
  node.connect(f);
  return f;
}

// one synthesized voice. fpath: [[dt, freq], ...] exponential pitch moves after the start.
function V(o) {
  if (!ready()) return;
  const ac = S.ac, t = nowT() + SFX_MARGIN + (o.at || 0), dur = o.dur ?? 0.1, end = t + dur + 0.03;
  const osc = ac.createOscillator();
  setWave(osc, o.w || 'pulse', o.duty ?? 0.25);
  const f = o.f;
  osc.frequency.setValueAtTime(f, t);
  if (o.fpath) { let tt = t; for (const [dt, fr] of o.fpath) { tt += dt; osc.frequency.exponentialRampToValueAtTime(Math.max(20, fr), tt); } }
  else if (o.f1 != null && o.f1 !== f) {
    if (o.glide === 'lin') osc.frequency.linearRampToValueAtTime(o.f1, t + dur);
    else osc.frequency.exponentialRampToValueAtTime(Math.max(20, o.f1), t + dur);
  }
  if (o.detune) osc.detune.value = o.detune;
  if (o.vib) {
    const l = ac.createOscillator(), lg = ac.createGain();
    l.frequency.value = o.vibRate || 6; lg.gain.value = o.vib;
    l.connect(lg); lg.connect(osc.detune); l.start(t); l.stop(end);
  }
  const src = S.probe ? probeSrc(t) : osc;
  let node = src;
  if (!S.probe && o.lp) node = filt(node, { type: 'lowpass', f: o.lp, f1: o.lp1, q: o.q }, t, dur);
  if (!S.probe && o.filt) node = filt(node, o.filt, t, dur);
  if (o.am) node = amStage(node, t, end, o.am, o.amRate || 30);
  const g = ac.createGain();
  envelope(g.gain, t, o.vol ?? 0.2, o.atk ?? 0.004, dur, o.rel);
  node.connect(g);
  route(g, o.pan, o.echo);
  if (!S.probe) osc.start(t);
  src.stop(end);
  S.stats.sfx++;
}
// filtered noise burst
function N(o) {
  if (!ready()) return;
  const ac = S.ac, t = nowT() + SFX_MARGIN + (o.at || 0), dur = o.dur ?? 0.1, end = t + dur + 0.03;
  const src = S.probe ? probeSrc(t) : noiseSrc(t, o.rate || 1);
  let node = S.probe ? src : filt(src, { type: o.type || 'bandpass', f: o.f ?? 2000, f1: o.f1, q: o.q ?? 1 }, t, dur);
  if (o.am) node = amStage(node, t, end, o.am, o.amRate || 20);
  const g = ac.createGain();
  envelope(g.gain, t, o.vol ?? 0.2, o.atk ?? 0.002, dur, o.rel);
  node.connect(g);
  route(g, o.pan, o.echo);
  src.stop(end);
  S.stats.sfx++;
}
// melody: list of [midi|null, steps]; each note is a V with the shared options
function mel(list, step, o = {}) {
  let at = o.at || 0;
  for (const [m, n = 1] of list) {
    if (m != null) V({ ...o, f: P(m + (o.tr || 0)), at, dur: (o.legato ?? 1.25) * n * step });
    at += n * step;
  }
}
// struck bell: inharmonic partials, long tail
function bell(m, at = 0, vol = 0.12, dur = 0.9, echo = 0.25, pan = 0) {
  const f = P(m);
  V({ w: 'sine', f, at, dur, vol, atk: 0.002, echo, pan });
  V({ w: 'sine', f: f * 2.756, at, dur: dur * 0.35, vol: vol * 0.35, atk: 0.002, echo, pan });
  V({ w: 'sine', f: f * 5.404, at, dur: dur * 0.15, vol: vol * 0.15, atk: 0.001, pan });
}
// briefly lower the music under a fanfare (EarthBound-style "item get")
function duck(level = 0.3, hold = 0.8) {
  if (!S || S.offline) return;
  const g = S.musicDuck.gain, t = S.ac.currentTime;
  g.cancelScheduledValues(t); g.setTargetAtTime(level, t, 0.03); g.setTargetAtTime(1, t + hold, 0.25);
}

// Text voice: one persistent, filtered pulse voice re-triggered per character (no allocation),
// soft at 20-30 blips/s. voicePitch ~0.5 (deep, round) .. ~1.75 (tiny, bright).
const TALK_STEPS = [0, 2, 0, -2, 3, 0, 5, -1];
function talkVoice() {
  if (S.talk) return S.talk;
  const ac = S.ac, o = ac.createOscillator(), lp = ac.createBiquadFilter(), g = ac.createGain();
  lp.type = 'lowpass'; lp.Q.value = 1.2; g.gain.value = 0;
  o.setPeriodicWave(pulseWave(0.5));
  if (S.probe) probeSrc(0).connect(g); else { o.connect(lp); lp.connect(g); o.start(); }
  route(g, 0, 0);
  return (S.talk = { o, lp, g: g.gain, duty: 0.5, i: 0, last: -1 });
}

// ---- SFX -----------------------------------------------------------------------
export const sfx = {
  // UI ------------------------------------------------------------------------
  blip(pitch = 1) {
    if (!ready() || !gate('blip', 18)) return;
    const f = 700 * pitch;
    V({ duty: 0.25, f, f1: f * 0.97, dur: 0.055, vol: 0.12, lp: 4200 });
  },
  cursor() {
    if (!ready() || !gate('cursor', 25)) return;
    V({ duty: 0.25, f: 1320, f1: 1250, dur: 0.035, vol: 0.12, lp: 5000 });
    V({ duty: 0.125, f: 2640, dur: 0.015, vol: 0.03 });
  },
  confirm() {
    V({ duty: 0.25, f: P(83), dur: 0.05, vol: 0.15, rel: 'sus' });
    V({ duty: 0.25, f: P(90), at: 0.05, dur: 0.13, vol: 0.15, echo: 0.12 });
  },
  cancel() {
    V({ duty: 0.5, f: P(76), dur: 0.05, vol: 0.13, lp: 2600, rel: 'sus' });
    V({ duty: 0.5, f: P(69), f1: P(67), at: 0.05, dur: 0.1, vol: 0.13, lp: 2200 });
  },
  buzz() {
    if (!ready() || !gate('buzz', 80)) return;
    V({ duty: 0.5, f: 98, dur: 0.2, vol: 0.18, lp: 1600, rel: 'sus', am: 0.6, amRate: 40 });
    V({ duty: 0.25, f: 104, dur: 0.2, vol: 0.12, lp: 1600, rel: 'sus' });
  },
  talk(voicePitch = 1) {
    if (!ready() || !gate('talk', 28)) return;
    const vp = clamp(+voicePitch || 1, 0.35, 2.2);
    const T = talkVoice(), t = nowT() + 0.008;
    const duty = vp < 0.8 ? 0.5 : vp < 1.3 ? 0.375 : 0.25; // deep voices rounder, small voices brighter
    // swapping the waveform mid-blip would be a discontinuity: only do it once the voice is silent
    if (duty !== T.duty && t - T.last > 0.09) { T.o.setPeriodicWave(pulseWave(duty)); T.duty = duty; }
    T.last = t;
    const f = 500 * vp * Math.pow(2, TALK_STEPS[T.i++ & 7] / 12 * 0.5) * rnd(0.985, 1.015);
    T.o.frequency.cancelScheduledValues(t);
    T.o.frequency.setValueAtTime(f * 1.06, t);
    T.o.frequency.exponentialRampToValueAtTime(f, t + 0.025);
    T.lp.frequency.setTargetAtTime(clamp(1700 * Math.sqrt(vp) + 500, 900, 3800), t, 0.004);
    const vol = 0.1 / Math.pow(Math.max(0.6, vp), 0.35); // equal-ish loudness across voices
    T.g.cancelScheduledValues(t);
    T.g.setTargetAtTime(vol, t, 0.002);
    T.g.setTargetAtTime(0, t + 0.026 + 0.01 / vp, 0.01);
    S.stats.sfx++;
  },
  phone() { // brrring... brrring
    for (const at of [0, 0.55]) {
      V({ duty: 0.25, f: 1320, at, dur: 0.42, vol: 0.09, am: 1, amRate: 22, rel: 'sus' });
      V({ duty: 0.5, f: 1660, at, dur: 0.42, vol: 0.06, am: 1, amRate: 22, rel: 'sus', lp: 4000 });
    }
  },
  save() { // gentle music-box chime
    duck(0.4, 0.9);
    [79, 84, 88, 91].forEach((m, i) => bell(m, i * 0.11, 0.1, 0.9, 0.3, (i - 1.5) * 0.25));
    mel([[67, 4]], 0.11, { w: 'tri', vol: 0.12 });
  },

  // world ---------------------------------------------------------------------
  door() { // "ka-chunk"
    N({ type: 'bandpass', f: 2200, q: 1.5, dur: 0.03, vol: 0.2 });
    V({ w: 'tri', f: 180, f1: 70, at: 0.045, dur: 0.16, vol: 0.32 });
    N({ type: 'lowpass', f: 900, f1: 180, at: 0.045, dur: 0.14, vol: 0.35 });
  },
  step() {
    if (!ready() || !gate('step', 45)) return;
    N({ type: 'bandpass', f: rnd(1300, 2100), q: 1.4, dur: 0.035, vol: 0.09 });
  },
  bump() {
    if (!ready() || !gate('bump', 140)) return;
    V({ w: 'tri', f: 150, f1: 72, dur: 0.09, vol: 0.28 });
    N({ type: 'lowpass', f: 420, dur: 0.05, vol: 0.14 });
  },
  open() { // present / chest
    N({ type: 'bandpass', f: 1100, q: 1, dur: 0.05, vol: 0.18 });
    mel([[60], [67], [72], [79, 2]], 0.045, { w: 'tri', vol: 0.18, at: 0.03 });
    V({ w: 'sine', f: P(96), at: 0.22, dur: 0.2, vol: 0.05, echo: 0.3, vib: 30, vibRate: 12 });
  },
  coin() {
    V({ duty: 0.25, f: P(83), dur: 0.07, vol: 0.14, rel: 'sus' });
    V({ duty: 0.25, f: P(88), at: 0.07, dur: 0.38, vol: 0.14, echo: 0.15 });
  },
  item() { // "you got it!" fanfare
    duck(0.25, 0.75);
    mel([[79], [83], [86], [91, 4]], 0.075, { duty: 0.25, vol: 0.15, echo: 0.2, legato: 1.1 });
    mel([[76], [79], [83], [88, 4]], 0.075, { duty: 0.125, vol: 0.07, pan: 0.3 });
    mel([[55, 3], [67, 4]], 0.075, { w: 'tri', vol: 0.2 });
    V({ w: 'sine', f: P(103), at: 0.3, dur: 0.3, vol: 0.04, echo: 0.4, vib: 40, vibRate: 14 });
  },
  levelup() {
    duck(0.2, 1.2);
    mel([[72], [76], [79], [84], [79], [84], [88, 8]], 0.07, { duty: 0.25, vol: 0.15, echo: 0.2, legato: 1.05, vib: 0 });
    V({ duty: 0.25, f: P(88), at: 0.42, dur: 0.6, vol: 0.06, vib: 25, vibRate: 6, echo: 0.2 }); // held shimmer
    mel([[64], [67], [72], [76], [72], [76], [79, 8]], 0.07, { duty: 0.125, vol: 0.07, pan: -0.3 });
    mel([[48, 3], [55, 3], [60, 8]], 0.07, { w: 'tri', vol: 0.22 });
    N({ type: 'highpass', f: 6000, at: 0.42, dur: 0.5, vol: 0.05, echo: 0.3 });
  },
  friend() { // a new pal joins
    duck(0.2, 1.4);
    mel([[76], [79], [84, 2], [83], [79], [81], [84, 5]], 0.1, { duty: 0.5, vol: 0.12, lp: 3500, echo: 0.25, vib: 18, vibRate: 5.5, legato: 1.1 });
    mel([[72], [76], [79, 2], [79], [76], [77], [79, 5]], 0.1, { w: 'tri', vol: 0.12, pan: 0.25 });
    mel([[48, 4], [53, 3], [48, 5]], 0.1, { w: 'tri', vol: 0.18, tr: 0 });
    [96, 100, 103].forEach((m, i) => bell(m, 0.85 + i * 0.07, 0.04, 0.6, 0.4, 0.4));
  },
  honk() { // goose: HONK-honk
    for (const [at, k] of [[0, 1], [0.24, 0.9]]) {
      const path = [[0.03, 400 * k], [0.13, 300 * k]];
      V({ w: 'saw', f: 320 * k, fpath: path, at, dur: 0.17, vol: 0.2, filt: { type: 'bandpass', f: 1150, q: 2.2 }, am: 0.55, amRate: 34, rel: 'sus' });
      V({ duty: 0.5, f: 322 * k, fpath: path, at, dur: 0.17, vol: 0.07, lp: 1800, rel: 'sus' });
      N({ type: 'bandpass', f: 1600, q: 2, at, dur: 0.12, vol: 0.04 });
    }
  },
  run() { // scurry away
    [0, 1, 2, 3, 4, 5].forEach(i => V({ duty: 0.25, f: P(72 + (i & 1) * 5 + i * 2), at: i * 0.035, dur: 0.03, vol: 0.09, pan: (i & 1) ? 0.3 : -0.3 }));
    N({ type: 'bandpass', f: 900, f1: 4200, q: 1.2, dur: 0.28, vol: 0.14, atk: 0.06, rel: 'lin' });
  },

  // battle --------------------------------------------------------------------
  encounter() { // the swirl
    V({ duty: 0.25, f: P(96), dur: 0.06, vol: 0.12 });
    V({ duty: 0.125, f: 1800, f1: 200, at: 0.04, dur: 0.85, vol: 0.13, vib: 320, vibRate: 13, echo: 0.25, pan: -0.25 });
    V({ duty: 0.5, f: 1200, f1: 140, at: 0.09, dur: 0.8, vol: 0.08, vib: 260, vibRate: 10, lp: 2600, pan: 0.25 });
    N({ type: 'bandpass', f: 300, f1: 4200, q: 3, at: 0.02, dur: 0.45, vol: 0.18, atk: 0.2, rel: 'lin', pan: -0.5, am: 0.5, amRate: 11 });
    N({ type: 'bandpass', f: 4200, f1: 220, q: 3, at: 0.42, dur: 0.5, vol: 0.18, atk: 0.04, pan: 0.5, am: 0.5, amRate: 9 });
  },
  boss() { // something BIG
    V({ w: 'saw', f: 55, dur: 1.3, vol: 0.18, lp: 520, vib: 18, vibRate: 4, rel: 'lin' });
    for (let i = 0; i < 4; i++) {
      V({ duty: 0.5, f: P(43), at: i * 0.26, dur: 0.22, vol: 0.2, lp: 1500 });
      V({ duty: 0.5, f: P(49), at: i * 0.26, dur: 0.22, vol: 0.13, lp: 1500 });
    }
    N({ type: 'lowpass', f: 160, dur: 1.3, vol: 0.32, atk: 0.2, rel: 'lin', am: 0.4, amRate: 7 });
  },
  hit() {
    N({ type: 'bandpass', f: 2600, f1: 520, q: 0.9, dur: 0.14, vol: 0.34 });
    V({ duty: 0.5, f: 330, f1: 70, dur: 0.13, vol: 0.28, lp: 2200 });
  },
  smash() { // SMAAAASH!!
    V({ w: 'sine', f: 190, f1: 36, dur: 0.5, vol: 0.75 });                           // sub thump
    N({ type: 'lowpass', f: 8000, f1: 280, q: 0.5, dur: 0.65, vol: 0.5, atk: 0.006, echo: 0.25 }); // crash body
    N({ type: 'bandpass', f: 3200, f1: 1100, q: 2, dur: 0.22, vol: 0.3 });           // crunch
    V({ duty: 0.5, f: 640, f1: 52, dur: 0.32, vol: 0.22, lp: 3200 });
    V({ duty: 0.125, f: 1760, at: 0.02, dur: 0.55, vol: 0.05, vib: 18, vibRate: 28, echo: 0.35, pan: -0.3 }); // ring
    V({ duty: 0.125, f: 2349, at: 0.02, dur: 0.45, vol: 0.04, vib: 22, vibRate: 31, echo: 0.35, pan: 0.3 });
  },
  miss() { // whiff
    N({ type: 'bandpass', f: 700, f1: 2800, q: 1.6, dur: 0.18, vol: 0.2, atk: 0.05, rel: 'lin' });
    V({ w: 'tri', f: 900, f1: 420, at: 0.03, dur: 0.16, vol: 0.13 });
  },
  hurt() { // party member takes damage
    V({ duty: 0.5, f: 460, f1: 110, dur: 0.17, vol: 0.26, lp: 2400, vib: 60, vibRate: 40 });
    N({ type: 'bandpass', f: 900, f1: 300, dur: 0.1, vol: 0.32 });
  },
  heal() {
    mel([[72], [76], [79], [84], [88], [91, 3]], 0.045, { w: 'tri', vol: 0.16, echo: 0.15 });
    V({ w: 'sine', f: P(96), f1: P(100), at: 0.26, dur: 0.35, vol: 0.05, vib: 25, vibRate: 9, echo: 0.3 });
  },
  pp() { // PSI points restored
    mel([[79], [86], [91], [98], [91], [98, 3]], 0.04, { duty: 0.125, vol: 0.12, echo: 0.3, vib: 20, vibRate: 10 });
  },
  psi() {
    for (let i = 0; i < 12; i++) V({ duty: 0.125, f: P(72 + i * 2), at: i * 0.03, dur: 0.09, vol: 0.08, echo: 0.25, pan: (i & 1) ? 0.4 : -0.4 });
    V({ w: 'sine', f: 400, f1: 2400, dur: 0.42, vol: 0.08, vib: 80, vibRate: 18, echo: 0.3 });
  },
  status() { // woozy / poisoned / etc.
    V({ w: 'tri', f: 660, f1: 330, dur: 0.36, vol: 0.2, vib: 120, vibRate: 9 });
    V({ w: 'tri', f: 680, f1: 320, at: 0.06, dur: 0.36, vol: 0.12, vib: 120, vibRate: 7, pan: 0.3 });
  },
  defeat() { // enemy vanishes
    V({ duty: 0.25, f: 400, f1: 1700, dur: 0.24, vol: 0.13 });
    N({ type: 'highpass', f: 5000, at: 0.08, dur: 0.4, vol: 0.07, echo: 0.2 });
    mel([[84], [91, 2]], 0.07, { w: 'tri', vol: 0.1, at: 0.2 });
  },
  win() { // da-da-da DAAA
    duck(0.25, 0.9);
    mel([[79], [79], [79], [84, 6]], 0.08, { duty: 0.25, vol: 0.14, echo: 0.2, legato: 1 });
    mel([[76], [76], [76], [79, 6]], 0.08, { duty: 0.125, vol: 0.07, pan: 0.3, legato: 1 });
    mel([[48], [48], [48], [60, 6]], 0.08, { w: 'tri', vol: 0.2, legato: 1 });
  },

  // new -----------------------------------------------------------------------
  quack(pitch = 1) {
    if (!ready() || !gate('quack', 60)) return;
    const k = pitch, path = [[0.02, 640 * k], [0.1, 430 * k]];
    V({ w: 'saw', f: 560 * k, fpath: path, dur: 0.13, vol: 0.18, filt: { type: 'bandpass', f: 1300, q: 3 }, am: 0.5, amRate: 55, rel: 'sus' });
    V({ duty: 0.5, f: 560 * k, fpath: path, dur: 0.12, vol: 0.06, lp: 2000, rel: 'sus' });
  },
  squeak(pitch = 1) {
    if (!ready() || !gate('squeak', 50)) return;
    V({ w: 'sine', f: 2200 * pitch, fpath: [[0.03, 3100 * pitch], [0.06, 2600 * pitch]], dur: 0.09, vol: 0.12, vib: 40, vibRate: 30, atk: 0.01 });
  },
  chitter(count = 7) {
    for (let i = 0; i < count; i++) {
      const at = i * 0.032 + rnd(0, 0.008), f = rnd(2600, 3800);
      V({ duty: 0.125, f, f1: f * 0.85, at, dur: 0.025, vol: 0.07 });
      N({ type: 'highpass', f: 4000, at, dur: 0.012, vol: 0.04 });
    }
  },
  gnome() { // ceramic tink + a gruff "hrm-HMM"
    V({ w: 'sine', f: 2093, dur: 0.12, vol: 0.05 });
    V({ duty: 0.5, f: 110, fpath: [[0.08, 123], [0.1, 104]], at: 0.05, dur: 0.18, vol: 0.15, filt: { type: 'lowpass', f: 500, f1: 900, q: 4 }, am: 0.3, amRate: 18, rel: 'sus' });
    V({ duty: 0.5, f: 98, fpath: [[0.1, 131], [0.16, 116]], at: 0.28, dur: 0.26, vol: 0.16, filt: { type: 'lowpass', f: 450, f1: 1100, q: 4 }, am: 0.3, amRate: 16, rel: 'sus' });
  },
  typewriter(bell = false) {
    if (!ready()) return;
    if (gate('typewriter', 25)) {
      N({ type: 'highpass', f: 2500, dur: 0.018, vol: 0.18 });
      N({ type: 'bandpass', f: rnd(500, 700), at: 0.004, dur: 0.04, vol: 0.14 });
      V({ duty: 0.125, f: rnd(1600, 2000), dur: 0.012, vol: 0.05 });
    }
    if (bell) bell_(100, 0.05);
  },
  stamp() { // ka-THUNK
    N({ type: 'highpass', f: 3000, dur: 0.02, vol: 0.1 });
    V({ w: 'sine', f: 140, f1: 45, at: 0.03, dur: 0.2, vol: 0.55 });
    N({ type: 'lowpass', f: 600, f1: 150, at: 0.03, dur: 0.15, vol: 0.38 });
    N({ type: 'bandpass', f: 2000, at: 0.08, dur: 0.05, vol: 0.05 });
  },
  elevator(arrive = true) {
    if (arrive) { bell(88, 0, 0.13, 1.4, 0.3); return; } // ding!
    V({ w: 'sine', f: 82, f1: 98, dur: 1.6, vol: 0.18, atk: 0.3, rel: 'lin', am: 0.15, amRate: 6 });
    N({ type: 'lowpass', f: 220, dur: 1.6, vol: 0.1, atk: 0.3, rel: 'lin' });
  },
  splash() {
    N({ type: 'bandpass', f: 1800, f1: 400, q: 0.8, dur: 0.36, vol: 0.33, atk: 0.008 });
    N({ type: 'highpass', f: 3200, at: 0.02, dur: 0.25, vol: 0.1 });
    for (let i = 0; i < 4; i++) { const f = rnd(500, 900); V({ w: 'sine', f, f1: f * 2, at: 0.1 + i * 0.05 + rnd(0, 0.02), dur: 0.05, vol: 0.07 }); }
  },
  rumble(dur = 1.2) {
    N({ type: 'lowpass', f: 160, q: 1, dur, vol: 0.45, atk: 0.12, rel: 'lin', am: 0.5, amRate: 7 });
    V({ w: 'sine', f: 42, f1: 36, dur, vol: 0.3, atk: 0.1, rel: 'lin', am: 0.4, amRate: 9 });
  },
  sparkle() {
    const scale = [96, 98, 100, 103, 105, 108];
    for (let i = 0; i < 6; i++) V({ w: i & 1 ? 'sine' : 'tri', f: P(scale[(Math.random() * 6) | 0]), at: i * 0.05, dur: 0.18, vol: 0.1, echo: 0.35, pan: rnd(-0.5, 0.5) });
  },
  poof() {
    N({ type: 'lowpass', f: 3500, f1: 250, q: 0.7, dur: 0.3, vol: 0.35, atk: 0.01 });
    V({ w: 'tri', f: 300, f1: 900, dur: 0.06, vol: 0.1 });
  },
  heartbeat() { // lub-dub
    V({ w: 'sine', f: 70, f1: 42, dur: 0.13, vol: 0.42 });
    N({ type: 'lowpass', f: 120, dur: 0.08, vol: 0.2 });
    V({ w: 'sine', f: 62, f1: 40, at: 0.22, dur: 0.11, vol: 0.3 });
  },
  hum(dur = 1) { // low warm drone (underground roots): slow swell, gentle beating
    if (!ready() || !gate('hum', 250)) return;
    const atk = Math.min(0.3, dur * 0.3);
    V({ w: 'sine', f: 55, dur, vol: 0.2, atk, rel: 'lin', am: 0.25, amRate: 2.5 });
    V({ w: 'tri', f: 110.6, dur, vol: 0.07, atk, rel: 'lin', lp: 400, echo: 0.2 });
    V({ w: 'sine', f: 164.5, dur: dur * 0.9, vol: 0.03, atk: atk * 1.5, rel: 'lin', vib: 8, vibRate: 0.7, echo: 0.3 });
  },
  whoosh() { // kite / air swoosh: filtered noise sweeping up then away
    if (!ready() || !gate('whoosh', 80)) return;
    N({ type: 'bandpass', f: 450, f1: 2400, q: 1.3, dur: 0.16, vol: 0.3, atk: 0.09, rel: 'lin', pan: -0.3 });
    N({ type: 'bandpass', f: 2400, f1: 600, q: 1.3, at: 0.15, dur: 0.2, vol: 0.24, atk: 0.01, pan: 0.3 });
  },
};
const bell_ = (m, at) => bell(m, at, 0.08, 0.7, 0.2);

// ---- diagnostics (tools/sfxtest) ------------------------------------------------
export function audioStats() {
  if (!S) return { ready: false, pending: !!pendingTrack };
  const T = S.cur;
  return {
    ready: true, state: S.ac.state, time: +S.ac.currentTime.toFixed(3), sampleRate: S.ac.sampleRate,
    hiddenSuspended, timer: !!timer, ...S.stats,
    track: T ? { tempo: T.song.tempo, beats: T.len, voices: T.voices.length, finished: T.finished,
      pass: Math.max(0, ...T.voices.map(v => v.pass)), loopStart: T.loopStart } : null,
  };
}

// Render something offline and measure it. fn(at, { ac, out }) runs against a private graph:
//   at(sec, cb) runs cb as if called `sec` seconds into the render (music already queued up to then),
//   ac/out are the offline context and its sfx bus (for raw-node experiments).
// The live context, current track and audio.current are untouched. Nothing is audible.
// Result includes `clicks`: times (s) of sample discontinuities (spikes in the 2nd difference that
// stand far above the local average), and `dc`: mean sample value.
export async function renderOffline(fn, seconds = 2, sampleRate = 44100, preroll = 0.5, opts = {}) {
  const OAC = window.OfflineAudioContext || window.webkitOfflineAudioContext;
  const oac = new OAC(2, Math.ceil((seconds + preroll) * sampleRate), sampleRate);
  const saved = { S, pendingTrack, current: audio.current };
  S = buildGraph(oac, true, !!opts.probe);
  S.pre = preroll;
  const G = S;
  const at = (sec, cb) => {
    const t = preroll + sec;
    if (G.cur) schedule(t + LOOKAHEAD); // what the live timer would have queued by then
    const p = G.pre; G.pre = t;
    try { cb(); } finally { G.pre = p; }
  };
  try {
    fn(at, { ac: oac, out: G.sfxBus });
    if (S.cur) schedule(preroll + seconds + 0.5);
  } finally { S = saved.S; pendingTrack = saved.pendingTrack; audio.current = saved.current; }
  const buf = await oac.startRendering();
  let peak = 0, sum = 0, dcSum = 0, onset = -1, tail = -1, clipped = 0;
  const L = buf.getChannelData(0), R = buf.getChannelData(1), i0 = Math.floor(preroll * sampleRate);
  for (let i = i0; i < L.length; i++) {
    const a = Math.max(Math.abs(L[i]), Math.abs(R[i]));
    if (a > peak) peak = a;
    if (a >= 0.999) clipped++;
    sum += L[i] * L[i] + R[i] * R[i];
    dcSum += L[i] + R[i];
    if (a > 0.002) { if (onset < 0) onset = i - i0; tail = i - i0; }
  }
  const db = x => x > 0 ? +(20 * Math.log10(x)).toFixed(1) : -Infinity;
  const n = L.length - i0;
  return {
    peak: +peak.toFixed(3), peakDb: db(peak), rmsDb: db(Math.sqrt(sum / (2 * n))), clipped,
    onset: onset < 0 ? null : +(onset / sampleRate).toFixed(3), end: tail < 0 ? null : +(tail / sampleRate).toFixed(3),
    dc: +(dcSum / (2 * n)).toExponential(1), clicks: opts.probe ? findJumps(buf, i0, opts.jump) : findClicks(buf, i0),
    stats: { ...G.stats }, buffer: buf,
  };
}

// Probe-mode scan: the output IS the summed gain envelopes, so any one-sample step bigger than
// `thr` is an abrupt gain change (or a source stopped before its release finished).
// 0.003 ~= a 0.2-level voice rising in under ~0.6ms.
function findJumps(buf, i0, thr = 0.003) {
  const sr = buf.sampleRate, hits = [];
  for (let c = 0; c < buf.numberOfChannels; c++) {
    const x = buf.getChannelData(c);
    for (let i = Math.max(1, i0); i < x.length; i++) {
      const d = Math.abs(x[i] - x[i - 1]);
      if (d > thr) hits.push([(i - i0) / sr, d]);
    }
  }
  hits.sort((p, q) => p[0] - q[0]);
  const out = [];
  for (const [h, d] of hits) if (!out.length || h - out[out.length - 1][0] > 0.005) out.push([+h.toFixed(4), +d.toFixed(4)]);
  return out;
}

// Discontinuity scan (full mode): |x[i+1] - 2x[i] + x[i-1]| compared with the LARGEST such value in
// the surrounding +-26ms (skipping +-1.5ms around i). Periodic waveform features (triangle corners,
// pulse edges) recur inside that window and match it; a real pop stands far above everything nearby.
// Block maxima keep it O(n). Returns times in seconds. Envelope-level problems: use opts.probe.
function findClicks(buf, i0, minAbs = 0.003, ratio = 4) {
  const sr = buf.sampleRate, B = 64, K = Math.ceil(0.026 * sr / B), hits = [];
  for (let c = 0; c < buf.numberOfChannels; c++) {
    const x = buf.getChannelData(c), n = x.length, nb = Math.ceil(n / B), bm = new Float32Array(nb);
    const e2 = i => Math.abs(x[i + 1] - 2 * x[i] + x[i - 1]);
    for (let i = 1; i < n - 1; i++) { const e = e2(i), j = (i / B) | 0; if (e > bm[j]) bm[j] = e; }
    for (let i = Math.max(1, i0); i < n - 1; i++) {
      const e = e2(i);
      if (e < minAbs) continue;
      const j = (i / B) | 0;
      let ref = 0;
      for (let k = j - K; k <= j + K; k++) if (k >= 0 && k < nb && (k < j - 1 || k > j + 1) && bm[k] > ref) ref = bm[k];
      if (e > ratio * ref) hits.push((i - i0) / sr);
    }
  }
  hits.sort((p, q) => p - q);
  const out = [];
  for (const h of hits) if (!out.length || h - out[out.length - 1] > 0.005) out.push(+h.toFixed(4));
  return out;
}

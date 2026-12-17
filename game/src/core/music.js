// Park Friends — original chiptune soundtrack for core/audio.js playMusic().
//
// How this file is built:
//  * Melodies are hand-written MML, one bar per '|' (the compiler ignores '|'). Every melody bar
//    starts with an explicit octave so bars can be reused and reordered safely.
//  * Bass, harmony and drum parts are generated from a chord chart by the small helpers below,
//    so the accompaniment always agrees with the melody's harmony.
//  * Every channel of a song has the same length in beats (checked by a verify script), so loops
//    line up. `meter` (beats per bar) is informational; the engine only needs tempo + beats.
// Everything here is plain data + pure string functions, so it ports directly to Swift.

// ---- helpers ---------------------------------------------------------------
const PCN = ['c', 'c+', 'd', 'd+', 'e', 'f', 'f+', 'g', 'g+', 'a', 'a+', 'b'];
const LETTER = { C: 0, D: 2, E: 4, F: 5, G: 7, A: 9, B: 11 };
const QUAL = {
  '': [0, 4, 7], m: [0, 3, 7], '7': [0, 4, 7, 10], maj7: [0, 4, 7, 11], m7: [0, 3, 7, 10],
  dim: [0, 3, 6], dim7: [0, 3, 6, 9], m7b5: [0, 3, 6, 10], sus4: [0, 5, 7], sus2: [0, 2, 7],
  aug: [0, 4, 8], '6': [0, 4, 7, 9], m6: [0, 3, 7, 9],
};
const pc = (letter, acc) => (LETTER[letter] + (acc === '#' ? 1 : acc === 'b' ? -1 : 0) + 12) % 12;

function parseChord(sym) {
  const [main, slash] = sym.split('/');
  const m = /^([A-G])([#b]?)(.*)$/.exec(main);
  if (!m || !QUAL[m[3]]) throw new Error('music.js: bad chord ' + sym);
  const root = pc(m[1], m[2]);
  let bass = root;
  if (slash) { const s = /^([A-G])([#b]?)$/.exec(slash); bass = pc(s[1], s[2]); }
  return { root, iv: QUAL[m[3]], bass };
}

const DUR = [[4, '1'], [3, '2.'], [2, '2'], [1.5, '4.'], [1, '4'], [0.75, '8.'], [0.5, '8'], [0.25, '16'], [0.125, '32']];
function lenToks(beats) {
  const out = [];
  let rest = beats;
  while (rest > 1e-6) {
    const d = DUR.find(([v]) => v <= rest + 1e-6);
    if (!d) throw new Error('music.js: unrepresentable length ' + beats);
    out.push(d[1]); rest -= d[0];
  }
  return out;
}
function tok(m, beats) {
  const t = lenToks(beats);
  if (m == null) return t.map(x => 'r' + x).join(' ');
  return `o${Math.floor(m / 12) - 1}${PCN[m % 12]}${t.join('&')}`;
}

// "C | Am F | G7" -> segments with spans (chords in a bar share it evenly)
function parseChart(str, meter) {
  return str.split('|').map(b => {
    const syms = b.trim().split(/\s+/);
    return syms.map(s => ({ c: parseChord(s), span: meter / syms.length }));
  });
}

// Render a part from sections: [[chart, patternFn], ...]. patternFn(chord, span, nextChord) -> [[midi|null, beats], ...]
function part(meter, sections, voice) {
  const bars = [], fns = [];
  for (const [chart, fn] of sections) for (const bar of parseChart(chart, meter)) { bars.push(bar); fns.push(fn); }
  const segs = bars.flat();
  let k = 0;
  return bars.map((bar, bi) => bar.map(seg => {
    const nx = segs[(k + 1) % segs.length]; k++;
    const steps = fns[bi](voice(seg.c), seg.span, voice(nx.c));
    const sum = steps.reduce((a, s) => a + s[1], 0);
    if (Math.abs(sum - seg.span) > 1e-6) throw new Error(`music.js: pattern length ${sum} != ${seg.span}`);
    return steps.map(([m, b]) => tok(m, b)).join(' ');
  }).join(' ')).join(' | ');
}

// Bass voicing: root placed E2..D#3 (good triangle range), with chord tones above it.
const bassVoice = lo => c => {
  const R = lo + ((c.bass - lo) % 12 + 12) % 12;
  const rel = i => R + ((c.root + i - c.bass) % 12 + 12) % 12;
  const F = rel(c.iv[2]);
  return { R, T: rel(c.iv[1]), F, S: c.iv[3] != null ? rel(c.iv[3]) : R + 12, O: R + 12, Fl: F - 12 >= 36 ? F - 12 : F };
};
// Harmony voicing: root-position chord tones from `base`, plus the octave.
const harmVoice = base => c => {
  const r = base + ((c.root - base) % 12 + 12) % 12;
  const t = c.iv.map(i => r + i); t.push(r + 12);
  return t;
};
const perBeat = (s, f) => { const out = []; for (let i = 0; i < s; i++) out.push(...f(i)); return out; };
const per2 = (s, f) => { const out = []; for (let i = 0; i < s / 2; i++) out.push(...f(i)); return out; };

const B = {
  whole: (b, s) => [[b.R, s]],
  halves: (b, s) => s >= 4 ? [[b.R, 2], [b.F, s - 2]] : [[b.R, s]],
  bounce: (b, s) => perBeat(s, i => [[i % 2 ? b.Fl : b.R, 1]]),
  drive: (b, s) => perBeat(s, i => [[b.R, 0.5], [i % 2 ? b.O : b.R, 0.5]]),
  octave: (b, s) => perBeat(s, () => [[b.R, 0.5], [b.O, 0.5]]),
  bossa: (b, s) => s === 4 ? [[b.R, 1.5], [b.F, 0.5], [b.F, 1.5], [b.R, 0.5]] : s === 2 ? [[b.R, 1.5], [b.F, 0.5]] : [[b.R, s]],
  walk: (b, s, n) => {
    const ap = n.R - 1 !== b.F ? n.R - 1 : n.R + 1; // chromatic lead-in from below
    if (s === 4) return [[b.R, 1], [b.T, 1], [b.F, 1], [ap, 1]];
    if (s === 3) return [[b.R, 1], [b.T, 1], [b.F, 1]];
    if (s === 2) return [[b.R, 1], [ap, 1]];
    return [[b.R, s]];
  },
  funk: (b, s) => s === 4
    ? [[b.R, 0.75], [b.R, 0.25], [b.O, 0.5], [null, 0.5], [b.R, 0.5], [b.S, 0.5], [b.F, 0.5], [b.O, 0.5]]
    : per2(s, () => [[b.R, 0.75], [b.R, 0.25], [b.O, 0.5], [b.F, 0.5]]),
  gallop: (b, s) => perBeat(s, i => i % 4 === 3 ? [[b.O, 0.5], [b.F, 0.25], [b.R, 0.25]] : [[b.R, 0.5], [b.R, 0.25], [b.R, 0.25]]),
  riff: (b, s) => s === 4
    ? [[b.R, 0.5], [b.R, 0.5], [b.O, 0.5], [b.R, 0.5], [b.R + 3, 0.5], [b.R, 0.5], [b.R + 6, 0.5], [b.R + 5, 0.5]]
    : per2(s, () => [[b.R, 0.5], [b.R, 0.5], [b.O, 0.5], [b.R + 3, 0.5]]),
  sneak: (b, s) => per2(s, i => i % 2 === 0 ? [[b.R, 0.5], [null, 0.5], [b.R + 3, 0.5], [null, 0.5]] : [[b.R + 6, 0.5], [null, 0.5], [b.R + 7, 0.5], [null, 0.5]]),
};

const H = {
  arp: (step, idx) => (t, s) => { const out = [], n = Math.round(s / step); for (let i = 0; i < n; i++) out.push([t[idx[i % idx.length] % t.length], step]); return out; },
  offbeat: (t, s) => perBeat(s, i => [[null, 0.5], [t[1 + (i % 2)], 0.5]]),
  charleston: (t, s) => {
    const g3 = t[1], g7 = t.length > 4 ? t[3] : t[2];
    if (s === 4) return [[g3, 1.5], [g7, 0.5], [null, 2]];
    if (s === 2) return [[null, 0.5], [g3, 1], [null, 0.5]];
    return [[null, s]];
  },
  waltz: (t, s) => s === 3 ? [[null, 1], [t[1], 1], [t[2], 1]] : [[null, s]],
  stab: (t, s) => per2(s, i => i % 2 === 0
    ? [[null, 0.25], [t[1], 0.25], [null, 0.5], [t[2], 0.5], [null, 0.5]]
    : [[null, 0.5], [t[3], 0.25], [null, 0.25], [t[1], 0.5], [null, 0.5]]),
};

// Drum loop: n bars of `main` (or `alt` on odd bars), `first` on the first bar of every
// `every`-bar phrase, `fill` on its last bar. Each bar resets the volume to v12.
function drums(n, { main, alt, fill, first, every = 8 }) {
  const out = [];
  for (let k = 0; k < n; k++) {
    let p = alt && k % 2 ? alt : main;
    if (first && k % every === 0) p = first;
    if (fill && k % every === every - 1) p = fill;
    out.push('v12 ' + p);
  }
  return out.join(' | ');
}
const rep = (n, s) => Array(n).fill(s).join(' | ');
const bars = (...b) => b.join(' | ');
const lead = (mml, o = {}) => ({ wave: 'pulse', duty: 0.25, vol: 0.5, vib: 1, gate: 0.92, mml, ...o });
const bass = (mml, o = {}) => ({ wave: 'tri', vol: 0.6, gate: 0.85, mml, ...o });
const harm = (mml, o = {}) => ({ wave: 'pulse', duty: 0.125, vol: 0.28, gate: 0.6, decay: 0.12, mml, ...o });
const kit = (mml, o = {}) => ({ wave: 'noise', vol: 0.45, mml, ...o });
const BV = bassVoice(40);

// ---- TITLE: a little waltz — warm, whimsical, a touch melancholy (F major, 3/4) -----------
const titleChart = {
  A: 'F | C/E | Dm | Am | Bb | F/A | Gm7 | C7 | F | C/E | Dm | Bbmaj7 | Bbm | F/A | Gm7 | C7',
  B: 'Dm | Bb | F | C | Dm | Bb | Gm7 | C7',
};
const titleMel = bars(
  'o4 a4 > c4 f4', 'o5 e4. d8 c4', 'o5 d4 < a4 f4', 'o4 e2.',
  'o4 f4 b-4 > d4', 'o5 c2 < a4', 'o4 b-4 a4 g4', 'o4 e4 g4 b-4',
  'o4 a4 > c4 f4', 'o5 g4. f8 e4', 'o5 f4 d4 < a4', 'o4 a4 b-4 > d4',
  'o5 d-2 c4', 'o5 c4 < a4 f4', 'o4 g4 a4 b-4', 'o4 g2 e4',
  'o4 a4 > d4 f4', 'o5 f4. e-8 d4', 'o5 c2 < a4', 'o4 g2.',
  'o4 a4 > d4 f4', 'o5 g4. f8 d4', 'o5 f4 d4 < b-4', 'o4 b-4. a8 g4',
);
const title = {
  tempo: 104, loop: true, meter: 3, ch: [
    lead(titleMel, { duty: 0.5, vol: 0.46, vib: 1.2 }),
    harm(part(3, [[titleChart.A, H.waltz], [titleChart.B, H.arp(0.5, [0, 1, 2, 3, 2, 1])]], harmVoice(57)), { vol: 0.24 }),
    bass(part(3, [[titleChart.A, B.whole], [titleChart.B, B.walk]], BV), { vol: 0.55 }),
    { wave: 'sine', vol: 0.14, transpose: 12, decay: 0.2, gate: 0.7, mml: titleMel }, // music-box double
  ],
};

// ---- PARK: Bellwether Park by day — sunny, bouncy, a little goofy (G major) ----------------
const parkChart = {
  A: 'G | C | G | D | Em | C | A7 | D7',
  A2: 'G | C | G | D | Em | C | D7 | G',
  B: 'C | Cm | Bm | E7 | Am | D7 | G | D7',
};
const pk = {
  1: 'o5 d8 d8 b4 a8 g8 r8 d8', 2: 'o5 e8 e8 > c4 < b8 a8 r8 e8', 3: 'o5 d8 b8 r8 g8 a8 b8 > d4',
  4: 'o6 c8 < b8 a4 f+4 r4', 5: 'o5 e8 e8 g4 f+8 e8 r8 < b8', 6: 'o5 c8 e8 r8 c8 g4 e4',
  7: 'o5 c+8 e8 a8 g8 r8 e8 c+8 < a8', 8: 'o5 d4. c8 < a4 f+4',
  15: 'o5 a8 f+8 d8 f+8 a8 > c8 < b8 a8', 16: 'o5 g4 r8 d8 g4 r4',
  17: 'o5 e4. g8 e4 c4', 18: 'o5 e-4. g8 e-4 c4', 19: 'o5 d4 f+8 e8 d4 < b4', 20: 'o4 g+4 b4 > d4 e4',
  21: 'o5 c4. e8 a4 g4', 22: 'o5 f+4 e8 d8 c4 < a4', 23: 'o4 b8 > c8 d8 e8 d4 < b4', 24: 'o4 a8 r8 a8 r8 a8 b8 > c8 c+8',
};
const pkA2 = [pk[1], pk[2], pk[3], pk[4], pk[5], pk[6], pk[15], pk[16]];
const park = {
  tempo: 140, loop: true, meter: 4, ch: [
    lead(bars(pk[1], pk[2], pk[3], pk[4], pk[5], pk[6], pk[7], pk[8], ...pkA2,
      pk[17], pk[18], pk[19], pk[20], pk[21], pk[22], pk[23], pk[24], ...pkA2), { vol: 0.5, vib: 0.8 }),
    harm(part(4, [[parkChart.A, H.offbeat], [parkChart.A2, H.offbeat], [parkChart.B, H.arp(0.5, [0, 1, 2, 3])], [parkChart.A2, H.offbeat]], harmVoice(60)),
      { duty: 0.5, vol: 0.24, gate: 0.45 }),
    bass(part(4, [[parkChart.A, B.bounce], [parkChart.A2, B.bounce], [parkChart.B, B.walk], [parkChart.A2, B.bounce]], BV), { gate: 0.7 }),
    kit(drums(32, {
      main: 'k8 h8 s8 h8 k8 k8 s8 h8', first: 'x8 h8 s8 h8 k8 k8 s8 h8',
      fill: 'k8 h8 s8 h8 s16 s16 s16 s16 t8 t8',
    })),
  ],
};

// ---- SUBURB: Green Shire — pleasant HOA muzak that is slightly too perfect (F major, bossa) --
const subChart = {
  A: 'Fmaj7 | Am7 | Bbmaj7 | C7 | Fmaj7 | Am7 | Bbmaj7 | Bbm6',
  A2: 'Fmaj7 | Dm7 | Gm7 | C7 | Am7 | Dm7 | Gm7 | C7',
  B: 'Bbmaj7 | Bbmaj7 | Am7 | Am7 | Gm7 | C7 | Gbmaj7 | C7',
  A3: 'Fmaj7 | Am7 | Bbmaj7 | C7 | Dm7 | Gm7 | Bbm6 | C7',
};
const sb = {
  1: 'o5 c4 f4 a4 g8 f8', 2: 'o5 e2. r4', 3: 'o5 d4 f4 a4 g8 f8', 4: 'o5 g2 e4 c4',
  5: 'o5 c4 f4 a4 > c8 < a8', 6: 'o5 g2. r4', 7: 'o5 f4 e4 d4 c4', 8: 'o5 d-2. r4',
  9: 'o5 c4 a4 > c4 < a4', 10: 'o5 g4 f4 d4 c4', 11: 'o5 b-2 a4 g4', 12: 'o5 e2. f+4',
  13: 'o5 g2 e4 c4', 14: 'o5 f4 a4 > c4 < a4', 15: 'o5 g4 f4 d4 < b-4', 16: 'o5 c2. r4',
  17: 'o5 d4. f8 a2', 18: 'o5 a4 g4 f2', 19: 'o5 e4. g8 > c2', 20: 'o5 b4 a4 g4 e4',
  21: 'o5 d4. f8 b-2', 22: 'o5 a4 g4 e4 c4', 23: 'o5 d-4. f8 g-4 f4', 24: 'o5 e2 r4 < b-4',
  29: 'o5 f4 a4 g4 f4', 30: 'o5 d2 < b-4 g4', 31: 'o5 d-2 c4 < b-4', 32: 'o5 c2 r4 < g4',
};
const subMel = bars(...[1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13, 14, 15, 16, 17, 18, 19, 20, 21, 22, 23, 24, 1, 2, 3, 4, 29, 30, 31, 32].map(i => sb[i]));
const subSecs = fn => [[subChart.A, fn], [subChart.A2, fn], [subChart.B, fn], [subChart.A3, fn]];
const suburb = {
  tempo: 112, loop: true, meter: 4, ch: [
    lead(subMel, { duty: 0.5, vol: 0.44, vib: 0.7 }),
    harm(part(4, subSecs(H.arp(0.5, [0, 1, 2, 3])), harmVoice(57)), { vol: 0.2, decay: 0.15 }),
    bass(part(4, subSecs(B.bossa), BV), { vol: 0.55, gate: 0.8 }),
    kit(drums(32, {
      main: 'v9k8 v4h8 v7s8 v9k8 v9k8 v4h8 v7s8 v4h8', alt: 'v9k8 v4h8 v4h8 v7s8 v9k8 v7s8 v4h8 v4h8',
    }), { vol: 0.38 }),
    // the "something is off" ghost: the tune an octave up, 22 cents sharp, barely audible
    { wave: 'pulse', duty: 0.125, vol: 0.08, transpose: 12.22, gate: 0.8, mml: subMel },
  ],
};

// ---- CITY: downtown — swung, jazzy, walking bass (Bb, rhythm-changes-ish) ------------------
const cityChart = {
  A: 'Bbmaj7 | G7 | Cm7 | F7 | Dm7 | G7 | Cm7 | F7',
  A2: 'Bbmaj7 | Bb7 | Ebmaj7 | Ebm7 | Dm7 | G7 | Cm7 F7 | Bbmaj7',
  BR: 'D7 | D7 | G7 | G7 | C7 | C7 | F7 | F7',
  A3: 'Bbmaj7 | Bb7 | Ebmaj7 | Ebm7 | Dm7 | G7 | Cm7 | F7',
};
const ct = {
  1: 'o5 r4 d6 f12 a6 g12 f4', 2: 'o5 e-6 d12 < b6 g12 a-4 g4',
  3: 'o4 r6 g12 b-6 > c12 e-6 d12 c6 < b-12', 4: 'o4 a4 r6 > c12 e-4 r4',
  5: 'o5 f6 e12 f6 a12 > c4 < a4', 6: 'o5 b6 a12 g6 f12 d4 < b4',
  7: 'o5 e-6 d12 c6 < b-12 g4 r4', 8: 'o4 a6 b-12 > c6 e-12 d4 r4',
  9: 'o5 r4 d6 f12 a6 > c12 d4', 10: 'o6 c6 < a-12 f6 d12 < b-4 r4',
  11: 'o5 g4. f8 e-4 d4', 12: 'o5 g-4. f8 e-4 d-4',
  13: 'o5 c6 d12 f6 a12 g6 f12 d6 c12', 14: 'o4 b6 > d12 f6 a-12 g4 r4',
  15: 'o5 r6 g12 f6 e-12 d6 c12 < a6 f12', 16: 'o4 b-6 > d12 f4 d4 r4',
  17: 'o5 f+2 a4 f+4', 18: 'o5 e6 d12 c6 < a12 f+4 d4', 19: 'o5 d2 f4 d4', 20: 'o5 c6 < b12 a6 g12 f4 d4',
  21: 'o5 g2 b-4 g4', 22: 'o5 f6 e12 d6 c12 < b-4 g4', 23: 'o5 a6 g12 f6 e-12 c6 < a12 > c6 e-12', 24: 'o5 f4 d4 c4 < a4',
  31: 'o5 r6 g12 f6 e-12 d6 c12 < b-6 g12',
};
const cityMel = bars(...[1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13, 14, 15, 16, 17, 18, 19, 20, 21, 22, 23, 24, 9, 10, 11, 12, 13, 14, 31, 8].map(i => ct[i]));
const citySecs = fn => [[cityChart.A, fn], [cityChart.A2, fn], [cityChart.BR, fn], [cityChart.A3, fn]];
const city = {
  tempo: 160, loop: true, meter: 4, ch: [
    lead(cityMel, { duty: 0.25, vol: 0.47, vib: 0.8, gate: 0.85 }),
    harm(part(4, citySecs(H.charleston), harmVoice(57)), { duty: 0.5, vol: 0.2, gate: 0.55 }),
    bass(part(4, citySecs(B.walk), BV), { gate: 0.8 }),
    kit(drums(32, {
      main: 'v9k4 v6s6 v8h12 v8h4 v6s6 v8h12', first: 'v10x4 v6s6 v8h12 v8h4 v6s6 v8h12',
      fill: 'v9k4 v8s6 v8s12 v9s6 v8t12 v9t6 v9t12',
    }), { vol: 0.4 }),
  ],
};

// ---- CONSTRUCTION: clanky, minor, a work-song for machines (E minor) -----------------------
const conChart = {
  A: 'Em | Em | Em | Em | C | C | B | B',
  B: 'Am | Am | Em | Em | F | F | B | B',
  C: 'Em | Em | Em | Em | C | B | Em | Em',
};
const kn = {
  1: 'o5 e8 r8 e8 g8 r8 f+8 e8 r8', 2: 'o4 b8 r8 b8 > d8 r8 e8 r4', 4: 'o5 g8 f+8 e8 d8 e4 r4',
  5: 'o5 g8 r8 g8 a8 r8 g8 e8 r8', 6: 'o5 c4 r8 e8 g4 r4', 7: 'o5 f+8 r8 f+8 a8 r8 f+8 d+8 r8',
  8: 'o5 b4 a4 f+4 d+4', 12: 'o5 g8 a8 b8 > d8 e4 r4', 16: 'o5 b8 r8 b8 r8 b16 b16 b16 b16 b4',
  17: 'o5 c2 e4 a4', 18: 'o5 g4. e8 c2', 19: 'o4 b2 > e4 g4', 20: 'o5 f+4. e8 d+2',
  21: 'o5 f2 a4 > c4', 22: 'o5 b4 a4 f4 c4', 23: 'o5 d+2 f+4 a4', 24: 'o5 b8 a8 f+8 d+8 c8 < b8 a8 f+8',
};
const conSecs = fn => [[conChart.A, fn], [conChart.A, fn], [conChart.B, fn], [conChart.C, fn]];
const construction = {
  tempo: 126, loop: true, meter: 4, ch: [
    lead(bars(...[1, 2, 1, 4, 5, 6, 7, 8, 1, 2, 1, 12, 5, 6, 7, 16, 17, 18, 19, 20, 21, 22, 23, 24, 1, 2, 1, 12, 5, 7, 1, 2].map(i => kn[i])),
      { duty: 0.25, vol: 0.46, vib: 0.5, gate: 0.7 }),
    // anvil pings: tritone clanks way up high
    harm(rep(16, 'o6 b16 r8. r2 o7 c16 r8. | r8 o6 b16 r16 r4 r8 o6 f16 f16 r4'), { vol: 0.16, gate: 0.25, decay: 0.05 }),
    bass(part(4, conSecs(B.riff), BV), { gate: 0.6 }),
    kit(drums(32, {
      main: 'k8 k8 s8 h8 k8 t8 s8 h16 h16', first: 'x8 k8 s8 h8 k8 t8 s8 h16 h16',
      fill: 'k8 s8 t8 t8 s16 s16 s16 s16 x4',
    }), { vol: 0.5 }),
  ],
};

// ---- OFFICE: Lumen Development Corp — elevator muzak that slowly stops being okay (C) ------
const offChart =
  'Cmaj7 | Am7 | Dm7 | G7 | Cmaj7 | Am7 | Dm7 | G7 | Em7 | A7 | Dm7 | G7 | Cmaj7 | C7 | Fmaj7 | Fm6 | ' +
  'Cmaj7 | Am7 | Dm7 | Db7 | Cmaj7 | Abmaj7 | Dbmaj7 | G7 | Cmaj7 | C#dim7 | Dm7 | D#dim7 | Em7 | Ebm7 | Dm7 | G7';
const of = {
  1: 'o5 e4. d8 c4 < b4', 2: 'o5 c2 r4 < a8 b8', 3: 'o5 c4. < a8 f4 a4', 4: 'o4 g2. r4',
  6: 'o5 c2 e4 g4', 7: 'o5 f4. e8 d4 c4', 8: 'o5 d2. r4', 9: 'o5 g4. f+8 e4 d4', 10: 'o5 c+2 e4 g4',
  12: 'o4 b2 > d4 f4', 13: 'o5 e2. r4', 14: 'o5 b-4. a8 g4 e4', 15: 'o5 f2 a4 > c4', 16: 'o5 a-2. r4',
  17: 'o5 g4. e8 c4 < b4', 18: 'o5 c2 r4 c8 c8', 19: 'o5 c4. < a8 f4 g+4', 20: 'o4 a-2. r4',
  22: 'o5 c2 e-4 g4', 23: 'o5 f4. e-8 d-4 c4', 24: 'o4 b2 a-4 g4',
  // the record starts skipping...
  25: 'o5 e8 d8 e8 d8 e8 d8 e8 d8', 26: 'o5 e8 d+8 e8 d+8 e8 d+8 e8 c+8',
  27: 'o5 f8 e8 f8 e8 f8 e8 f8 d8', 28: 'o5 f+8 f8 f+8 f8 f+8 f8 f+8 d+8',
  29: 'o5 g2. r4', 30: 'o5 g-2. r4', 32: 'o4 g4 a4 b4 > d4',
};
const office = {
  tempo: 100, loop: true, meter: 4, ch: [
    lead(bars(...[1, 2, 3, 4, 1, 6, 7, 8, 9, 10, 7, 12, 13, 14, 15, 16, 17, 18, 19, 20, 1, 22, 23, 24, 25, 26, 27, 28, 29, 30, 7, 32].map(i => of[i])),
      { wave: 'sine', vol: 0.55, vib: 0.6, gate: 0.9 }),
    harm(part(4, [[offChart, H.arp(0.5, [0, 1, 2, 3, 2, 1, 2, 3])]], harmVoice(55)), { vol: 0.17, decay: 0.15 }),
    bass(part(4, [[offChart, B.halves]], BV), { vol: 0.55, gate: 0.8 }),
    kit(drums(32, { main: 'v8k4 v4h8 v4h8 v5s4 v4h8 v4h8' }), { vol: 0.36 }),
  ],
};

// ---- UNDERGROUND: The Park Under The Park — glowing, gentle, a bit sad (A minor) ----------
const ugChart =
  'Am | Fmaj7 | Cmaj7 | G | Am | Fmaj7 | Dm7 | Esus4 | Am | Fmaj7 | Cmaj7 | Em7 | Fmaj7 | G | Esus4 | E | ' +
  'Dm7 | Am | Dm7 | Am | Fmaj7 | G | Esus4 | E';
const ugMel = bars(
  'o5 e2. d8 c8', 'o5 c2 < a2', 'o4 g4 e4 g4 b4', 'o5 d2 < b2',
  'o5 e2. g8 a8', 'o5 a2 g4 e4', 'o5 f2 e4 d4', 'o5 e1',
  'o5 c4 < b4 a2', 'o5 c4 e4 a2', 'o5 g2. e4', 'o5 d2 < b2',
  'o5 c2 < a4 > c4', 'o5 d2 g2', 'o5 e2 a2', 'o5 g+1',
  'o5 a2. f4', 'o5 e2 c2', 'o5 d4 f4 a4 > c4', 'o5 b2 a2',
  'o5 a2 g4 f4', 'o5 d2 < b2', 'o4 a2 b2', 'o4 g+2 b2',
);
const underground = {
  tempo: 84, loop: true, meter: 4, ch: [
    lead(ugMel, { wave: 'tri', vol: 0.58, vib: 1.3, gate: 0.95 }),
    harm(part(4, [[ugChart, H.arp(0.25, [0, 1, 2, 3, 4, 3, 2, 1])]], harmVoice(69)), { vol: 0.13, gate: 0.5, decay: 0.08 }),
    bass(part(4, [[ugChart, B.halves]], BV), { vol: 0.5, gate: 0.95 }),
    { wave: 'pulse', duty: 0.5, vol: 0.09, transpose: 12.08, decay: 0.3, gate: 0.8, mml: ugMel }, // glow
    kit(drums(24, { main: 'r2. v3h16 r16 v2h16 r16', alt: 'r1' }), { vol: 0.3 }), // water drips
  ],
};

// ---- INTERIOR: calm rooms, houses, the lab — homey with a ticking clock (D major) ---------
const inChart = 'D | Bm | G | A | D | F#m | G | A7 | G | A | F#m | Bm | Em7 | A7 | D | A7';
const interior = {
  tempo: 92, loop: true, meter: 4, ch: [
    lead(bars(
      'o5 f+4 a8 f+8 e4 d4', 'o5 d4 c+8 d8 < b2', 'o5 d4 g8 f+8 e4 d4', 'o5 c+2. r4',
      'o5 f+4 a8 f+8 e4 d4', 'o5 c+4 e8 c+8 < a2', 'o4 b4 > d8 e8 g4 f+4', 'o5 e2. r4',
      'o5 d4. e8 f+4 g4', 'o5 a2 e2', 'o5 f+4. e8 c+4 < a4', 'o4 b2 > d2',
      'o5 e4. f+8 g4 b4', 'o5 a4 g4 e4 c+4', 'o5 d2. r4', 'o4 r4 a4 > c+4 e4',
    ), { duty: 0.5, vol: 0.42, vib: 0.6 }),
    harm(part(4, [[inChart, H.arp(0.5, [0, 1, 2, 1])]], harmVoice(57)), { vol: 0.18, decay: 0.15 }),
    bass(part(4, [[inChart, B.halves]], BV), { vol: 0.5 }),
    kit(drums(16, { main: 'v5h4 v3h4 v5h4 v3h4' }), { vol: 0.3 }), // tick, tock
  ],
};

// ---- SHOP: cheerful little shopping jingle (C major) ----------------------------------------
const shopChart = 'C | Am | Dm | G7 | C | A7 | Dm G7 | C | F | C | F | G | C | Am | D7 G7 | C';
const shop = {
  tempo: 132, loop: true, meter: 4, ch: [
    lead(bars(
      'o5 g8 e8 g8 > c8 < g4 e4', 'o5 a8 g8 e8 c8 e4 r4', 'o5 f8 e8 f8 a8 > d4 < a4', 'o5 g8 f8 d8 < b8 > d4 r4',
      'o5 g8 e8 g8 > c8 < g4 e4', 'o5 a8 g8 e8 c+8 e4 a4', 'o5 f4 a4 g4 b4', 'o6 c4 < g8 e8 c4 r4',
      'o5 a4. g8 f4 a4', 'o5 g4. f8 e4 c4', 'o5 a4. b8 > c4 < a4', 'o5 g2 d4 r4',
      'o5 e8 f8 g8 e8 c4 e4', 'o5 a8 b8 > c8 < a8 e4 c4', 'o5 d8 e8 f+8 a8 g8 f8 d8 < b8', 'o5 c4 e4 c4 r4',
    ), { duty: 0.25, vol: 0.48, vib: 0.6, gate: 0.8 }),
    harm(part(4, [[shopChart, H.offbeat]], harmVoice(60)), { duty: 0.5, vol: 0.22, gate: 0.45 }),
    bass(part(4, [[shopChart, B.bounce]], BV), { gate: 0.65 }),
    kit(drums(16, { main: 'k8 h8 s8 h8 k8 h8 s8 h8', fill: 's8 h8 s8 h8 s16 s16 s8 x4' }), { vol: 0.4 }),
  ],
};

// ---- BATTLE: funky, driving, E dorian ------------------------------------------------------
const batChart = {
  A: 'Em7 | A | Em7 | A | Cmaj7 | D | B7 | B7',
  B: 'Am7 | D7 | Gmaj7 | Cmaj7 | F#m7b5 | B7 | Em7 | B7',
};
const bt = {
  1: 'o5 e8 r16 e16 g8 a8 r8 b8 r8 a16 g16', 2: 'o5 a4 r8 f+8 e8 c+8 e8 r8',
  3: 'o5 e8 r16 e16 g8 a8 r8 b8 r8 > d16 e16', 4: 'o6 e8 d8 c+8 < a8 b8 a8 f+8 e8',
  5: 'o5 g4 e8 g8 b4 a8 g8', 6: 'o5 f+4 d8 f+8 a4 g8 f+8',
  7: 'o5 d+8 f+8 b8 a8 r8 f+8 d+8 < b8', 8: 'o5 c8 < b8 a8 f+8 d+8 f+8 a8 b8',
  13: 'o6 c4. < b8 g4 e4', 14: 'o5 a4. f+8 d4 f+4', 15: 'o5 b8 r8 b8 r8 a8 b8 > c8 d+8', 16: 'o6 f+4 d+8 < b8 f+8 d+8 < b8 r8',
  17: 'o5 c4. e8 a4 g4', 18: 'o5 f+4. a8 > c4 < a4', 19: 'o5 b4. a8 g4 d4', 20: 'o5 e2 r8 e8 g8 b8',
  21: 'o5 a4. f+8 c4 e4', 22: 'o5 d+4. f+8 a4 b4', 23: 'o5 g8 f+8 e8 d8 e8 g8 b8 > d8', 24: 'o6 d+8 c8 < b8 a8 f+8 d+8 c8 < b8',
};
const batSecs = fn => [[batChart.A, fn], [batChart.A, fn], [batChart.B, fn]];
const battle = {
  tempo: 152, loop: true, meter: 4, ch: [
    lead(bars(...[1, 2, 3, 4, 5, 6, 7, 8, 1, 2, 3, 4, 13, 14, 15, 16, 17, 18, 19, 20, 21, 22, 23, 24].map(i => bt[i])),
      { duty: 0.25, vol: 0.5, vib: 0.5, gate: 0.85 }),
    harm(part(4, batSecs(H.stab), harmVoice(60)), { duty: 0.25, vol: 0.25, gate: 0.5, decay: 0.08 }),
    bass(part(4, batSecs(B.funk), BV), { vol: 0.62, gate: 0.7 }),
    kit(drums(24, {
      main: 'k8 h16 h16 s8 h8 k16 k16 h8 s8 h16 k16', first: 'x8 h16 h16 s8 h8 k16 k16 h8 s8 h16 k16',
      fill: 'k8 s16 s16 s8 s16 s16 t16 t16 t16 t16 s16 s16 x8',
    }), { vol: 0.5 }),
  ],
};

// ---- BOSS: fast, minor, galloping (D minor) ------------------------------------------------
const bossChart = {
  A: 'Dm | Dm | Bb | C | Dm | Dm | Gm | A',
  A2: 'Dm | Dm | Bb | C | Gm | Bb | A | A7',
  B: 'Gm | Gm | Dm | Dm | Eb | Eb | A | A',
};
const bs = {
  1: 'o5 d8 r8 d8 e8 f4 e8 d8', 2: 'o5 c+4 d4 a2', 3: 'o5 b-8 r8 b-8 a8 g4 f8 g8', 4: 'o5 e4 c4 g2',
  6: 'o5 c+4 d4 > d2', 7: 'o6 c8 < b-8 a8 g8 b-4 > d4', 8: 'o6 c+2 < a4 e4',
  13: 'o5 g8 r8 g8 a8 b-4 a8 g8', 14: 'o5 f4 d4 b-2', 15: 'o5 a8 g8 f8 e8 c+8 e8 a8 > c+8', 16: 'o6 e4 c+4 < a4 g4',
  17: 'o5 b-2 a4 g4', 18: 'o5 d4. e-8 d4 < b-4', 19: 'o5 a2 f4 d4', 20: 'o5 e8 f8 e8 d8 c+4 d4',
  21: 'o5 e-2 g4 b-4', 22: 'o6 d4 c4 < b-4 g4', 23: 'o5 a8 r8 a8 r8 a8 g8 f8 e8', 24: 'o5 c+8 d8 e8 f8 g8 a8 b-8 > c+8',
};
const bossSecs = fn => [[bossChart.A, fn], [bossChart.A2, fn], [bossChart.B, fn]];
const boss = {
  tempo: 168, loop: true, meter: 4, ch: [
    lead(bars(...[1, 2, 3, 4, 1, 6, 7, 8, 1, 2, 3, 4, 13, 14, 15, 16, 17, 18, 19, 20, 21, 22, 23, 24].map(i => bs[i])),
      { duty: 0.25, vol: 0.5, vib: 0.7, gate: 0.88 }),
    harm(part(4, bossSecs(H.arp(0.25, [0, 1, 2, 1])), harmVoice(57)), { vol: 0.2, gate: 0.5, decay: 0.06 }),
    bass(part(4, bossSecs(B.gallop), BV), { vol: 0.62, gate: 0.6 }),
    kit(drums(24, {
      main: 'k8 h16 h16 s8 h16 k16 k8 k8 s8 h8', first: 'x8 h16 h16 s8 h16 k16 k8 k8 s8 h8',
      fill: 'k16 k16 s16 s16 t16 t16 s16 s16 t16 t16 s16 s16 x4',
    }), { vol: 0.5 }),
  ],
};

// ---- FINAL: "The Ow" — a heartbeat, a long build, then the hopeful turn to C major --------
const finChart = {
  S1: 'Cm | Cm | Ab | Ab | Fm | Fm | G | G',
  S2: 'Cm | Bb | Ab | G | Cm | Bb | Db | G',
  S3: 'Ab | Bb | Gm | Cm | Ab | Bb | G | G',
  S4: 'Abmaj7 | Bb | Eb | Gm | Abmaj7 | Bb | Csus4 | C',
};
const final = {
  tempo: 120, loop: true, meter: 4, ch: [
    lead(bars(
      // S1: eerie, held notes
      'o5 g1', 'o5 a-2 g2', 'o5 c2. < b4', 'o5 e-1', 'o5 f2. e4', 'o5 a-1', 'o5 g2 f+2', 'o5 f2 d2',
      // S2: it starts moving
      'o5 c8 e-8 g8 c8 e-8 g8 a-8 g8', 'o5 d8 f8 b-8 d8 f8 b-8 a8 f8', 'o5 e-8 a-8 > c8 < e-8 a-8 > c8 < b-8 a-8',
      'o5 g8 b8 > d8 < g8 b8 > d8 f8 d8', 'o5 c4 e-4 g4 > c4', 'o5 b-4 f4 d4 f4', 'o5 a-4 f4 d-4 a-4', 'o5 g2 b2',
      // S3: full force
      'o5 c8 e-8 a-8 > c8 < b-4 a-4', 'o5 f8 d8 f8 b-8 a4 f4', 'o5 g4 b-4 > d4 c4', 'o5 b-2 g2',
      'o5 a-8 g8 a-8 b-8 > c4 e-4', 'o6 d4 c4 < b-4 f4', 'o5 g8 a-8 g8 f8 e-8 d8 c8 < b8', 'o5 d2 g2',
      // S4: tender — it was only ever scared
      'o5 c2 e-4 g4', 'o5 f2. d4', 'o5 e-4 f4 g4 b-4', 'o5 b-2 g2',
      'o5 c4 e-4 a-4 g4', 'o5 f4 d4 f4 b-4', 'o6 c1', 'o5 e1',
    ), { duty: 0.25, vol: 0.5, vib: 1.5 }),
    harm(part(4, [
      [finChart.S1, H.arp(1, [0, 2, 1, 2])], [finChart.S2, H.arp(0.5, [0, 1, 2, 1])],
      [finChart.S3, H.arp(0.25, [0, 1, 2, 3])], [finChart.S4, H.arp(0.5, [0, 1, 2, 3, 2, 1, 2, 1])],
    ], harmVoice(55)), { vol: 0.22, gate: 0.6, decay: 0.12 }),
    bass(part(4, [[finChart.S1, B.whole], [finChart.S2, B.halves], [finChart.S3, B.drive], [finChart.S4, B.halves]], BV), { vol: 0.6 }),
    kit([
      drums(8, { main: 'v9k8 v6k8 r4 r2' }),                       // heartbeat
      drums(8, { main: 'v9k8 v6k8 v4h4 v6s4 v4h4' }),
      drums(8, { main: 'k8 h8 s8 h8 k8 k8 s8 h8', fill: 'k16 k16 s16 s16 t16 t16 t16 t16 s8 s8 x4' }),
      drums(8, { main: 'v8k4 v4h8 v4h8 v6s4 v4h8 v4h8', first: 'v9x4 v4h8 v4h8 v6s4 v4h8 v4h8' }),
    ].join(' | '), { vol: 0.45 }),
  ],
};

// ---- JINGLES ---------------------------------------------------------------------------------
const victory = {
  tempo: 150, loop: false, meter: 4, ch: [
    lead('o4 g8 r16 g16 > c8 e8 g4 e8 g8 | o6 c2. r4', { vol: 0.5, vib: 0.8 }),
    harm('o4 e8 r16 e16 g8 > c8 e4 c8 e8 | o5 e2. r4', { duty: 0.5, vol: 0.3, gate: 0.9, decay: 0 }),
    bass('o3 c8 r8 c8 r8 o2 g8 r8 g8 r8 | o3 c2. r4'),
    kit('k8 r16 k16 s8 s8 k8 h8 s8 s8 | x2. r4'),
  ],
};
const levelup = {
  tempo: 120, loop: false, meter: 4, ch: [
    lead('o5 c16 e16 g16 > c16 e8 g8 e8 g4.', { vol: 0.48, vib: 0.8 }),
    harm('o4 r4 o5 c8 e8 c8 e4.', { duty: 0.5, vol: 0.28, gate: 0.9, decay: 0 }),
    bass('o2 c4 g4 > c2'),
    kit('r4 s16 s16 s8 k4 x4'),
  ],
};
const friend = {
  tempo: 132, loop: false, meter: 4, ch: [
    lead('o5 c8 f8 a8 > c8 < a4 f8 g8 | o5 a4. g8 f2', { vol: 0.5, vib: 1 }),
    harm('o4 a8 > c8 f8 a8 f4 c8 e8 | o5 f4. e8 c2', { duty: 0.5, vol: 0.28, gate: 0.9, decay: 0 }),
    bass('o3 f4 c4 < b-4 > c4 | o3 f2. r4'),
    kit('k8 h8 s8 h8 k8 h8 s16 s16 s8 | x2 r2', { vol: 0.4 }),
  ],
};
const gameover = {
  tempo: 76, loop: false, meter: 4, ch: [
    lead('o5 e4 c4 < a4 g+4 | o4 a1', { duty: 0.5, vol: 0.45, vib: 1.4 }),
    harm('o4 c2 < b2 | o4 c+1', { duty: 0.5, vol: 0.22, gate: 0.95, decay: 0 }), // ends on A major: it's okay
    bass('o2 a2 e2 | o2 a1', { vol: 0.5 }),
  ],
};

// ---- SAD: quiet emotional scenes (A minor) ---------------------------------------------------
const sadChart = 'Am | F | C | G | Am | F | Dm | E | F | G | Em | Am | Dm | G | Fmaj7 | E';
const sad = {
  tempo: 72, loop: true, meter: 4, ch: [
    lead(bars(
      'o5 e2 d4 c4', 'o5 d2. c4', 'o5 c2 < g2', 'o4 b2 a4 g4',
      'o4 a2. > c4', 'o5 c4 d4 c4 < a4', 'o5 f2. e4', 'o5 d4 c4 < b2',
      'o5 c2 f2', 'o5 e2 d2', 'o5 e4 d4 < b2', 'o5 c1',
      'o5 d2 f2', 'o5 g2 f4 d4', 'o5 e2 c2', 'o4 b2 g+2',
    ), { duty: 0.5, vol: 0.42, vib: 1.2, gate: 0.95 }),
    harm(part(4, [[sadChart, H.arp(0.5, [0, 1, 2, 3, 2, 1, 2, 1])]], harmVoice(57)), { duty: 0.5, vol: 0.16, gate: 0.7, decay: 0.12 }),
    bass(part(4, [[sadChart, B.whole]], BV), { vol: 0.48, gate: 0.95 }),
  ],
};

// ---- PARADE: epilogue march — everyone's here (C major, trio in F) ---------------------------
const parChart = {
  A: 'C | F | C | G | C | F | G | C',
  A2: 'C | F | C | A7 | Dm | G | G7 | C',
  T: 'F | F | Bb | F | Dm | G7 | C | C7',
  A3: 'C | F | C | A7 | Dm | G7 | C | G7',
};
const pr = {
  1: 'o5 e4. f8 g4 e4', 2: 'o5 a4. g8 f4 c4', 3: 'o5 e8 e8 g8 g8 > c4 < g4', 4: 'o5 b4. a8 g4 d4',
  6: 'o5 a4. g8 a4 > c4', 7: 'o5 b8 a8 g8 f8 d4 g4', 8: 'o5 e2 c4 r4',
  12: 'o5 c+4. d8 e4 a4', 13: 'o5 f4. e8 d4 a4', 14: 'o5 g4. a8 b4 g4', 15: 'o5 f4 d4 < b4 g4', 16: 'o5 c2 r2',
  17: 'o5 c4. d8 c4 f4', 18: 'o5 a2 g4 f4', 19: 'o5 b-4. a8 b-4 > d4', 20: 'o6 c2 < a4 f4',
  21: 'o5 d4. e8 f4 a4', 22: 'o5 g4 b4 > d4 < b4', 23: 'o6 c2 < g4 e4', 24: 'o5 b-4 g4 e4 c4',
  31: 'o6 c4 < g4 e4 c4', 32: 'o5 d8 d8 d8 d8 g8 f8 e8 d8',
};
const parMel = bars(...[1, 2, 3, 4, 1, 6, 7, 8, 1, 2, 3, 12, 13, 14, 15, 16, 17, 18, 19, 20, 21, 22, 23, 24, 1, 2, 3, 12, 13, 14, 31, 32].map(i => pr[i]));
const parade = {
  tempo: 120, loop: true, meter: 4, ch: [
    lead(parMel, { duty: 0.25, vol: 0.5, vib: 0.5, gate: 0.82 }),
    harm(part(4, [[parChart.A, H.offbeat], [parChart.A2, H.offbeat], [parChart.T, H.arp(0.5, [0, 1, 2, 3])], [parChart.A3, H.offbeat]], harmVoice(60)),
      { duty: 0.5, vol: 0.22, gate: 0.45 }),
    bass(part(4, [[parChart.A, B.bounce], [parChart.A2, B.bounce], [parChart.T, B.bounce], [parChart.A3, B.bounce]], BV), { gate: 0.65 }),
    kit(drums(32, {
      main: 'k4 s8 s16 s16 k4 s8 s8', first: 'x4 s8 s16 s16 k4 s8 s8',
      fill: 's16 s16 s16 s16 s8 s8 s16 s16 s16 s16 x4',
    }), { vol: 0.45 }),
    { wave: 'pulse', duty: 0.125, vol: 0.1, transpose: 12, gate: 0.6, decay: 0.1, mml: parMel }, // piccolo
  ],
};

// ---- MYSTERY: tiptoeing investigation cue (E minor) ------------------------------------------
const myChart = 'Em | Em | C | C | Em | Em | F | B | Am | Am | Em | Em | F | F | B | B';
const mystery = {
  tempo: 96, loop: true, meter: 4, ch: [
    lead(bars(
      'r2 o5 b4. a+8', 'o5 b2 r2', 'r2 o5 g4. f+8', 'o5 g2 r2',
      'r4 o5 e8 f+8 g8 a8 b8 > c8', 'o5 b2 r2', 'o5 a4 f4 c4 r4', 'o5 d+2 f+4 r4',
      'r2 o5 e4. d+8', 'o5 e2 r2', 'r2 o5 b4. a+8', 'o5 b2 r4 g8 e8',
      'r4 o5 f8 a8 > c4 < b4', 'o5 a2 r2', 'r4 o5 f+8 d+8 < b8 a8 g8 f+8', 'o4 d+2 r2',
    ), { duty: 0.125, vol: 0.52, vib: 1.4, gate: 0.9 }),
    harm(rep(8, 'o6 e16 r16 r8 r4 o6 d+16 r16 r8 r4 | o6 e16 r16 r8 r4 o6 f16 r16 r8 r4'), { duty: 0.25, vol: 0.18, gate: 0.4, decay: 0.05 }),
    bass(part(4, [[myChart, B.sneak]], BV), { vol: 0.66, gate: 0.4 }),
    kit(drums(16, { main: 'v8k8 r8 v4h8 r8 v8k8 r8 v4h8 v4h8' }), { vol: 0.42 }),
  ],
};

// ---- GOOSE: the goose monarchy / Gerald's territory — pompous royal fanfare-march (Bb) -----
const gooseChart = {
  A: 'Bb | Eb | Bb | F | Bb | Eb | F7 | Bb',
  B: 'Eb | Eb | Bb | Bb | Cm | Cm | F | F7',
  A2: 'Bb | Eb | Bb | Gm | Cm7 | F7 | Bb | F7',
};
const gs = {
  1: 'o4 b-8. b-16 > d8. f16 b-4 f4', 2: 'o5 g8. f16 e-8. g16 b-4 g4', 3: 'o5 f8. e-16 d8. e-16 f4 d4', 4: 'o5 c4. < a8 f2',
  6: 'o5 b-8. a-16 g8. f16 e-4 g4', 7: 'o5 f8. g16 a8. b-16 > c4 < a4', 8: 'o5 b-4 f4 b-2',
  // B: the honking trio
  9: 'o5 g8 g8 r8 g8 b-4. g8', 10: 'o5 e-4. f8 g4 e-4', 11: 'o5 f8 f8 r8 f8 b-4. f8', 12: 'o5 d4. e-8 f4 d4',
  13: 'o5 e-8 e-8 r8 e-8 g4. e-8', 14: 'o5 c4. d8 e-4 c4', 15: 'o5 f8. g16 a8. f16 c4 f4', 16: 'o5 e-8. f16 e-8. d16 c4 < a4',
  20: 'o5 d8. c16 < b-8. a16 g2', 21: 'o5 c8. d16 e-8. f16 g4 e-4', 22: 'o5 f8. e-16 c8. < a16 f4 a4',
  23: 'o4 b-4 > d4 f4 b-4', 24: 'o5 a8 r8 a8 r8 a8. g16 f8. e-16',
};
const gooseSecs = fn => [[gooseChart.A, fn], [gooseChart.B, fn], [gooseChart.A2, fn]];
const goose = {
  tempo: 108, loop: true, meter: 4, ch: [
    lead(bars(...[1, 2, 3, 4, 1, 6, 7, 8, 9, 10, 11, 12, 13, 14, 15, 16, 1, 2, 3, 20, 21, 22, 23, 24].map(i => gs[i])),
      { duty: 0.5, vol: 0.5, vib: 0.6, gate: 0.85 }),
    harm(part(4, gooseSecs(H.offbeat), harmVoice(60)), { duty: 0.25, vol: 0.24, gate: 0.45 }),
    bass(part(4, gooseSecs(B.bounce), BV), { gate: 0.6 }),
    kit(drums(24, {
      main: 'k4 s8. s16 k4 s16 s16 s8', first: 'x4 s8. s16 k4 s16 s16 s8',
      fill: 's32 s32 s32 s32 s32 s32 s32 s32 s32 s32 s32 s32 s32 s32 s32 s32 s4 x4',
    }), { vol: 0.45 }),
    // actual honks, doubling the trio's call
    { wave: 'saw', vol: 0.12, gate: 0.5, mml: bars(rep(8, 'r1'),
      'o4 g8 g8 r8 g8 r2', 'r1', 'o4 f8 f8 r8 f8 r2', 'r1', 'o4 e-8 e-8 r8 e-8 r2', 'r1', 'r1', 'r1', rep(8, 'r1')) },
  ],
};

// ---- LAB: Professor Plumb's lab — bubbly, quirky, a theremin that glides (F lydian) -------
const labChart = {
  A: 'F | G/F | F | G/F | Bb | Bbm6 | F/C | C7',
  A2: 'F | G/F | Am | D7 | Gm7 | C7 | F | C7',
  B: 'Dm | Bb | Gm | A7 | Dm | Bb | G7 | C7',
};
const lb = {
  1: 'o5 e16 f4.. a4 g4', 2: 'o5 f+16 g4.. b4 a4', 3: 'o5 a8 g8 f8 c8 d+16 e8. f4', 4: 'o5 f+16 g2&4..',
  5: 'o5 d+32 e32 f4.. d4 < b-4', 6: 'o5 c16 d-4.. f4 g4', 7: 'o5 a8 r8 a8 r8 g16 a16 g16 f16 c4',
  8: 'o5 e8 g8 b-8 > c8 < b-16 g16 e16 c16 < b-4',
  11: 'o5 d+16 e4.. c4 < a4', 12: 'o4 a8 > d8 f+8 a8 > c4 < a4', 13: 'o5 a16 b-4.. a4 g4', 14: 'o5 f+16 g4.. e4 c4',
  15: 'o5 f8 a8 > c8 < a8 b16 > c16 < a16 f16 c4', 16: 'o5 e16 e16 r8 g16 g16 r8 b-16 b-16 r8 > c4',
  17: 'o5 c+16 d2&4..', 18: 'o5 e16 f4.. d4 < b-4', 19: 'o5 f+16 g2&4..', 20: 'o5 g+16 a4.. g4 e4',
  21: 'o5 f8 e8 d8 a8 g+16 a8. f4', 22: 'o5 d8 f8 b-8 > d8 c+16 d8. < b-4', 23: 'o5 b8 a8 g8 f8 d4 < b4',
  24: 'o5 c8 r8 e8 r8 g16 a16 b-16 > c16 < b-16 g16 e16 c16',
};
const labSecs = fn => [[labChart.A, fn], [labChart.A2, fn], [labChart.B, fn]];
const lab = {
  tempo: 116, loop: true, meter: 4, ch: [
    lead(bars(...[1, 2, 3, 4, 5, 6, 7, 8, 1, 2, 11, 12, 13, 14, 15, 16, 17, 18, 19, 20, 21, 22, 23, 24].map(i => lb[i])),
      { wave: 'sine', vol: 0.52, vib: 2.8, gate: 0.95 }),
    harm(part(4, labSecs(H.arp(0.25, [0, 1, 2, 3, 2, 1, 3, 2])), harmVoice(72)), { vol: 0.14, gate: 0.35, decay: 0.05 }),
    bass(part(4, labSecs(B.octave), BV), { vol: 0.55, gate: 0.4 }),
    kit(drums(24, { main: 'k8 v5h16 v5h16 v8t8 v5h8 k8 v5h8 v8t16 v8t16 v5h8' }), { vol: 0.34 }), // bloops
  ],
};

// ---- DRAIN: Raccoon Municipal Government — sneaky swung jazz + a civic brass fanfare (F minor)
const drainChart = {
  P1: 'Db | Eb7 | Fm7 | Fm7 | Bbm7 | Bbm7 | C7 | C7',
  P2: 'Db | Eb7 | Fm7 | Fm7 | Bbm7 | Eb7 | Abmaj7 | C7',
  P3: 'Fm7 | Fm7 | Dbmaj7 | Dbmaj7 | Bbm7 | C7 | Fm7 | C7',
  P4: 'Db | Eb7 | Fm7 | Fm7 | Bbm7 | Db7 | C7 | C7',
};
const drFan = ['o5 a-8. a-16 > d-4 < a-8. f16 a-4', 'o5 b-8. b-16 > e-4 d-4 < b-4']; // the civic motif
const drFan2 = ['o5 f8. f16 a-4 f8. d-16 f4', 'o5 g8. g16 b-4 b-4 g4'];             // second brass
const dr = {
  3: 'o5 c4 r6 < a-12 f6 e-12 g4', 4: 'o4 r6 a-12 b-6 b12 > c6 e-12 f4',
  5: 'o5 d-4 r6 < b-12 a-6 f12 a-4', 6: 'o4 r6 f12 a-6 b-12 > d-6 f12 a-6 g12',
  7: 'o5 g6 f12 e6 d-12 c4 < b-4', 8: 'o4 e6 g12 b-6 > d-12 c4 r4',
  11: 'o6 c4 r6 < a-12 f6 e-12 c4', 12: 'o5 r6 e-12 f6 a-12 b6 > c12 < a-4',
  13: 'o5 f4 r6 d-12 b-6 a-12 f4', 14: 'o5 g6 a-12 b-6 > d-12 e-4 r4',
  15: 'o5 c6 e-12 g6 a-12 e-4 g4', 16: 'o5 e6 d-12 c6 < b-12 g4 e4',
  17: 'o5 f6 r12 f6 r12 a-6 g12 c4', 18: 'o5 e-6 c12 < a-6 f12 a-4 r4',
  19: 'o5 f6 r12 f6 r12 a-6 > c12 < a-4', 20: 'o5 f2 r4 r6 c12',
  21: 'o5 d-6 f12 a-6 > c12 < b-4 a-4', 22: 'o5 g6 e12 d-6 < b-12 g4 > c4',
  23: 'o5 a-6 g12 f6 e-12 c4 r4', 24: 'o4 g6 b-12 > d-6 e12 g4 r4',
  30: 'o5 f6 a-12 b6 a-12 f4 d-4',
};
const drSecs = fn => [[drainChart.P1, fn], [drainChart.P2, fn], [drainChart.P3, fn], [drainChart.P4, fn]];
const drSw = 'v7k4 v4s6 v6h12 v7h4 v4s6 v6h12', drFanDr = 'x8. s16 s8. s16 k4 s4', drFill = 'v7k4 v6s6 v6s12 v7s6 v6t12 v7t6 v7t12';
const drain = {
  tempo: 132, loop: true, meter: 4, ch: [
    lead(bars(drFan[0], drFan[1], dr[3], dr[4], dr[5], dr[6], dr[7], dr[8],
      drFan[0], drFan[1], dr[11], dr[12], dr[13], dr[14], dr[15], dr[16],
      dr[17], dr[18], dr[19], dr[20], dr[21], dr[22], dr[23], dr[24],
      drFan[0], drFan[1], dr[3], dr[4], dr[5], dr[30], dr[7], dr[8]), { duty: 0.25, vol: 0.46, vib: 0.6, gate: 0.72 }),
    { wave: 'pulse', duty: 0.5, vol: 0.3, gate: 0.85, mml: bars(
      drFan2[0], drFan2[1], rep(6, 'r1'), drFan2[0], drFan2[1], rep(14, 'r1'), drFan2[0], drFan2[1], rep(6, 'r1')) },
    harm(part(4, drSecs(H.charleston), harmVoice(57)), { duty: 0.5, vol: 0.19, gate: 0.55 }),
    bass(part(4, drSecs(B.walk), BV), { gate: 0.75 }),
    kit([
      drFanDr, drFanDr, drSw, drSw, drSw, drSw, drSw, drFill,
      drFanDr, drFanDr, drSw, drSw, drSw, drSw, drSw, drFill,
      drSw, drSw, drSw, drSw, drSw, drSw, drSw, drFill,
      drFanDr, drFanDr, drSw, drSw, drSw, drSw, drSw, drFill,
    ].map(p => 'v12 ' + p).join(' | '), { vol: 0.4 }),
  ],
};

// ---- CITYHALL: hold music that never, ever resolves (C major, no C chord anywhere) --------
const chChart =
  'Fmaj7 | G | Em7 | Am7 | Dm7 | G7 | Am7 | G | Fmaj7 | G | Em7 | A7 | Dm7 | Fm6 | Dm7 | Gsus4 | ' +
  'Fmaj7 | Em7 | Dm7 | G7 | Ab | Bb | Dm7 | G7';
const chm = {
  1: 'o5 a4. g8 f4 e4', 2: 'o5 d4. e8 d4 < b4', 3: 'o5 g4. a8 g4 e4', 4: 'o5 c2. < b4',
  5: 'o5 a4. g8 f4 a4', 6: 'o5 g4. f8 d4 < b4', 7: 'o5 c4. d8 e4 c4', 8: 'o5 d2. r4',
  10: 'o5 d4. e8 f4 d4', 11: 'o5 g4. a8 b4 g4', 12: 'o5 c+4. d8 e4 g4', 13: 'o5 f2 e4 d4',
  14: 'o5 a-2 f4 d4', 15: 'o5 c4. d8 f4 a4', 16: 'o5 c2 d2',
  18: 'o5 d4. e8 g4 b4', 19: 'o5 a4. g8 f4 d4', 20: 'o5 g4. a8 b4 > d4', 21: 'o6 c2. r4',
  22: 'o5 b-4. a8 f4 d4', 23: 'o5 e4. f8 e4 d4', 24: 'o5 d2. < b4',
};
const chBeep = 'r2 o6 a8 r8 o6 a8 r8'; // "please continue to hold"
const cityhall = {
  tempo: 96, loop: true, meter: 4, ch: [
    lead(bars(...[1, 2, 3, 4, 5, 6, 7, 8, 1, 10, 11, 12, 13, 14, 15, 16, 1, 18, 19, 20, 21, 22, 23, 24].map(i => chm[i])),
      { duty: 0.125, vol: 0.46, vib: 0.4, gate: 0.9 }),
    harm(part(4, [[chChart, H.arp(0.5, [0, 1, 2, 3])]], harmVoice(57)), { vol: 0.17, decay: 0.15 }),
    bass(part(4, [[chChart, B.halves]], BV), { vol: 0.52, gate: 0.85 }),
    kit(drums(24, { main: 'v6k8 v3h8 v4h8 v3h8 v5s8 v3h8 v4h8 v3h8' }), { vol: 0.34 }),
    { wave: 'pulse', duty: 0.5, vol: 0.1, gate: 0.8, mml: bars(rep(7, 'r1'), chBeep, rep(7, 'r1'), chBeep, rep(7, 'r1'), chBeep) },
  ],
};

// ---- SUBWAY: rhythmic and train-like — wheels on rails, a "doors closing" chime (A minor) ----
const subwayChart = {
  A: 'Am | Am | F | G | Am | Am | Dm7 | E7',
  A2: 'Am | Am | F | G | Am | C | Dm7 | E7',
  B: 'Fmaj7 | G | Em7 | Am | Fmaj7 | G | Bbmaj7 | E7',
  C: 'Am | Am | F | F | Dm7 | Dm7 | E7 | E7',
};
const subwayBass = (b, s) => perBeat(s, i => i % 2 === 0
  ? [[b.R, 0.5], [b.R, 0.25], [b.R, 0.25]]
  : [[b.F, 0.5], [b.R, 0.25], [b.R, 0.25]]);
const sw = {
  1: 'o5 e8 e8 r8 e8 d8 c8 < a4', 2: 'o5 c8 d8 e4 r8 a8 g8 e8', 3: 'o5 f8 f8 r8 f8 e8 d8 c4',
  4: 'o5 d8 e8 f8 g8 r4 g8 b8', 5: 'o6 c8 c8 r8 c8 < b8 a8 e4', 6: 'o5 a8 g8 e8 c8 d8 e8 r4',
  7: 'o5 f8 r8 f8 a8 > c8 < a8 f8 d8', 8: 'o5 e4 < b4 g+4 r4',
  14: 'o5 g8 e8 c8 e8 g8 > c8 r4', 15: 'o5 a4 f8 d8 c4 d4', 16: 'o5 b8 r8 b8 r8 g+8 r8 e8 r8',
  17: 'o5 a2. g8 f8', 18: 'o5 g2 d4 < b4', 19: 'o5 d4. e8 g4 b4', 20: 'o5 a2 e4 c4',
  21: 'o5 c4. f8 a4 > c4', 22: 'o5 b4. a8 g4 d4', 23: 'o5 f4. d8 a4 f4', 24: 'o5 g+2 b2',
  25: 'o6 e4 c2 r4', // ding... dong. (doors closing)
  26: 'o6 e4 < g+2 r4', // the chime, bent to fit E7
};
const subwayMel = bars(...[1, 2, 3, 4, 5, 6, 7, 8, 1, 2, 3, 4, 5, 14, 15, 16, 17, 18, 19, 20, 21, 22, 23, 24, 25, 1, 25, 3, 25, 7, 26, 16].map(i => sw[i]));
const subwayEcho = 'r8 ' + subwayMel.replace(/\s*r8$/, '').replace(/\|/g, ' '); // tunnel echo, one 8th late
const subway = {
  tempo: 132, loop: true, meter: 4, ch: [
    lead(subwayMel,
      { duty: 0.25, vol: 0.48, vib: 0.6, gate: 0.8 }),
    harm(part(4, [[subwayChart.A, H.offbeat], [subwayChart.A2, H.offbeat], [subwayChart.B, H.arp(0.5, [0, 1, 2, 3])], [subwayChart.C, H.offbeat]], harmVoice(57)),
      { duty: 0.5, vol: 0.22, gate: 0.45 }),
    bass(part(4, [[subwayChart.A, subwayBass], [subwayChart.A2, subwayBass], [subwayChart.B, subwayBass], [subwayChart.C, subwayBass]], BV), { gate: 0.55 }),
    kit(drums(32, {
      main: 'v10k16 v3h16 v6h16 v3h16 v9s16 v3h16 v6h16 v3h16 v10k16 v3h16 v6h16 v3h16 v9s16 v3h16 v6h16 v8k16',
      first: 'v12x16 v3h16 v6h16 v3h16 v9s16 v3h16 v6h16 v3h16 v10k16 v3h16 v6h16 v3h16 v9s16 v3h16 v6h16 v8k16',
      fill: 'v10k16 v3h16 v6h16 v3h16 v9s16 v3h16 v6h16 v3h16 v10s16 v10s16 v11t16 v11t16 v12x4',
    }), { vol: 0.48 }),
    { wave: 'pulse', duty: 0.125, vol: 0.13, gate: 0.6, decay: 0.1, transpose: 0.1, mml: subwayEcho },
  ],
};

// ---- ROOFTOP: the pigeon union — gritty, swaggering minor-blues strut (G minor) --------------
const roofChart = {
  CH: 'Gm7 | Cm7 | Gm7 | Gm7 | Cm7 | Cm7 | Gm7 | Gm7 | D7 | Cm7 | Gm7 | D7',
  BR: 'Eb7 | Eb7 | D7 | D7 | Cm7 | Cm7 | D7 | D7',
};
const roofBV = bassVoice(36);
const roofBass = (b, s) => perBeat(s, i => { const n = [b.R, b.F, b.S, b.F][i % 4]; return [[n, 0.75], [n, 0.25]]; });
const roofHorn = (t, s) => perBeat(s, i => i % 2 ? [[i % 4 === 1 ? t[1] : t[t.length - 2], 0.75], [null, 0.25]] : [[null, 1]]);
const rf = {
  1: 'o5 g8. b-16 g8 f8 d4 r8 f16 g16', 2: 'o5 b-8. g16 e-8 c8 r4 c8 e-8',
  3: 'o5 f8. g16 b-8 > c8 d-8 c8 < b-8 g8', 4: 'o5 g4 r8 d8 f8. g16 r4',
  5: 'o5 e-8. g16 b-8 > c8 e-4 c4', 6: 'o5 b-8. g16 e-8 g8 b-8 g8 e-8 c8',
  7: 'o5 d8. f16 g8 b-8 a8 g8 f8 d8', 8: 'o5 g4 r4 r8 d8 f8 g8',
  9: 'o5 f+8. a16 > c8 < a8 f+4 d4', 10: 'o5 e-8. g16 b-8 g8 e-4 c4',
  11: 'o5 d8 g8 b-8 > d8 d-8 c8 < b-8 g8', 12: 'o5 a8. f+16 d8 c8 < a8 r8 > d8 d8',
  16: 'o5 g8 g8 r8 g8 b-8 g8 f8 d8', 24: 'o5 a4 f+4 d4 r4',
  // bridge: the picket chant ("Crumbs! Crumbs! We want crumbs!")
  25: 'o5 g8 r8 g8 r8 g8 g8 b-4', 26: 'o5 d-8 r8 d-8 r8 d-8 d-8 e-4',
  27: 'o5 f+8 r8 f+8 r8 f+8 f+8 a4', 28: 'o5 c8 r8 c8 r8 c8 c8 d4',
  31: 'o5 d8 f+8 a8 > c8 d4 c4', 32: 'o5 a8 f+8 d8 c8 < a8 b-8 b8 > d8',
};
const roofMel = bars(...[1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 1, 2, 3, 16, 5, 6, 7, 8, 9, 10, 11, 24, 25, 26, 27, 28, 5, 6, 31, 32].map(i => rf[i]));
const roofSecs = fn => [[roofChart.CH, fn], [roofChart.CH, fn], [roofChart.BR, fn]];
const rooftop = {
  tempo: 108, loop: true, meter: 4, ch: [
    lead(roofMel, { duty: 0.125, vol: 0.46, vib: 0.8, gate: 0.85 }),
    harm(part(4, roofSecs(roofHorn), harmVoice(55)), { duty: 0.5, vol: 0.24, gate: 0.7, decay: 0.1 }),
    bass(part(4, roofSecs(roofBass), roofBV), { vol: 0.62, gate: 0.7 }),
    kit([
      drums(24, {
        every: 12, main: 'v11k8. v5h16 v12s8. v5h16 v11k8. v11k16 v12s8. v5h16',
        first: 'v12x8. v5h16 v12s8. v5h16 v11k8. v11k16 v12s8. v5h16',
        fill: 'v11k8. v5h16 v12s8. v8s16 v12s16 v10s16 v12t16 v12t16 v12x4',
      }),
      drums(8, {
        main: 'v11k8. v5h16 v12s8. v5h16 v11k8. v11k16 v12s8. v5h16',
        first: 'v11k8 v12s8 v11k8 v12s8 v11k8 v12s8 v11k8 v12s8',
        fill: 'v11k8. v5h16 v12s8. v8s16 v12s16 v10s16 v12t16 v12t16 v12x4',
      }),
    ].join(' | '), { vol: 0.5 }),
    { wave: 'saw', vol: 0.12, transpose: -12, gate: 0.8, mml: roofMel }, // baritone-sax grit
  ],
};

// ---- MINIGOLF: a sad carnival waltz with a slightly sour calliope (D minor, 3/4) -------------
const golfChart = {
  A: 'Dm | Dm | Gm | Dm | Bb | Gm | A7 | A7',
  A2: 'Dm | Dm | Gm | Dm | Bb | A7 | Dm | Dm',
  B: 'F | C7 | F | F7 | Bb | Bbm | F | A7',
  A3: 'Dm | Dm | Gm | Dm | Bb | A7 | Dm | A7',
};
const golfBass = (() => { let k = 0; return (b, s) => [[k++ % 2 ? b.Fl : b.R, 1], [null, s - 1]]; })(); // oom (pah pah)
const gf = {
  1: 'o5 a2 g+4', 2: 'o5 a4 f4 d4', 3: 'o5 b-2 a4', 4: 'o5 f4 e4 d4', 5: 'o5 d4 f4 b-4', 6: 'o5 a4 g4 e4',
  7: 'o5 c+2.', 8: 'o5 e4 c+4 < a4', 10: 'o5 a4 > d4 < a4', 15: 'o5 f2 e4', 16: 'o5 d2.',
  17: 'o5 c4 f4 a4', 18: 'o5 g2 e4', 19: 'o5 a4 > c4 < a4', 20: 'o5 g2 e-4',
  21: 'o5 d2 f4', 22: 'o5 d-2 f4', 23: 'o5 c4 < a4 f4', 24: 'o4 e4 g4 > c+4',
  31: 'o5 f2 d4', 32: 'o5 c+4 e4 g4',
};
const golfMel = bars(...[1, 2, 3, 4, 5, 6, 7, 8, 1, 10, 3, 2, 5, 6, 15, 16, 17, 18, 19, 20, 21, 22, 23, 24, 1, 2, 3, 4, 5, 6, 31, 32].map(i => gf[i]));
const golfSecs = fn => [[golfChart.A, fn], [golfChart.A2, fn], [golfChart.B, fn], [golfChart.A3, fn]];
const minigolf = {
  tempo: 138, loop: true, meter: 3, ch: [
    lead(golfMel, { duty: 0.5, vol: 0.44, vib: 1.6, gate: 0.85 }),
    harm(part(3, golfSecs(H.waltz), harmVoice(57)), { duty: 0.5, vol: 0.22, gate: 0.45, decay: 0.08 }),
    bass(part(3, golfSecs(golfBass), BV), { vol: 0.6, gate: 0.6 }),
    kit(drums(32, { main: 'v9k4 v5h4 v6h4', fill: 'v9k4 v7s8 v7s8 v9x4' }), { vol: 0.34 }),
    { wave: 'pulse', duty: 0.25, vol: 0.16, transpose: 0.28, vib: 2, gate: 0.85, mml: golfMel }, // the sour calliope pipe
  ],
};

// ---- MALL: dead-mall vaporwave muzak — lush, slow, echoing and a little flat (C major) -------
const mallChart =
  'Fmaj7 | Em7 | Dm7 | Cmaj7 | Fmaj7 | Em7 | Dm7 | G7 | Fmaj7 | Em7 | Am7 | Am7 | Dm7 | G7 | Cmaj7 | C7 | ' +
  'Fmaj7 | Fm6 | Em7 | Am7 | Dm7 | Dbmaj7 | Cmaj7 | G7';
const ml = [
  'o5 e2. c4', 'o5 d2 < b4 > d4', 'o5 c2. < a4', 'o4 g4 b4 > d4 e4',
  'o5 e2. g4', 'o5 g2 e4 d4', 'o5 e2 c4 < a4', 'o5 d2. r4',
  'o5 a2. g4', 'o5 g2. e4', 'o5 c2 e4 g4', 'o5 b2. a4',
  'o5 a2 f4 e4', 'o5 d2 f4 g4', 'o5 e1', 'o5 e2 g4 b-4',
  'o5 a2 > c4 < a4', 'o5 a-2. f4', 'o5 g2 b4 d4', 'o5 c2. e4',
  'o5 f2 e4 c4', 'o5 f2 c4 a-4', 'o5 g2 e4 d4', 'o5 f2 d4 < b4',
];
// echo: the melody delayed by an 8th (rotated, so it wraps cleanly around the loop), a bit flat
const mallEcho = 'o4 b8 ' + ml.slice(0, 23).join(' ') + ' o5 f2 d4 < b8';
const mallPad = (t, s) => [[t[t.length > 4 ? 3 : 2], s]];
const mall = {
  tempo: 76, loop: true, meter: 4, ch: [
    lead(bars(...ml), { wave: 'sine', vol: 0.5, vib: 2.2, gate: 0.95 }),
    harm(part(4, [[mallChart, H.arp(0.25, [0, 1, 2, 3, 4, 3, 2, 1])]], harmVoice(60)), { vol: 0.14, gate: 0.6, decay: 0.15 }),
    { wave: 'sine', vol: 0.12, gate: 0.97, mml: part(4, [[mallChart, mallPad]], harmVoice(60)) }, // held 7ths
    bass(part(4, [[mallChart, B.halves]], BV), { vol: 0.52, gate: 0.9 }),
    { wave: 'pulse', duty: 0.125, vol: 0.12, transpose: -0.3, vib: 2, gate: 0.9, decay: 0.3, mml: mallEcho },
    kit(drums(24, { main: 'v9k4 v4h8 v4h8 v7s4 v4h8 v9k8' }), { vol: 0.32 }),
  ],
};

// ---- MOM: tender phone-call theme — warm, a little funny-sweet (Bb major) ------------------
const momChart = 'Bbmaj7 | Dm7 | Ebmaj7 | F7 | Gm7 | Dm7 | Ebmaj7 | Ebm6 | Bbmaj7 | Gm7 | Cm7 | F7';
const momMel = bars(
  'o5 d4 c8 d8 f2', 'o5 a4. g8 f4 d4', 'o5 e-4 d8 e-8 g2', 'o5 f4 e-4 c4 < a4',
  'o4 b-4 > d4 g4 f8 g8', 'o5 a2 f4 d4', 'o5 e-4 g4 b-4 > d4', 'o6 c2 < g-2',
  'o5 f4. d8 c4 d4', 'o5 b-4 a8 g8 f4 d4', 'o5 g4 f8 e-8 d4 c4', 'o5 c4 < a8 b-8 > c4 r4',
);
const mom = {
  tempo: 84, loop: true, meter: 4, ch: [
    lead(momMel, { duty: 0.5, vol: 0.44, vib: 1.1, gate: 0.9 }),
    harm(part(4, [[momChart, H.arp(0.5, [0, 1, 2, 3, 2, 1, 2, 1])]], harmVoice(58)), { vol: 0.17, decay: 0.15 }),
    bass(part(4, [[momChart, B.halves]], BV), { vol: 0.48, gate: 0.9 }),
    { wave: 'sine', vol: 0.12, transpose: 12, decay: 0.25, gate: 0.6, mml: momMel }, // soft music-box glint
    kit(drums(12, { main: 'v4k4 v2h8 v2h8 v3h4 v2h8 v2h8' }), { vol: 0.25 }),
  ],
};

// ---- HEARTROOT: sacred, glowing hymn — suspensions that resolve (D major, slow) --------------
const hrChart =
  'D | Bm | G | Asus4 A | Bm | F#m | Em7 | Asus4 A | G | D/F# | Em7 | D | G | D/F# | Esus4 E | Asus4 A | ' +
  'Bm | G | D | A | Bm | Gmaj7 | Em7 | Asus4 A';
const hrMel = bars(
  'o5 f+2 a2', 'o5 b2 a4 f+4', 'o5 g2. f+4', 'o5 e1',
  'o5 d2 f+2', 'o5 c+2 e2', 'o5 g2 f+4 e4', 'o5 d2 c+2',
  'o5 b2 > d2', 'o5 a2. f+4', 'o5 g4 a4 b2', 'o5 a1',
  'o5 b2 > d2', 'o6 d2 < a2', 'o5 a2 g+2', 'o5 a1',
  'o5 d2 f+4 b4', 'o5 a2 g2', 'o5 f+2. e4', 'o5 e1',
  'o5 d2 f+4 e4', 'o5 f+2 g2', 'o5 b2 a4 g4', 'o5 a2 g2',
);
const hrPad = i => (t, s) => [[t[i], s]]; // organ voice: hold one chord tone (sus notes resolve by themselves)
const heartroot = {
  tempo: 68, loop: true, meter: 4, ch: [
    lead(hrMel, { wave: 'sine', vol: 0.44, transpose: 12, vib: 0.3, gate: 0.8, decay: 0.3 }), // music box
    { wave: 'tri', vol: 0.2, transpose: -0.15, vib: 2, gate: 0.97, mml: hrMel }, // the low, slightly-flat hum underneath
    harm(part(4, [[hrChart, hrPad(1)]], harmVoice(62)), { duty: 0.5, vol: 0.12, gate: 0.97, decay: 0 }),
    harm(part(4, [[hrChart, hrPad(2)]], harmVoice(62)), { duty: 0.25, vol: 0.09, gate: 0.97, decay: 0 }),
    harm(part(4, [[hrChart, H.arp(0.25, [0, 1, 2, 3, 2, 1, 2, 3])]], harmVoice(74)), { vol: 0.08, gate: 0.5, decay: 0.06 }), // shimmer
    bass(part(4, [[hrChart, B.whole]], BV), { vol: 0.5, gate: 0.97 }),
  ],
};

// ---- GNOMES: tiny-workers march with a stubborn picket-line chant (C major) ------------------
const gnChant = { C: 'o5 g8 r8 g8 r8 c4 r4', G: 'o5 d8 r8 d8 r8 < g4 r4', Bb: 'o5 f8 r8 f8 r8 < b-4 r4', Ab: 'o5 e-8 r8 e-8 r8 < a-4 r4' };
const gnMel = bars(
  'o5 c8 d8 e8 c8 g4 e4', 'o5 f8 e8 d8 < b8 > d4 g4', gnChant.C, gnChant.C,
  'o5 a8 g8 f8 a8 > c4 < a4', 'o5 g8 f8 e8 d8 f4 d4', gnChant.C, gnChant.C,
  'o5 e8 d8 c8 e8 a4 e4', 'o5 f+8 e8 d8 f+8 a4 f+4', gnChant.G, gnChant.G,
  'o5 c8 f8 a8 > c8 < a4 f4', 'o5 g8 a8 b8 g8 f4 d4', gnChant.C, gnChant.C,
  // the whole picket line, stubbornly, in every key they know
  gnChant.Bb, gnChant.Bb, gnChant.C, gnChant.C, gnChant.Ab, gnChant.Bb,
  'o5 g8 r8 g8 r8 g8 g8 g8 g8', 'o5 g4 r4 r2',
);
const gnBassChant = (b) => [[b.R, 0.5], [null, 0.5], [b.R, 0.5], [null, 0.5], [b.R, 1], [null, 1]];
const gnHarmChant = (t) => [[t[2], 0.5], [null, 0.5], [t[2], 0.5], [null, 0.5], [t[1], 1], [null, 1]];
const gnBassHit = (b, s) => [[b.R, 1], [null, s - 1]];
const gnHarmHit = (t, s) => [[t[1], 1], [null, s - 1]];
const gnSecs = (call, chant, run, hit) => [
  ['C | G7', call], ['C | C', chant], ['F | G7', call], ['C | C', chant],
  ['Am | D7', call], ['G | G', chant], ['F | G7', call], ['C | C', chant],
  ['Bb | Bb | C | C | Ab | Bb', chant], ['G7', run], ['G7', hit],
];
const gnDr = {
  X: 'x8 h8 s8 h8 k8 h8 s8 h16 h16', M: 'k8 h8 s8 h8 k8 h8 s8 h16 h16',
  C: 'v13t8 r8 t8 r8 v15s4 v11k4', E: 't8 r8 t8 r8 t8 t8 t8 t8',
  F: 'v6s16 s16 s16 s16 v8s16 s16 s16 s16 v10s16 s16 s16 s16 v13s8 s8',
};
const gnomes = {
  tempo: 132, loop: true, meter: 4, ch: [
    lead(gnMel, { duty: 0.125, vol: 0.46, vib: 0.3, gate: 0.55 }),
    harm(part(4, gnSecs(H.offbeat, gnHarmChant, H.offbeat, gnHarmHit), harmVoice(60)), { duty: 0.5, vol: 0.22, gate: 0.45 }),
    bass(part(4, gnSecs(B.bounce, gnBassChant, B.drive, gnBassHit), BV), { gate: 0.6 }),
    kit('XMCCMMCCMMCCMMCCCCCCCCEF'.split('').map(k => 'v12 ' + gnDr[k]).join(' | '), { vol: 0.46 }),
  ],
};

// ---- HQ: Lumen corporate lobby — sleek, bright, relentlessly positive (E major) ---------------
const hqChart = {
  A: 'Emaj7 | C#m7 | Amaj7 | Bsus4 B | Emaj7 | G#m7 | Amaj7 | Bsus4 B',
  A2: 'Emaj7 | C#m7 | Amaj7 | Bsus4 B | C#m7 | F#m7 | Bsus4 | E',
  B: 'Amaj7 | B | G#m7 | C#m7 | F#m7 | G#m7 | Asus2 | Bsus4 B',
};
const hqHook = 'o5 e8 g+8 b8 r8 > c+4 < b8 g+8';
const hqMel = bars(
  hqHook, 'o5 b4. g+8 e4 r4', 'o5 c+8 e8 a8 r8 b4 a8 g+8', 'o5 e4 f+4 d+4 r4',
  hqHook, 'o5 b4. > d+8 c+4 < b4', 'o5 a8 g+8 a8 b8 > c+4 e4', 'o6 e2 d+4 < b4',
  hqHook, 'o5 b4. g+8 e4 r4', 'o5 c+8 e8 a8 r8 b4 a8 g+8', 'o5 e4 f+4 d+4 r4',
  'o5 g+4. b8 > c+4 e4', 'o6 c+4 < a8 f+8 e4 c+4', 'o5 e4. f+8 g+4 a4', 'o5 b2 g+4 e4',
  'o5 g+2 e4 c+4', 'o5 d+2 f+4 b4', 'o5 b4. a+8 g+4 f+4', 'o5 e4 g+4 b4 > c+4',
  'o6 c+4. < a8 f+4 e4', 'o5 d+4. f+8 b4 g+4', 'o5 a4 b4 > c+4 e4', 'o6 e2 d+4 < b4',
);
const hqSecs = fn => [[hqChart.A, fn], [hqChart.A2, fn], [hqChart.B, fn]];
const hq = {
  tempo: 116, loop: true, meter: 4, ch: [
    lead(hqMel, { duty: 0.5, vol: 0.42, vib: 0.6, gate: 0.85 }),
    harm(part(4, hqSecs(H.stab), harmVoice(60)), { duty: 0.5, vol: 0.2, gate: 0.5, decay: 0.08 }),
    bass(part(4, hqSecs(B.funk), BV), { vol: 0.58, gate: 0.7 }),
    { wave: 'sine', vol: 0.2, gate: 0.85, mml: hqMel }, // the smooth "keynote" sheen
    kit(drums(24, {
      main: 'k8 h8 s8 h16 k16 h8 k8 s8 h8', first: 'x8 h8 s8 h16 k16 h8 k8 s8 h8',
      fill: 'k8 h8 s8 h16 k16 s16 s16 s16 s16 x4',
    }), { vol: 0.4 }),
  ],
};

// ---- DANGER: short tense cutscene sting — pulsing low ostinato that climbs a semitone every 2 bars
const dangerChart = 'Cm | Cm | C#m | C#m | Dm | Dm | Ebm | E7';
const dangerBV = bassVoice(45);
const dangerPulse = (b, s) => { const o = []; for (let i = 0; i < s * 2; i++) o.push([i === 6 ? b.O : b.R, 0.5]); return o; };
// dissonant stabs: tritone on the "and" of 1, flat-nine on the "and" of 3
const dangerStab = (t) => [[null, 0.5], [t[0] + 6, 0.25], [null, 1.25], [null, 0.5], [t[0] + 13, 0.25], [null, 1.25]];
const danger = {
  tempo: 132, loop: true, meter: 4, ch: [
    lead(bars(
      'o5 g2. a-4', 'o5 g1', 'o5 g+2. a4', 'o5 g+1',
      'o5 a2. b-4', 'o5 a2 b-4 b4', 'o6 c2 c+2', 'o5 g+4 b4 > d4 r4',
    ), { duty: 0.125, vol: 0.42, vib: 2.2, gate: 0.96 }),
    harm(part(4, [[dangerChart, dangerStab]], harmVoice(60)), { duty: 0.5, vol: 0.24, gate: 0.7, decay: 0.05 }),
    bass(part(4, [[dangerChart, dangerPulse]], dangerBV), { vol: 0.62, gate: 0.55 }),
    kit(drums(8, {
      main: 'k8 r8 t8 r8 k8 r8 t16 t16 r8', first: 'x8 r8 t8 r8 k8 r8 t16 t16 r8',
      fill: 't16 t16 t16 t16 s16 s16 s16 s16 s8 s8 x4',
    }), { vol: 0.5 }),
  ],
};

// ---- COMEDY: sneaky pizzicato for silly cutscenes (D minor, tiptoeing) -------------------------
const comedyChart = 'Dm | Dm | Gm | Dm | Dm | Bb | E7 | A7 | Dm | Dm | Gm | Dm | Bb | A7 | Dm | A7';
const comedyTiptoe = (b, s) => s === 4 ? [[b.R, 1], [null, 1], [b.Fl, 1], [null, 1]] : [[b.R, 1], [null, s - 1]];
const comedyPlink = (t) => [[null, 1], [t[1], 0.5], [null, 0.5], [null, 1], [t[2], 0.5], [null, 0.5]];
const comedy = {
  tempo: 120, loop: true, meter: 4, ch: [
    lead(bars(
      'o4 a8 r8 b-8 r8 b8 r8 > c+8 r8', 'o5 d8 r8 r4 r4 o4 a16 a16 r8',
      'o5 d8 r8 c+8 r8 d8 r8 g8 r8', 'o5 f8 r8 e8 r8 d8 r8 r4',
      'o4 a8 r8 b-8 r8 b8 r8 > c+8 r8', 'o5 d8 r8 f8 r8 b-4 r4',
      'o5 g+8 r8 b8 r8 > d8 r8 r4', 'o5 e8 r8 c+8 r8 o4 a8 r8 r4',
      'o5 d16 r16 r8 d16 r16 r8 f8 e8 d8 r8', 'o5 a8 r8 a-8 r8 g8 r8 f+8 r8',
      'o5 g8 r8 b-8 r8 > d8 r8 r4', 'o6 c+8 r8 d4 r2',
      'o5 f8 r8 d8 r8 o4 b-8 r8 r8 b-16 b-16', 'o4 a8 r8 b-8 r8 a8 r8 g8 r8',
      'o4 f8 r8 e8 r8 d4 r4', 'r2 o4 e16 r16 f16 r16 g+8 r8',
    ), { duty: 0.5, vol: 0.54, vib: 0, gate: 0.3, decay: 0.06 }),
    harm(part(4, [[comedyChart, comedyPlink]], harmVoice(57)), { duty: 0.25, vol: 0.24, gate: 0.3, decay: 0.05 }),
    bass(part(4, [[comedyChart, comedyTiptoe]], BV), { vol: 0.66, gate: 0.3 }),
    kit(drums(16, {
      main: 'v6k8 r8 v4h8 r8 v5k8 r8 v4h8 r8',
      fill: 'v6k8 r8 v4h8 r8 v8t16 v7t16 v6t16 v5t16 r4',
    }), { vol: 0.4 }),
  ],
};

// ---- NIGHT: nocturne — the park theme after dark, slow and soft, with crickets ------------------
const nightChart = {
  A: 'Gmaj7 | Cmaj7 | Gmaj7 | D7 | Em7 | Cmaj7 | A7 | D7',
  A2: 'Gmaj7 | Cmaj7 | Gmaj7 | D7 | Em7 | Cmaj7 | D7 | G6',
  B: 'Cmaj7 | Cm6 | Bm7 | E7 | Am7 | D7 | Gmaj7 | D7',
};
const nightMel = bars(pk[1], pk[2], pk[3], pk[4], pk[5], pk[6], pk[7], pk[8], ...pkA2,
  pk[17], pk[18], pk[19], pk[20], pk[21], pk[22], pk[23], pk[24]);
const nightSecs = fn => [[nightChart.A, fn], [nightChart.A2, fn], [nightChart.B, fn]];
const night = {
  tempo: 84, loop: true, meter: 4, ch: [
    lead(nightMel, { wave: 'tri', vol: 0.56, vib: 1.2, gate: 0.9 }),
    harm(part(4, nightSecs(H.arp(0.5, [0, 2, 1, 3, 2, 4, 3, 1])), harmVoice(55)), { duty: 0.5, vol: 0.15, gate: 0.7, decay: 0.2 }),
    bass(part(4, nightSecs(B.halves), BV), { vol: 0.45, gate: 0.95 }),
    kit(drums(24, { main: 'r4 v3h16 v2h16 v3h16 r16 r2', alt: 'r2 r4 v3h16 v2h16 v3h16 r16' }), { vol: 0.25 }), // crickets
  ],
};

// ---- CREDITS: ~2 minute medley (loops if the roll runs long) — title waltz, park theme, parade march, the end ---
// Mixed meter: 24 bars of 3/4, then 44 bars of 4/4 (see `meters`).
const credEnd = 'C | F Fm | C';
const credMel = bars(
  titleMel,
  'o5 c4 < a4 f+4 a4', // D7: hand-off into the park theme
  ...[1, 2, 3, 4, 5, 6, 7, 8].map(i => pk[i]), ...pkA2,
  ...[1, 2, 3, 4, 1, 6, 7, 8, 17, 18, 19, 20, 21, 22, 23, 24, 1, 2, 3, 12, 13, 14, 31, 32].map(i => pr[i]),
  'o5 e4. f8 g4 > c4', 'o5 a2 a-2', 'o6 c1',
);
const credits = {
  tempo: 120, loop: true, meters: [[24, 3], [44, 4]], ch: [
    lead(credMel, { duty: 0.25, vol: 0.48, vib: 1 }),
    harm(bars(
      part(3, [[titleChart.A, H.waltz], [titleChart.B, H.arp(0.5, [0, 1, 2, 3, 2, 1])]], harmVoice(57)),
      part(4, [['D7', H.arp(0.5, [0, 1, 2, 3])]], harmVoice(57)),
      part(4, [[parkChart.A, H.offbeat], [parkChart.A2, H.offbeat]], harmVoice(60)),
      part(4, [[parChart.A, H.offbeat], [parChart.T, H.arp(0.5, [0, 1, 2, 3])], [parChart.A3, H.offbeat]], harmVoice(60)),
      part(4, [[credEnd, H.arp(0.5, [0, 1, 2, 3])]], harmVoice(60)),
    ), { duty: 0.5, vol: 0.22, gate: 0.5 }),
    bass(bars(
      part(3, [[titleChart.A, B.whole], [titleChart.B, B.walk]], BV),
      part(4, [['D7', B.walk]], BV),
      part(4, [[parkChart.A, B.bounce], [parkChart.A2, B.bounce]], BV),
      part(4, [[parChart.A, B.bounce], [parChart.T, B.bounce], [parChart.A3, B.bounce]], BV),
      part(4, [[credEnd, B.whole]], BV),
    ), { gate: 0.75 }),
    kit(bars(
      drums(24, { main: 'r2.' }),
      'v12 k8 h8 s8 h8 s16 s16 s16 s16 x4',
      drums(16, { main: 'k8 h8 s8 h8 k8 k8 s8 h8', first: 'x8 h8 s8 h8 k8 k8 s8 h8', fill: 'k8 h8 s8 h8 s16 s16 s16 s16 t8 t8' }),
      drums(24, { main: 'k4 s8 s16 s16 k4 s8 s8', first: 'x4 s8 s16 s16 k4 s8 s8', fill: 's16 s16 s16 s16 s8 s8 s16 s16 s16 s16 x4' }),
      'v12 k4 s4 k4 s4', 'v12 k4 s4 k8 s16 s16 s8 s8', 'v12 x1',
    ), { vol: 0.42 }),
    { wave: 'sine', vol: 0.12, transpose: 12, decay: 0.2, gate: 0.7, mml: credMel }, // music-box / piccolo
  ],
};

// ---- HOME: cosy houses and apartments — slippers, a sofa, a kettle (F major) ----------------
// The little "I'm home" motif is C-A-F (bars 1, 5, 9 and the cadence in bar 16).
const homeChart = {
  A: 'F | Am7 | Bb | C7 | F | F7 | Bb Bbm6 | F C7',
  A2: 'F | Am7 | Bb | C7 | Dm7 | G7 | Gm7 C7 | F',
  B: 'Bb | Bb | Am7 | Dm7 | Gm7 | C7 | Am7 D7 | Gm7 C7',
};
const homeMel = bars(
  'o5 c4 < a8 f8 r8 f8 g8 a8', 'o5 c4 e4 d8 c8 < a4', 'o4 b-4 > d8 f8 a4 g8 f8', 'o5 e4 g4 c2',
  'o5 c4 < a8 f8 r8 f8 g8 a8', 'o5 c4 e-8 d8 c4 < a4', 'o5 d4 f4 d-4 f4', 'o5 c4 < a4 b-4 g4',
  'o5 f4 c8 < a8 r8 a8 b-8 > c8', 'o5 e4 g4 e8 c8 < a4', 'o5 d4 f8 a8 > c4 < b-8 a8', 'o5 g2 b-4 g4',
  'o5 f4. e8 d4 c4', 'o4 b4 > d4 f4 d4', 'o5 d4 < b-4 > c4 e4', 'o5 c4 < a4 f2',
  'o5 d8 f8 r8 f8 g8 f8 d4', 'o5 b-4 a8 g8 f4 r4', 'o5 c8 e8 r8 e8 g8 e8 c4', 'o5 a4 g8 f8 d4 r4',
  'o5 b-8 a8 g8 f8 d8 f8 g8 a8', 'o6 c16 c16 c16 c16 c2.', 'o5 c4 e4 f+4 a4', 'o5 g4 b-4 e4 g4', // bar 22: the kettle
);
const homeSecs = fn => [[homeChart.A, fn], [homeChart.A2, fn], [homeChart.B, fn]];
const home = {
  tempo: 88, loop: true, meter: 4, ch: [
    lead(homeMel, { wave: 'tri', vol: 0.56, vib: 1, gate: 0.9 }),
    harm(part(4, homeSecs(H.arp(0.5, [0, 2, 1, 2, 3, 2, 1, 2])), harmVoice(57)), { duty: 0.5, vol: 0.17, gate: 0.7, decay: 0.15 }),
    bass(part(4, homeSecs(B.halves), BV), { vol: 0.5, gate: 0.8 }),
    kit(drums(24, { main: 'v5k4 v2h8 v3h8 v4s4 v2h8 v3h8' }), { vol: 0.3 }),
  ],
};

// ---- CAFE: cosy little city businesses — lazy swung coffee-shop lounge with a shop bell (Eb) ---
const cafeChart = {
  A: 'Ebmaj7 | Cm7 | Fm7 | Bb7 | Ebmaj7 | Ab7 | Gm7 C7 | Fm7 Bb7',
  A2: 'Ebmaj7 | Cm7 | Fm7 | Bb7 | Gm7 | C7 | Fm7 Bb7 | Ebmaj7',
  B: 'Abmaj7 | Db7 | Gm7 | C7 | Fm7 | Bb7 | Ebmaj7 | Bb7',
};
const cafeM = {
  1: 'o5 g4 b-6 g12 d4 e-4', 2: 'o5 r6 c12 e-6 g12 b-4 g4', 3: 'o5 a-4 c6 e-12 f4 r4', 4: 'o5 d2 r6 b-12 a-6 f12',
  6: 'o5 c4 e-6 g-12 f4 e-4', 7: 'o5 d6 f12 b-4 e6 g12 b-4', 8: 'o5 a-6 g12 f6 e-12 d4 r4',
  10: 'o5 r6 c12 e-6 g12 b-6 > c12 d4', 11: 'o6 c4 < a-6 f12 e-4 c4', 12: 'o5 d4 f6 a-12 b-2',
  13: 'o5 b-4. a8 g4 f4', 14: 'o5 e2 g4 b-4', 15: 'o5 a-4 c4 d6 f12 a-4', 16: 'o5 g2. r4',
  17: 'o5 c6 e-12 g6 > c12 < b-4 g4', 18: 'o5 f2 a-4 b4', 19: 'o5 b-6 a12 g6 f12 d4 r4', 20: 'o5 e6 f12 g6 b-12 > c4 < b-4',
  21: 'o5 a-4. g8 f4 c4', 22: 'o5 d4 f4 a-4 f4', 23: 'o5 e-2 r6 b-12 g6 e-12', 24: 'o5 f4 r4 a-6 f12 d4',
};
const cafeMel = bars(...[1, 2, 3, 4, 1, 6, 7, 8, 1, 10, 11, 12, 13, 14, 15, 16, 17, 18, 19, 20, 21, 22, 23, 24].map(i => cafeM[i]));
// "chick" comp: 3rd on beat 2, 7th on beat 4, like a lazy guitarist
const cafeComp = (t, s) => { const g3 = t[1], g7 = t.length > 4 ? t[3] : t[2]; return s === 4 ? [[null, 1], [g3, 1], [null, 1], [g7, 1]] : [[null, 1], [g3, 1]]; };
const cafeSecs = (a, b) => [[cafeChart.A, a], [cafeChart.A2, a], [cafeChart.B, b]];
// the shop-door bell ("ding-dong") in the gaps at the end of each phrase
const cafeBell = bars(rep(7, 'r1'), 'r2. o6 b-16 g8.', rep(7, 'r1'), 'r2. o6 b-16 g8.', rep(7, 'r1'), 'r4 o6 b-16 g8. r2');
const cafe = {
  tempo: 104, loop: true, meter: 4, ch: [
    lead(cafeMel, { duty: 0.5, vol: 0.44, vib: 0.7, gate: 0.88 }),
    harm(part(4, cafeSecs(cafeComp, cafeComp), harmVoice(55)), { duty: 0.25, vol: 0.17, gate: 0.55, decay: 0.08 }),
    { wave: 'sine', vol: 0.12, gate: 0.8, decay: 0.2, mml: part(4, cafeSecs(H.arp(0.5, [0, 1, 2, 3, 2, 1, 2, 3]), H.arp(0.5, [0, 1, 2, 3, 2, 1, 2, 3])), harmVoice(60)) }, // rhodes
    bass(part(4, cafeSecs(B.halves, B.walk), BV), { vol: 0.55, gate: 0.8 }),
    { wave: 'pulse', duty: 0.125, vol: 0.18, gate: 0.95, decay: 0.12, mml: cafeBell },
    kit(drums(24, {
      main: 'v7k6 v3h12 v6s6 v3h12 v5h6 v3h12 v6s6 v4h12',
      fill: 'v7k6 v3h12 v6s6 v3h12 v6s6 v6s12 v7s6 v8s12',
    }), { vol: 0.3 }),
  ],
};

export const MUSIC = {
  title, park, suburb, city, construction, office, underground, interior, shop,
  battle, boss, final, victory, levelup, friend, sad, parade, gameover, mystery,
  goose, lab, drain, cityhall, subway, rooftop, minigolf, mall, credits,
  mom, heartroot, gnomes, hq, danger, comedy, night, home, cafe,
};

export const TRACK_FOR_MAP_DEFAULT = {
  park: 'park', suburb: 'suburb', city: 'city', construction: 'construction',
  office: 'office', underground: 'underground', interior: 'interior',
  lab: 'lab', drain: 'drain', cityhall: 'cityhall', subway: 'subway', rooftop: 'rooftop',
  minigolf: 'minigolf', mall: 'mall', heartroot: 'heartroot', hq: 'hq', goose: 'goose', night: 'night',
  home: 'home', cafe: 'cafe',
};
